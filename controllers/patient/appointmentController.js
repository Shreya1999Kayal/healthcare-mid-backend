const mongoose = require("mongoose")
const User = require("../../models/user/User")
const Doctor = require("../../models/doctor/Doctor")
const Appointment = require("../../models/appointment/Appointment")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const {
  STATUS,
  APPOINTMENT_STATUS,
  APPOINTMENT_PAYMENT_STATUS, // CHANGED: reschedule checks paid
  ROLES, // CHANGED: notification role
  NOTIFICATION_TYPES, // CHANGED
} = require("../../utils/constants.utils.js") // CHANGED: APPROVAL_STATUS removed (VISIBLE_DOCTOR_USER moved)

const { getTodayIso } = require("../../services/doctor/slotService")
// CHANGED: Chamber/Schedule/Leave/SpecialSchedule/getSlotPreview moved into checkSlotBookable
const {
  VISIBLE_DOCTOR_USER, // CHANGED: moved to appointmentService (shared with paymentController)
  slotToMinutes,
  checkSlotBookable,
  APPOINTMENT_POPULATE,
  toAppointmentData,
} = require("../../services/appointment/appointmentService")
const { getNewBookingStatus, getBookingStatusText } = require("../../services/hospital/hospitalBookingService") // CHANGED: auto-confirm
const { expireOldPending } = require("../../services/appointment/appointmentExpiryService") // CHANGED
const { refundAppointment } = require("../../services/payment/paymentService") //refund on cancel
const { createNotification, notifyHospitalOfAppointment, notifyDoctorOfAppointment, getDoctorName } = require("../../services/common/notificationService") //  + notifyDoctorOfAppointment

// CHANGED: new file, patient books / sees / cancels appointments

// CHANGED: const VISIBLE_DOCTOR_USER = {...} deleted from here

class PatientAppointmentController {
  // ================= BOOK =================
  bookAppointment = async (req, res) => {
    const { doctorId, chamberId, date, time, reason } = req.body

    // 1. doctor approved + active
    const doctor = await Doctor.findById(doctorId)
    const doctorUser = doctor ? await User.findOne({ _id: doctor.userId, ...VISIBLE_DOCTOR_USER }) : null
    if (!doctorUser) {
      return sendError(res, STATUS.NOT_FOUND, "Doctor not found.")
    }

    // 2. doctor taking new patients
    if (doctor.settings && doctor.settings.acceptNewPatients === false) {
      return sendError(res, STATUS.BAD_REQUEST, "This doctor is not taking new patients.")
    }

    // 3-8. CHANGED: all slot rules in one shared function
    const check = await checkSlotBookable({ doctor, chamberId, date, time })
    if (check.error) {
      return sendError(res, check.error.code, check.error.message)
    }
    const chamber = check.chamber

    // 9. one active booking per patient per doctor per day
    const already = await Appointment.findOne({
      patientId: req.user._id,
      doctorId: doctor._id,
      date,
      isActive: true,
      status: { $ne: APPOINTMENT_STATUS.COMPLETED },
    })
    if (already) {
      return sendError(res, STATUS.CONFLICT, "You already have a booking with this doctor on this date.")
    }

    // 10. create (unique index stops two patients at the same moment)
    try {
      const appointment = await Appointment.create({
        patientId: req.user._id,
        doctorId: doctor._id,
        chamberId: chamber._id,
        date,
        time,
        startMinutes: slotToMinutes(time),
        reason,
        fee: chamber.fee,
      })

      const saved = await Appointment.findById(appointment._id).populate(APPOINTMENT_POPULATE)

      // CHANGED: booked -> notify patient
      await createNotification({
        userId: req.user._id,
        role: ROLES.PATIENT,
        type: NOTIFICATION_TYPES.APPOINTMENT,
        message: `Your appointment with ${getDoctorName(saved)} on ${saved.date} at ${saved.time} is booked.`,
        link: "appointments",
      })

      // CHANGED: booking at a hospital chamber -> notify that hospital
      await notifyHospitalOfAppointment(
        saved,
        `New appointment with ${getDoctorName(saved)} on ${saved.date} at ${saved.time}.`,
      )

            // CHANGED: new booking -> notify the doctor
      await notifyDoctorOfAppointment(
        saved,
        NOTIFICATION_TYPES.APPOINTMENT,
        `New appointment request from ${req.user.name} on ${saved.date} at ${saved.time}.`,
      )

      return sendSuccess(res, STATUS.CREATED, "Appointment booked successfully.", {
        appointment: toAppointmentData(saved),
      })
    } catch (error) {
      if (error.code === 11000) {
        return sendError(res, STATUS.CONFLICT, "Slot already booked. Please pick another.")
      }
      throw error
    }
  }

