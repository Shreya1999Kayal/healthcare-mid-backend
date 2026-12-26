const crypto = require("crypto")
const razorpay = require("../../config/razorpay")
const Appointment = require("../../models/appointment/Appointment")
const Payment = require("../../models/payment/Payment")
const Leave = require("../../models/doctor/Leave") // CHANGED
require("../../models/blood/PatientBloodRequest") // CHANGED: so populate knows this model
const {
  APPOINTMENT_STATUS,
  APPOINTMENT_PAYMENT_STATUS,
  PAYMENT_STATUS,
  PAYMENT_HOLD_MINUTES,
  CHAMBER_TYPES, // CHANGED: receipt shows hospital name or clinic name
  PAYMENT_TYPES, // CHANGED: blood payments in the history
} = require("../../utils/constants.utils.js")

const { getNewBookingStatus } = require("../hospital/hospitalBookingService") // CHANGED: auto-confirm

// CHANGED: new file, shared payment helpers

// 500 -> { adminCommission: 50, doctorShare: 450 }
const splitAmount = (fee) => {
  const percent = Number(process.env.PLATFORM_COMMISSION_PERCENT) || 0
  const adminCommission = Math.round((fee * percent) / 100)
  return { adminCommission, doctorShare: fee - adminCommission }
}

// Razorpay rule: sha256(orderId|paymentId) with key secret must equal signature
const isValidSignature = (orderId, paymentId, signature) => {
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(orderId + "|" + paymentId)
    .digest("hex")
  return expected === signature
}

// Unpaid holds older than PAYMENT_HOLD_MINUTES -> slot free again
const releaseExpiredHolds = async () => {
  const cutOff = new Date(Date.now() - PAYMENT_HOLD_MINUTES * 60 * 1000)
  const expired = await Appointment.find({
    status: APPOINTMENT_STATUS.PENDING_PAYMENT,
    isActive: true,
    createdAt: { $lt: cutOff },
  })

  for (const appointment of expired) {
    appointment.isActive = false
    await appointment.save()
    await Payment.updateOne(
      { appointmentId: appointment._id, status: PAYMENT_STATUS.CREATED },
      { status: PAYMENT_STATUS.FAILED },
    )
  }
}

// Payment failed / closed -> mark failed + free the slot
const releaseHold = async (payment) => {
  payment.status = PAYMENT_STATUS.FAILED
  await payment.save()
  await Appointment.updateOne(
    { _id: payment.appointmentId, status: APPOINTMENT_STATUS.PENDING_PAYMENT },
    { isActive: false },
  )
}

// CRazorpay only holds the money ("authorized") until we capture it.
// Capture once; safe to call again if auto-capture already did it.
const capturePayment = async (razorpayPaymentId, amount) => {
  const rzpPayment = await razorpay.payments.fetch(razorpayPaymentId)
  if (rzpPayment.status === "authorized") {
    await razorpay.payments.capture(razorpayPaymentId, amount * 100, "INR")
  }
}

// Money received -> appointment goes to doctor as "pending" (doctor confirms like before)
// returns { appointment } OR { error }
const markPaid = async (payment, razorpayPaymentId, razorpaySignature) => {
  payment.razorpayPaymentId = razorpayPaymentId
  payment.razorpaySignature = razorpaySignature

  await capturePayment(razorpayPaymentId, payment.amount) 

  const appointment = await Appointment.findById(payment.appointmentId)

  // CHANGED: doctor went on leave while the patient was paying -> refund, don't book
  const leave = await Leave.findOne({
    doctorId: appointment.doctorId,
    chamberId: { $in: [appointment.chamberId, null] },
    from: { $lte: appointment.date },
    to: { $gte: appointment.date },
  })
  if (leave) {
    await razorpay.payments.refund(razorpayPaymentId, { amount: payment.amount * 100 })
    payment.status = PAYMENT_STATUS.REFUNDED
    await payment.save()
    appointment.isActive = false
    await appointment.save()
    return { error: "The doctor is on leave on this date. Your money will be refunded." }
  }

  appointment.status = await getNewBookingStatus(appointment.chamberId) // CHANGED: confirmed when the hospital auto-confirms
  appointment.paymentStatus = APPOINTMENT_PAYMENT_STATUS.PAID
  appointment.isActive = true // hold may have expired while paying

  try {
    await appointment.save()
  } catch (error) {
    // hold expired and someone else took the slot -> give money back
    if (error.code === 11000) {
      await razorpay.payments.refund(razorpayPaymentId, { amount: payment.amount * 100 })
      payment.status = PAYMENT_STATUS.REFUNDED
      await payment.save()
      return { error: "This slot was taken while you were paying. Your money will be refunded." }
    }
    throw error
  }

  payment.status = PAYMENT_STATUS.PAID
  await payment.save()
  return { appointment }
}

