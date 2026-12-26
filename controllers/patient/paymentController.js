const mongoose = require("mongoose") // CHANGED: check receipt id (same as prescriptionController)
const User = require("../../models/user/User")
const Doctor = require("../../models/doctor/Doctor")
const Appointment = require("../../models/appointment/Appointment")
const Payment = require("../../models/payment/Payment")
const razorpay = require("../../config/razorpay")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const {
  STATUS,
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
  ROLES, // CHANGED: notification role
  NOTIFICATION_TYPES, // CHANGED
} = require("../../utils/constants.utils.js")
const { createNotification, notifyDoctorOfAppointment, getDoctorName } = require("../../services/common/notificationService") // CHANGED: + notifyDoctorOfAppointment
const {
  VISIBLE_DOCTOR_USER, // CHANGED: shared from appointmentService
  slotToMinutes,
  checkSlotBookable,
  APPOINTMENT_POPULATE,
  toAppointmentData,
} = require("../../services/appointment/appointmentService")
const {
  splitAmount,
  isValidSignature,
  releaseHold,
  markPaid,
  releaseExpiredHolds, // CHANGED: old holds -> failed before showing history
  PAYMENT_POPULATE, // CHANGED
  toPaymentData, // CHANGED
} = require("../../services/payment/paymentService")

const { getNewBookingStatus, getBookingStatusText } = require("../../services/hospital/hospitalBookingService") // CHANGED: auto-confirm

// CHANGED: new file, patient pays for a booking with Razorpay (replaces old POST /patient/appointments)

class PatientPaymentController {
  // ================= CREATE ORDER =================
  createOrder = async (req, res) => {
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

    // 3. slot rules (also frees expired holds)
    const check = await checkSlotBookable({ doctor, chamberId, date, time })
    if (check.error) {
      return sendError(res, check.error.code, check.error.message)
    }
    const chamber = check.chamber

    // 4. one active booking per patient per doctor per day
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

    // 5. fee always from DB, never from React
    const fee = chamber.fee
    const isFree = fee === 0
    // CHANGED: free booking -> confirmed or pending, paid booking -> waits for payment first
    const newStatus = isFree ? await getNewBookingStatus(chamber._id) : APPOINTMENT_STATUS.PENDING_PAYMENT

    // 6. hold the slot (free chamber -> normal pending booking)
    let appointment
    try {
      appointment = await Appointment.create({
        patientId: req.user._id,
        doctorId: doctor._id,
        chamberId: chamber._id,
        date,
        time,
        startMinutes: slotToMinutes(time),
        reason,
        fee,
        status: newStatus, // CHANGED
      })
    } catch (error) {
      if (error.code === 11000) {
        return sendError(res, STATUS.CONFLICT, "Slot already booked. Please pick another.")
      }
      throw error
    }

    // 7. free chamber -> done, no Razorpay
    if (isFree) {
      // CHANGED: free booking done -> notify patient
      await createNotification({
        userId: req.user._id,
        role: ROLES.PATIENT,
        type: NOTIFICATION_TYPES.APPOINTMENT,
        message: `Your appointment on ${date} at ${time} is booked. ${getBookingStatusText(newStatus)}`, // CHANGED
        link: "appointments",
      })

            // CHANGED: free booking -> notify the doctor
      await notifyDoctorOfAppointment(
        appointment,
        NOTIFICATION_TYPES.APPOINTMENT,
        `New appointment request from ${req.user.name} on ${date} at ${time}.`,
      )

      return sendSuccess(res, STATUS.CREATED, "Appointment booked successfully.", {
        free: true,
        appointmentId: appointment._id,
      })
    }

    // 8. Razorpay order (amount in paise)
    let order
    try {
      order = await razorpay.orders.create({
        amount: fee * 100,
        currency: "INR",
        receipt: String(appointment._id),
      })
    } catch (error) {
      appointment.isActive = false // free the slot again
      await appointment.save()
      return sendError(res, STATUS.SERVER_ERROR, "Payment could not start. Please try again.")
    }

    // 9. save payment + link it to the appointment
    const { adminCommission, doctorShare } = splitAmount(fee)
    const payment = await Payment.create({
      patientId: req.user._id,
      doctorId: doctor._id,
      appointmentId: appointment._id,
      amount: fee,
      adminCommission,
      doctorShare,
      razorpayOrderId: order.id,
    })

    appointment.paymentId = payment._id
    await appointment.save()

    return sendSuccess(res, STATUS.CREATED, "Order created. Please complete the payment.", {
      free: false,
      orderId: order.id,
      amount: order.amount, // paise, Razorpay Checkout needs this
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID, // public key only, never the secret
      appointmentId: appointment._id,
    })
  }