  // ================= MY APPOINTMENTS =================
  // ?status=pending|confirmed|cancelled|completed (optional)
  getMyAppointments = async (req, res) => {
    await expireOldPending({ patientId: req.user._id }) // CHANGED: first line, so the list shows the right status

    // CHANGED: unpaid holds are not real bookings, never show them
    const filter = { patientId: req.user._id, status: { $ne: APPOINTMENT_STATUS.PENDING_PAYMENT } }

    // CHANGED: ?status=pending_payment not allowed
    const status = req.query.status
    if (Object.values(APPOINTMENT_STATUS).includes(status) && status !== APPOINTMENT_STATUS.PENDING_PAYMENT) {
      filter.status = status
    }

    const appointments = await Appointment.find(filter)
      .populate(APPOINTMENT_POPULATE)
      .sort({ date: -1, startMinutes: 1 })

    return sendSuccess(res, STATUS.OK, "Appointments fetched successfully.", {
      appointments: appointments.map(toAppointmentData),
    })
  }

  // ================= CANCEL =================
  cancelAppointment = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, STATUS.NOT_FOUND, "Appointment not found.")
    }

    // only the owner
    const appointment = await Appointment.findOne({ _id: req.params.id, patientId: req.user._id })
    if (!appointment) {
      return sendError(res, STATUS.NOT_FOUND, "Appointment not found.")
    }

    const canCancel = [APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.CONFIRMED].includes(appointment.status)
    if (!canCancel) {
      return sendError(res, STATUS.BAD_REQUEST, `A ${appointment.status} appointment can't be cancelled.`)
    }
    if (appointment.date < getTodayIso()) {
      return sendError(res, STATUS.BAD_REQUEST, "Past appointments can't be cancelled.")
    }

    appointment.status = APPOINTMENT_STATUS.CANCELLED
    appointment.isActive = false // slot free again
    appointment.cancelReason = req.body.cancelReason
    appointment.cancelledBy = "patient"
    await refundAppointment(appointment) // CHANGED: paid booking -> full refund
    await appointment.save()

    // CHANGED: cancelled -> notify patient (refund line only when paid)
    const refundText =
      appointment.paymentStatus === APPOINTMENT_PAYMENT_STATUS.REFUNDED ? " Your payment will be refunded." : ""
    await createNotification({
      userId: req.user._id,
      role: ROLES.PATIENT,
      type: NOTIFICATION_TYPES.APPOINTMENT,
      message: `You cancelled your appointment on ${appointment.date} at ${appointment.time}.${refundText}`,
      link: "appointments",
    })

    // CHANGED: patient cancelled -> notify the hospital
    await notifyHospitalOfAppointment(
      appointment,
      `A patient cancelled the appointment on ${appointment.date} at ${appointment.time}.`,
    )

        // patient cancelled -> notify the doctor
    await notifyDoctorOfAppointment(
      appointment,
      NOTIFICATION_TYPES.CANCELLATION,
      `${req.user.name} cancelled the appointment on ${appointment.date} at ${appointment.time}.`,
    )

    return sendSuccess(res, STATUS.OK, "Appointment cancelled successfully.")
  }

  // ================= RESCHEDULE =================
  //  new method, same document gets new date/time, goes back to pending
  rescheduleAppointment = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, STATUS.NOT_FOUND, "Appointment not found.")
    }

    // 1. only the owner
    const appointment = await Appointment.findOne({ _id: req.params.id, patientId: req.user._id })
    if (!appointment) {
      return sendError(res, STATUS.NOT_FOUND, "Appointment not found.")
    }

    // 2. only pending / confirmed, not past
    const canChange = [APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.CONFIRMED].includes(appointment.status)
    if (!canChange) {
      return sendError(res, STATUS.BAD_REQUEST, `A ${appointment.status} appointment can't be rescheduled.`)
    }
    if (appointment.date < getTodayIso()) {
      return sendError(res, STATUS.BAD_REQUEST, "Past appointments can't be rescheduled.")
    }

    const { date, time } = req.body
    const chamberId = req.body.chamberId || appointment.chamberId // no chamber sent = keep same

    // 3. nothing changed
    const sameChamber = String(chamberId) === String(appointment.chamberId)
    if (sameChamber && date === appointment.date && time === appointment.time) {
      return sendError(res, STATUS.BAD_REQUEST, "Please pick a different date or slot.")
    }

    // CHANGED: paid booking can't move to another chamber (fee may differ)
    const isPaid = appointment.paymentStatus === APPOINTMENT_PAYMENT_STATUS.PAID
    if (isPaid && !sameChamber) {
      return sendError(res, STATUS.BAD_REQUEST, "A paid booking can only be rescheduled in the same chamber.")
    }

    // 4. doctor still approved + active
    const doctor = await Doctor.findById(appointment.doctorId)
    const doctorUser = doctor ? await User.findOne({ _id: doctor.userId, ...VISIBLE_DOCTOR_USER }) : null
    if (!doctorUser) {
      return sendError(res, STATUS.NOT_FOUND, "This doctor is not available now.")
    }

    // 5. slot rules (skipId -> own old slot not counted as booked)
    const check = await checkSlotBookable({ doctor, chamberId, date, time, skipId: appointment._id })
    if (check.error) {
      return sendError(res, check.error.code, check.error.message)
    }
    const chamber = check.chamber

    // 6. one active booking per doctor per day (skip this same appointment)
    const already = await Appointment.findOne({
      _id: { $ne: appointment._id },
      patientId: req.user._id,
      doctorId: doctor._id,
      date,
      isActive: true,
      status: { $ne: APPOINTMENT_STATUS.COMPLETED },
    })
    if (already) {
      return sendError(res, STATUS.CONFLICT, "You already have a booking with this doctor on this date.")
    }

    // 7. update same document, doctor must confirm again
    appointment.chamberId = chamber._id
    appointment.date = date
    appointment.time = time
    appointment.startMinutes = slotToMinutes(time)
    if (!isPaid) appointment.fee = chamber.fee // CHANGED: paid booking keeps the fee it was paid for
    appointment.status = await getNewBookingStatus(chamber._id) // CHANGED: was always PENDING

    // 8. save (unique index stops two patients taking the same slot at once)
    try {
      await appointment.save()
    } catch (error) {
      if (error.code === 11000) {
        return sendError(res, STATUS.CONFLICT, "Slot already booked. Please pick another.")
      }
      throw error
    }

    const saved = await Appointment.findById(appointment._id).populate(APPOINTMENT_POPULATE)

    // CHANGED: rescheduled -> notify patient
    await createNotification({
      userId: req.user._id,
      role: ROLES.PATIENT,
      type: NOTIFICATION_TYPES.APPOINTMENT,
      message: `Your appointment with ${getDoctorName(saved)} is moved to ${saved.date} at ${saved.time}. ${getBookingStatusText(saved.status)}`, // CHANGED
      link: "appointments",
    })

    // CHANGED: rescheduled -> notify the hospital (new chamber is checked, so a move away from the hospital sends nothing)
    await notifyHospitalOfAppointment(
      saved,
      `An appointment with ${getDoctorName(saved)} is moved to ${saved.date} at ${saved.time}.`,
    )

        // CHANGED: patient rescheduled -> doctor must confirm again
    await notifyDoctorOfAppointment(
      saved,
      NOTIFICATION_TYPES.RESCHEDULE,
      `${req.user.name} moved the appointment to ${saved.date} at ${saved.time}.${saved.status === APPOINTMENT_STATUS.PENDING ? " Please confirm." : ""}`, // CHANGED
    )

    return sendSuccess(res, STATUS.OK, `Appointment rescheduled. ${getBookingStatusText(saved.status)}`, { // CHANGED
      appointment: toAppointmentData(saved),
    })
  }
}

module.exports = new PatientAppointmentController()