// Cancel of a paid appointment -> full refund (caller saves the appointment)
// Cancel of a paid appointment -> full refund (caller saves the appointment)
const refundAppointment = async (appointment) => {
  if (appointment.paymentStatus !== APPOINTMENT_PAYMENT_STATUS.PAID) return

  const payment = await Payment.findById(appointment.paymentId)
  if (!payment || payment.status !== PAYMENT_STATUS.PAID) return

  try {
    await capturePayment(payment.razorpayPaymentId, payment.amount)
    await razorpay.payments.refund(payment.razorpayPaymentId, { amount: payment.amount * 100 })
  } catch (error) {
    // CHANGED: Razorpay errors have no .message, the real reason is in error.error
    const reason = error?.error?.description || error?.message || "Refund failed."
    console.log("Razorpay refund error - ", error?.statusCode, error?.error)
    const refundError = new Error(`Refund failed: ${reason}`)
    refundError.statusCode = 400
    throw refundError
  }

  payment.status = PAYMENT_STATUS.REFUNDED
  await payment.save()

  appointment.paymentStatus = APPOINTMENT_PAYMENT_STATUS.REFUNDED
}

// CHANGED: same populate for payment list + receipt
// (written here, not taken from appointmentService, because appointmentService already imports this file)
const PAYMENT_POPULATE = [
  {
    path: "appointmentId",
    select: "date time chamberId",
    populate: {
      path: "chamberId",
      select: "chamberType clinicName address room hospitalId",
      populate: { path: "hospitalId", select: "hospitalName address" },
    },
  },
  {
    path: "doctorId",
    select: "userId specialisation",
    populate: { path: "userId", select: "name" },
  },
  { path: "patientId", select: "name email" },
  // CHANGED: details for blood payments
  {
    path: "bloodRequestId",
    select: "patient group units hospitalName hospitalCity unitAmount providerAmount targetCount",
  },
]

// CHANGED: what React gets (signature, adminCommission, doctorShare are never sent)
const toPaymentData = (payment) => {
  const appointment = payment.appointmentId
  const chamber = appointment ? appointment.chamberId : null
  const isHospital = chamber && chamber.chamberType === CHAMBER_TYPES.HOSPITAL
  const hospital = chamber ? chamber.hospitalId : null
  const doctor = payment.doctorId
  const patient = payment.patientId
  const blood = payment.bloodRequestId // CHANGED: populated request, or null

  return {
    id: payment._id,
    receiptNo: "SEVA-" + String(payment._id).slice(-8).toUpperCase(), // short number to show on receipt
    amount: payment.amount, // ₹
    status: payment.status,
    orderId: payment.razorpayOrderId,
    paymentId: payment.razorpayPaymentId,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt, // paid / refunded time
    appointment: appointment ? { id: appointment._id, date: appointment.date, time: appointment.time } : null,
    chamber: chamber
      ? {
          name: isHospital ? (hospital ? hospital.hospitalName : "Hospital removed") : chamber.clinicName,
          address: isHospital ? (hospital ? hospital.address : "") : chamber.address,
        }
      : null,
    doctor: doctor
      ? { name: doctor.userId ? doctor.userId.name : "", specialisation: doctor.specialisation }
      : null,
    patient: patient ? { name: patient.name, email: patient.email } : null,
    type: payment.type || PAYMENT_TYPES.APPOINTMENT, // CHANGED: appointment | bloodRequest
    refundedAmount: payment.refundedAmount || 0, // CHANGED: ₹ refunded so far
    bloodRequestId: blood ? blood._id : null, // CHANGED: only the id
    // CHANGED: new
    bloodRequest: blood
      ? {
          patient: blood.patient,
          group: blood.group,
          units: blood.units,
          hospitalName: blood.hospitalName,
          hospitalCity: blood.hospitalCity || "",
          unitAmount: blood.unitAmount,
          providerAmount: blood.providerAmount,
          providerCount: blood.targetCount,
        }
      : null,
  }
}

module.exports = {
  splitAmount,
  isValidSignature,
  releaseExpiredHolds,
  releaseHold,
  markPaid,
  refundAppointment,
  PAYMENT_POPULATE, // CHANGED
  toPaymentData, // CHANGED
  capturePayment, // CHANGED: blood request verify + refunds use it
}
