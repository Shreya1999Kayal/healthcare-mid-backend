const Appointment = require("../../models/appointment/Appointment")
const {
  APPOINTMENT_STATUS,
  APPOINTMENT_PAYMENT_STATUS,
  ROLES,
  NOTIFICATION_TYPES,
} = require("../../utils/constants.utils.js")
const { getTodayIso } = require("../doctor/slotService")
const { refundAppointment } = require("../payment/paymentService")
const { createNotification, notifyDoctorOfAppointment } = require("../common/notificationService")

// CHANGED: new file, doctor never confirmed and the date passed -> cancel + full refund

const RETRY_AFTER_MINUTES = 10

// One failed refund must not stop the other bookings
const tryRefund = async (appointment) => {
  try {
    await refundAppointment(appointment) // does nothing for free bookings
    await appointment.save()
  } catch (error) {
    console.log("Error in tryRefund - ", String(appointment._id), error.message)
  }
}

// filter: {} = everyone (cron), { patientId } or { doctorId } = when a list opens
const expireOldPending = async (filter = {}) => {
  const oldBookings = await Appointment.find({
    ...filter,
    status: APPOINTMENT_STATUS.PENDING,
    isActive: true,
    date: { $lt: getTodayIso() },
  }).select("_id")

  for (const item of oldBookings) {
    // only one call can change pending -> cancelled, so no double refund
    const appointment = await Appointment.findOneAndUpdate(
      { _id: item._id, status: APPOINTMENT_STATUS.PENDING, date: { $lt: getTodayIso() } },
      {
        status: APPOINTMENT_STATUS.CANCELLED,
        isActive: false,
        cancelReason: "The doctor did not confirm in time.",
        cancelledBy: "system",
      },
      { new: true },
    )
    if (!appointment) continue // changed by someone else first

    await tryRefund(appointment)

    let refundText = ""
    if (appointment.paymentStatus === APPOINTMENT_PAYMENT_STATUS.REFUNDED) refundText = " Your payment will be refunded."
    if (appointment.paymentStatus === APPOINTMENT_PAYMENT_STATUS.PAID) refundText = " Your refund is being processed."

    await createNotification({
      userId: appointment.patientId,
      role: ROLES.PATIENT,
      type: NOTIFICATION_TYPES.APPOINTMENT,
      message: `Your appointment on ${appointment.date} at ${appointment.time} was cancelled because the doctor did not confirm.${refundText}`,
      link: "appointments",
    })
    await notifyDoctorOfAppointment(
      appointment,
      NOTIFICATION_TYPES.CANCELLATION,
      `The appointment on ${appointment.date} at ${appointment.time} was cancelled because it was not confirmed.`,
    )
  }
}

// Cron only: try again when an earlier refund failed
const retryFailedRefunds = async () => {
  const cutOff = new Date(Date.now() - RETRY_AFTER_MINUTES * 60 * 1000)
  const waiting = await Appointment.find({
    status: APPOINTMENT_STATUS.CANCELLED,
    cancelledBy: "system",
    paymentStatus: APPOINTMENT_PAYMENT_STATUS.PAID,
    updatedAt: { $lt: cutOff },
  })
  for (const appointment of waiting) {
    await tryRefund(appointment)
  }
}

module.exports = { expireOldPending, retryFailedRefunds }
