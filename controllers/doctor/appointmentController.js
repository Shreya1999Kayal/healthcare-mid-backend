const mongoose = require("mongoose")
const Appointment = require("../../models/appointment/Appointment")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const {
  STATUS,
  APPOINTMENT_STATUS,
  APPOINTMENT_NEXT_STATUS,
  ROLES, // CHANGED: notification role
  NOTIFICATION_TYPES, // CHANGED
} = require("../../utils/constants.utils.js")
const { createNotification, getDoctorName } = require("../../services/common/notificationService") // CHANGED: in-app notifications
const { APPOINTMENT_POPULATE, toAppointmentData } = require("../../services/appointment/appointmentService")
const { refundAppointment } = require("../../services/payment/paymentService") // CHANGED: refund on doctor cancel

// CHANGED: new file, doctor list + status (req.doctor comes from loadDoctor)

class DoctorAppointmentController {
  // ================= LIST =================
  // ?date=yyyy-mm-dd &chamberId= &status= (all optional)
  getDoctorAppointments = async (req, res) => {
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

    appointment.status = status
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
    }
    if (statusText[status]) {
      const reasonText = status === APPOINTMENT_STATUS.CANCELLED && cancelReason ? ` Reason: ${cancelReason}` : ""
      await createNotification({
        userId: appointment.patientId, // patient of this appointment (not req.user, that is the doctor)
        role: ROLES.PATIENT,
        type: NOTIFICATION_TYPES.APPOINTMENT,
        message: `${getDoctorName(saved)} ${statusText[status]} your appointment on ${saved.date} at ${saved.time}.${reasonText}`,
        link: "appointments",
      })
    }

    return sendSuccess(res, STATUS.OK, `Appointment ${status} successfully.`, {
      appointment: toAppointmentData(saved),
    })
  }
}

module.exports = new DoctorAppointmentController()
