const mongoose = require("mongoose")
const Appointment = require("../../models/appointment/Appointment")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const {
  STATUS,
  APPOINTMENT_STATUS,
  APPOINTMENT_PAYMENT_STATUS, // CHANGED: to know if the money was refunded
  APPOINTMENT_NEXT_STATUS,
  QUEUE_STATUS, // CHANGED
  ROLES, // CHANGED: notification role
  NOTIFICATION_TYPES, // CHANGED
} = require("../../utils/constants.utils.js")
// CHANGED: + notifyHospitalOfAppointment
const { createNotification, getDoctorName, notifyHospitalOfAppointment } = require("../../services/common/notificationService")
const { APPOINTMENT_POPULATE, toAppointmentData, getNowMinutes } = require("../../services/appointment/appointmentService") // CHANGED: + getNowMinutes
const { expireOldPending } = require("../../services/appointment/appointmentExpiryService") // CHANGED
const { refundAppointment } = require("../../services/payment/paymentService") // CHANGED: refund on doctor cancel
const { getTodayIso } = require("../../services/doctor/slotService") // CHANGED

// CHANGED: new file, doctor list + status (req.doctor comes from loadDoctor)

class DoctorAppointmentController {
  // ================= LIST =================
  // ?date=yyyy-mm-dd &chamberId= &status= (all optional)
  getDoctorAppointments = async (req, res) => {
    await expireOldPending({ doctorId: req.doctor._id }) // CHANGED: first line

    const { date, chamberId, status } = req.query
    // CHANGED: doctor never sees unpaid holds
    const filter = { doctorId: req.doctor._id, status: { $ne: APPOINTMENT_STATUS.PENDING_PAYMENT } }

    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) filter.date = date
    if (chamberId && mongoose.Types.ObjectId.isValid(chamberId)) filter.chamberId = chamberId
    // CHANGED: ?status=pending_payment not allowed
    if (Object.values(APPOINTMENT_STATUS).includes(status) && status !== APPOINTMENT_STATUS.PENDING_PAYMENT) {
      filter.status = status
    }

    const appointments = await Appointment.find(filter)
      .populate(APPOINTMENT_POPULATE)
      .sort({ date: 1, startMinutes: 1 })

    return sendSuccess(res, STATUS.OK, "Appointments fetched successfully.", {
      appointments: appointments.map(toAppointmentData),
    })
  }

  // ================= UPDATE STATUS =================
  updateAppointmentStatus = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, STATUS.NOT_FOUND, "Appointment not found.")
    }

    // only this doctor's appointment
    const appointment = await Appointment.findOne({ _id: req.params.id, doctorId: req.doctor._id })
    if (!appointment) {
      return sendError(res, STATUS.NOT_FOUND, "Appointment not found.")
    }

    const { status, cancelReason } = req.body
    if (!APPOINTMENT_NEXT_STATUS[appointment.status].includes(status)) {
      return sendError(res, STATUS.BAD_REQUEST, `Can't change ${appointment.status} to ${status}.`)
    }

    // CHANGED: a past booking can't be confirmed, it is refunded instead
    if (status === APPOINTMENT_STATUS.CONFIRMED && appointment.date < getTodayIso()) {
      return sendError(res, STATUS.BAD_REQUEST, "This date has passed, so the booking can't be confirmed.")
    }

    // CHANGED: today's visit is completed from Consultations (with notes).
    // Past dates are allowed, so an old unfinished visit can still be closed.
    if (status === APPOINTMENT_STATUS.COMPLETED && appointment.date >= getTodayIso()) {
      return sendError(res, STATUS.BAD_REQUEST, "Complete this visit from Consultations, so the notes are saved.")
    }

    // CHANGED: no-show only after the slot time, and not while the patient is inside
    if (status === APPOINTMENT_STATUS.NO_SHOW) {
      const today = getTodayIso()
      const isSlotPassed =
        appointment.date < today || (appointment.date === today && appointment.startMinutes <= getNowMinutes())

      if (!isSlotPassed) {
        return sendError(res, STATUS.BAD_REQUEST, "You can mark no-show only after the slot time.")
      }
      if (appointment.queueStatus === QUEUE_STATUS.IN_CONSULTATION) {
        return sendError(res, STATUS.BAD_REQUEST, "This patient is already inside. Complete the visit instead.")
      }
    }

    appointment.status = status
    // CHANGED: no refund, but the patient can book this doctor again the same day
    if (status === APPOINTMENT_STATUS.NO_SHOW) {
      appointment.isActive = false
    }
    if (status === APPOINTMENT_STATUS.CANCELLED) {
      appointment.isActive = false // slot free again
      appointment.cancelReason = cancelReason
      appointment.cancelledBy = "doctor"
      await refundAppointment(appointment) // CHANGED: doctor cancels a paid booking -> refund patient
    }
    await appointment.save()

    const saved = await Appointment.findById(appointment._id).populate(APPOINTMENT_POPULATE)

    // CHANGED: doctor confirmed / cancelled / completed -> notify the patient
    const statusText = {
      [APPOINTMENT_STATUS.CONFIRMED]: "confirmed",
      [APPOINTMENT_STATUS.CANCELLED]: "cancelled",
      [APPOINTMENT_STATUS.COMPLETED]: "marked as completed",
      [APPOINTMENT_STATUS.NO_SHOW]: "marked you as a no-show for", // CHANGED
    }
    if (statusText[status]) {
      const reasonText = status === APPOINTMENT_STATUS.CANCELLED && cancelReason ? ` Reason: ${cancelReason}` : ""
      // CHANGED: tell the patient about the refund
      const refundText =
        status === APPOINTMENT_STATUS.CANCELLED && appointment.paymentStatus === APPOINTMENT_PAYMENT_STATUS.REFUNDED
          ? " Your payment will be refunded."
          : ""
      await createNotification({
        userId: appointment.patientId,
        role: ROLES.PATIENT,
        type: NOTIFICATION_TYPES.APPOINTMENT,
        message: `${getDoctorName(saved)} ${statusText[status]} your appointment on ${saved.date} at ${saved.time}.${reasonText}${refundText}`, // CHANGED
        link: "appointments",
      })
    }

    // CHANGED: new - hospital must know the slot is free (private clinics are skipped inside)
    if (status === APPOINTMENT_STATUS.CANCELLED) {
      await notifyHospitalOfAppointment(
        appointment,
        `${getDoctorName(saved)} cancelled the appointment on ${saved.date} at ${saved.time}.`,
      )
    }

    // CHANGED: clearer message for no-show
    const message =
      status === APPOINTMENT_STATUS.NO_SHOW ? "Patient marked as no-show." : `Appointment ${status} successfully.`

    return sendSuccess(res, STATUS.OK, message, {
      appointment: toAppointmentData(saved),
    })
  }
}

module.exports = new DoctorAppointmentController()