  // ================= VERIFY =================
  verifyPayment = async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body

    // 1. only this patient's payment
    const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id, patientId: req.user._id })
    if (!payment) {
      return sendError(res, STATUS.NOT_FOUND, "Payment not found.")
    }

    // 2. already done (verify clicked twice)
    if (payment.status === PAYMENT_STATUS.PAID) {
      const done = await Appointment.findById(payment.appointmentId).populate(APPOINTMENT_POPULATE)
      return sendSuccess(res, STATUS.OK, "Payment already verified.", { appointment: toAppointmentData(done) })
    }

    // 3. signature check
    if (!isValidSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
      await releaseHold(payment)
      return sendError(res, STATUS.BAD_REQUEST, "Payment verification failed.")
    }

    // 4. mark paid
    const result = await markPaid(payment, razorpay_payment_id, razorpay_signature)
    if (result.error) {
      return sendError(res, STATUS.CONFLICT, result.error)
    }

    const saved = await Appointment.findById(result.appointment._id).populate(APPOINTMENT_POPULATE)

    // CHANGED: payment done -> notify patient
    await createNotification({
      userId: req.user._id,
      role: ROLES.PATIENT,
      type: NOTIFICATION_TYPES.PAYMENT,
      message: `Payment of ₹${saved.fee} received. Your appointment with ${getDoctorName(saved)} on ${saved.date} at ${saved.time} is booked. ${getBookingStatusText(saved.status)}`, // CHANGED
      link: "appointments",
    })

        // CHANGED: paid booking -> notify the doctor (only now, unpaid holds are hidden from doctor)
    await notifyDoctorOfAppointment(
      saved,
      NOTIFICATION_TYPES.APPOINTMENT,
      `New paid appointment from ${req.user.name} on ${saved.date} at ${saved.time}.`,
    )

    return sendSuccess(res, STATUS.OK, `Payment successful. ${getBookingStatusText(saved.status)}`, { // CHANGED
      appointment: toAppointmentData(saved),
    })
  }

  // ================= FAILED / CLOSED =================
  paymentFailed = async (req, res) => {
    const payment = await Payment.findOne({
      razorpayOrderId: req.body.razorpay_order_id,
      patientId: req.user._id,
    })
    if (!payment) {
      return sendError(res, STATUS.NOT_FOUND, "Payment not found.")
    }

    // paid already -> don't undo
    if (payment.status === PAYMENT_STATUS.CREATED) {
      await releaseHold(payment)
    }

    return sendSuccess(res, STATUS.OK, "Payment cancelled. Slot is free again.")
  }

  // ================= HISTORY =================
  // CHANGED: new method, all my payments (newest first)
  getMyPayments = async (req, res) => {
    // 1. unpaid holds older than 10 min -> "failed", so list shows the right status
    await releaseExpiredHolds()

    // 2. only this patient's payments
    const payments = await Payment.find({ patientId: req.user._id })
      .populate(PAYMENT_POPULATE)
      .sort({ createdAt: -1 })

    return sendSuccess(res, STATUS.OK, "Payments fetched successfully.", {
      payments: payments.map(toPaymentData),
    })
  }

  // ================= RECEIPT =================
  // CHANGED: new method, receipt only when money was received (paid or refunded later)
  getMyReceipt = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, STATUS.NOT_FOUND, "Receipt not found.")
    }

    // _id + patientId -> can't open another patient's receipt
    const payment = await Payment.findOne({
      _id: req.params.id,
      patientId: req.user._id,
      status: { $in: [PAYMENT_STATUS.PAID, PAYMENT_STATUS.REFUNDED] },
    }).populate(PAYMENT_POPULATE)

    if (!payment) {
      return sendError(res, STATUS.NOT_FOUND, "Receipt not found.")
    }

    return sendSuccess(res, STATUS.OK, "Receipt fetched successfully.", {
      receipt: toPaymentData(payment),
    })
  }
}

module.exports = new PatientPaymentController()
