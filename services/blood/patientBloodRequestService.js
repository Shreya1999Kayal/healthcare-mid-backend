const razorpay = require("../../config/razorpay")
const PatientBloodRequest = require("../../models/blood/PatientBloodRequest")
const PatientBloodTarget = require("../../models/blood/PatientBloodTarget")
const Payment = require("../../models/payment/Payment")
const fileUploadService = require("../common/fileUploadService")
const { createNotification } = require("../common/notificationService")
const { capturePayment } = require("../payment/paymentService")
const {
  ROLES,
  NOTIFICATION_TYPES,
  PAYMENT_STATUS,
  PATIENT_BLOOD_STATUS,
  BLOOD_TARGET_STATUS,
  BLOOD_TARGET_TYPES,
  REFUND_STATUS,
  BLOOD_UNPAID_DELETE_MINUTES,
  BLOOD_REPLY_DAYS,
} = require("../../utils/constants.utils.js")

// CHANGED: new file, shared helpers for patient blood requests (patient, hospital, blood bank, donor)

const toDateText = (date) => (date ? new Date(date).toISOString().slice(0, 10) : "")

// CHANGED: new - 21 days after payment, or end of the needed day (India), whichever is first
// requiredBy is saved as 00:00 UTC = 5:30 AM India, so + 18.5 hours = midnight in India
const getReplyDeadline = (requiredBy, paidAt) => {
  const lastReplyDate = new Date(new Date(paidAt).getTime() + BLOOD_REPLY_DAYS * 24 * 60 * 60 * 1000)
  const neededTill = new Date(new Date(requiredBy).getTime() + 18.5 * 60 * 60 * 1000)
  return neededTill < lastReplyDate ? neededTill : lastReplyDate
}

// provider sees the patient's phone only after accepting
const PHONE_STATUSES = [BLOOD_TARGET_STATUS.ACCEPTED, BLOOD_TARGET_STATUS.DISPATCHED, BLOOD_TARGET_STATUS.DELIVERED, BLOOD_TARGET_STATUS.DONATED]

// ================= WHAT REACT GETS =================
// one provider row (patient side)
const toTargetData = (target) => ({
  id: target._id,
  targetType: target.targetType,
  name: target.targetName,
  city: target.targetCity,
  status: target.status,
  rejectReason: target.rejectReason,
  refundAmount: target.refundAmount,
  refundStatus: target.refundStatus,
  acceptedAt: target.acceptedAt,
  dispatchedAt: target.dispatchedAt,
  deliveredAt: target.deliveredAt,
  donatedAt: target.donatedAt,
  endedAt: target.endedAt,
})

// one request + its provider rows (patient side)
const toRequestData = (request, targets) => ({
  id: request._id,
  patient: request.patient,
  hospitalName: request.hospitalName,
  hospitalCity: request.hospitalCity || "",
  group: request.group,
  component: request.component,
  units: request.units,
  urgency: request.urgency,
  requiredBy: toDateText(request.requiredBy),
  requestedOn: toDateText(request.createdAt),
  note: request.note,
  prescriptionUrl: request.prescription ? request.prescription.url : "",
  testReportUrl: request.testReport ? request.testReport.url : "",
  targetCount: request.targetCount,
  unitAmount: request.unitAmount, // CHANGED
  providerAmount: request.providerAmount, // CHANGED
  totalAmount: request.totalAmount,
  unitRefundStatus: request.unitRefundStatus, // CHANGED
  status: request.status,
  paidAt: request.paidAt,
  expiresAt: request.expiresAt,
  receivedAt: request.receivedAt,
  acceptedTargetId: request.acceptedTargetId,
  targets: targets.map(toTargetData),
})

// provider side (target.requestId populated, with requestId.patientUserId -> phone)
const toProviderData = (target) => {
  const request = target.requestId
  const showPhone = PHONE_STATUSES.includes(target.status)

  return {
    id: target._id,
    requestId: request._id,
    patient: request.patient,
    patientPhone: showPhone && request.patientUserId ? request.patientUserId.phone : "",
    hospitalName: request.hospitalName,
    hospitalCity: request.hospitalCity || "",
    group: request.group,
    component: request.component,
    units: request.units,
    urgency: request.urgency,
    requiredBy: toDateText(request.requiredBy),
    requestedOn: toDateText(target.createdAt),
    note: request.note,
    prescriptionUrl: request.prescription ? request.prescription.url : "",
    testReportUrl: request.testReport ? request.testReport.url : "",
    status: target.status,
    rejectReason: target.rejectReason,
    expiresAt: target.expiresAt,
  }
}

// ================= NOTIFICATIONS =================
// provider sidebar section name in React
const getProviderLink = (targetType) => {
  if (targetType === BLOOD_TARGET_TYPES.HOSPITAL) return "blood"
  if (targetType === BLOOD_TARGET_TYPES.DONOR) return "patient-requests" // CHANGED: donor route is patient-requests
  return "requests" // blood bank, camp
}

const notifyPatient = async (request, message) => {
  await createNotification({
    userId: request.patientUserId,
    role: ROLES.PATIENT,
    type: NOTIFICATION_TYPES.BLOOD,
    message,
    link: "bloodRequests",
  })
}

const notifyProvider = async (target, message) => {
  await createNotification({
    userId: target.targetUserId,
    role: target.targetRole,
    type: NOTIFICATION_TYPES.BLOOD,
    message,
    link: getProviderLink(target.targetType),
  })
}

// ================= MONEY =================
// paid payment of this request, or null
const getPaidPayment = async (request) => {
  if (!request || !request.paymentId) return null
  const payment = await Payment.findById(request.paymentId)
  if (!payment || !payment.razorpayPaymentId) return null
  if (payment.status !== PAYMENT_STATUS.PAID) return null
  return payment
}

// gives back the full ₹20 provider fee. Never throws: refund failure must not stop the action
const refundTarget = async (target, payment) => {
  if (target.refundId) return // already refunded once

  try {
    await capturePayment(payment.razorpayPaymentId, payment.amount) // safe if already captured
    const refund = await razorpay.payments.refund(payment.razorpayPaymentId, { amount: target.refundAmount * 100 })

    target.refundId = refund.id
    target.refundStatus = refund.status === "processed" ? REFUND_STATUS.REFUNDED : REFUND_STATUS.PROCESSING
    target.refundedAt = new Date()
    await target.save()

    // $inc so two refunds at the same time both count. Payment stays "paid" (Seva keeps ₹5 each)
    await Payment.findByIdAndUpdate(payment._id, {
      $inc: { refundedAmount: target.refundAmount },
      $push: { refunds: { refundId: refund.id, targetId: target._id, amount: target.refundAmount, status: refund.status } },
    })
  } catch (error) {
    console.log("Blood refund error - ", error?.statusCode, error?.error || error?.message)
    target.refundStatus = REFUND_STATUS.FAILED
    await target.save()
  }
}

// ================= ENDING A PROVIDER ROW =================
// pending -> rejected / cancelled / autoCancelled / expired + provider fee refund
// returns the updated row, or null if someone changed it first
const endTarget = async (targetId, status, reason, payment) => {
  const target = await PatientBloodTarget.findOneAndUpdate(
    { _id: targetId, status: BLOOD_TARGET_STATUS.PENDING }, // only pending -> no double refund
    { status, rejectReason: reason, endedAt: new Date() },
    { new: true },
  )
  if (!target) return null

  if (payment) await refundTarget(target, payment)
  return target
}

// CHANGED: nobody accepted -> give back the whole unit charge (₹20 x units), never reduced
// Called only by closeIfFinished, and only by the call that really closed the request -> runs once
const refundUnitCharge = async (request, payment) => {
  if (!payment || !request.unitAmount || request.unitRefundId) return

  try {
    await capturePayment(payment.razorpayPaymentId, payment.amount) // safe if already captured
    const refund = await razorpay.payments.refund(payment.razorpayPaymentId, { amount: request.unitAmount * 100 })

    await PatientBloodRequest.updateOne(
      { _id: request._id },
      {
        unitRefundId: refund.id,
        unitRefundStatus: refund.status === "processed" ? REFUND_STATUS.REFUNDED : REFUND_STATUS.PROCESSING,
        unitRefundedAt: new Date(),
      },
    )

    // same as provider refunds: payment stays "paid", Seva keeps ₹5 per provider
    await Payment.findByIdAndUpdate(payment._id, {
      $inc: { refundedAmount: request.unitAmount },
      $push: { refunds: { refundId: refund.id, targetId: null, amount: request.unitAmount, status: refund.status } },
    })
  } catch (error) {
    console.log("Blood unit refund error - ", error?.statusCode, error?.error || error?.message)
    await PatientBloodRequest.updateOne({ _id: request._id }, { unitRefundStatus: REFUND_STATUS.FAILED })
  }
}

// no provider left and none accepted -> request closed + unit charge refunded
const closeIfFinished = async (request) => {
  if (request.acceptedTargetId) return

  const pendingCount = await PatientBloodTarget.countDocuments({
    requestId: request._id,
    status: BLOOD_TARGET_STATUS.PENDING,
  })
  if (pendingCount > 0) return

  // CHANGED: only the call that really changes waiting -> closed goes on (no double unit refund)
  const result = await PatientBloodRequest.updateOne(
    { _id: request._id, status: PATIENT_BLOOD_STATUS.WAITING, acceptedTargetId: null },
    { status: PATIENT_BLOOD_STATUS.CLOSED },
  )
  if (result.modifiedCount !== 1) return

  // CHANGED: unit charge back in full
  const payment = await getPaidPayment(request)
  await refundUnitCharge(request, payment)
  await notifyPatient(
    request,
    `No provider accepted your ${request.group} request. The ₹${request.unitAmount} unit charge will also be refunded.`,
  )
}

// one provider accepted -> every other pending provider is auto-cancelled + refunded
const autoCancelOthers = async (request, winnerTargetId, payment) => {
  const others = await PatientBloodTarget.find({
    requestId: request._id,
    status: BLOOD_TARGET_STATUS.PENDING,
    _id: { $ne: winnerTargetId },
  })

  for (const other of others) {
    const ended = await endTarget(other._id, BLOOD_TARGET_STATUS.AUTO_CANCELLED, "Another provider accepted this request.", payment)
    if (ended) {
      await notifyProvider(ended, `The ${request.group} request for ${request.patient} was taken by another provider.`)
    }
  }
}

// ================= 24-HOUR EXPIRY =================
// filter: {} (cron, everyone) / { patientUserId } / { targetUserId } / { _id }
const expireOverdue = async (filter) => {
  const overdue = await PatientBloodTarget.find({
    ...filter,
    isPaid: true,
    status: BLOOD_TARGET_STATUS.PENDING,
    expiresAt: { $ne: null, $lt: new Date() },
  })

  for (const target of overdue) {
    const request = await PatientBloodRequest.findById(target.requestId)
    if (!request) continue

    const payment = await getPaidPayment(request)
    const ended = await endTarget(target._id, BLOOD_TARGET_STATUS.EXPIRED, "No reply before the deadline.", payment) // CHANGED
    if (!ended) continue

    await notifyPatient(request, `${ended.targetName} did not reply in time. ₹${ended.refundAmount} will be refunded.`)
    await notifyProvider(ended, `The ${request.group} request for ${request.patient} expired.`)
    await closeIfFinished(request)
  }
}

// ================= UPCOMING EXPIRY REMINDERS =================
// Notify once during the final 24 hours before the target reply deadline.
const notifyExpiringDonorRequests = async () => {
  const now = new Date()
  const soon = new Date(now.getTime() + 24 * 60 * 60 * 1000)
  const targets = await PatientBloodTarget.find({
    targetType: BLOOD_TARGET_TYPES.DONOR,
    targetRole: ROLES.DONOR,
    isPaid: true,
    status: BLOOD_TARGET_STATUS.PENDING,
    expiryReminderSentAt: null,
    expiresAt: { $gt: now, $lte: soon },
  })

  for (const target of targets) {
    const updated = await PatientBloodTarget.findOneAndUpdate(
      { _id: target._id, expiryReminderSentAt: null, status: BLOOD_TARGET_STATUS.PENDING },
      { $set: { expiryReminderSentAt: new Date() } },
      { new: true },
    )
    if (!updated) continue
    await createNotification({
      userId: target.targetUserId,
      role: ROLES.DONOR,
      type: NOTIFICATION_TYPES.BLOOD,
      message: "A patient blood request is expiring within 24 hours. Please respond soon.",
      link: "patient-requests",
    })
  }
}

// ================= UNPAID CLEANUP =================
// requests never paid -> delete files, rows, request
const deleteUnpaid = async () => {
  const cutOff = new Date(Date.now() - BLOOD_UNPAID_DELETE_MINUTES * 60 * 1000)
  const unpaid = await PatientBloodRequest.find({
    status: PATIENT_BLOOD_STATUS.AWAITING_PAYMENT,
    createdAt: { $lt: cutOff },
  })

  for (const request of unpaid) {
    await fileUploadService.deleteFile(request.prescription.publicId)
    await fileUploadService.deleteFile(request.testReport.publicId)
    await PatientBloodTarget.deleteMany({ requestId: request._id })
    await Payment.updateMany(
      { bloodRequestId: request._id, status: PAYMENT_STATUS.CREATED },
      { status: PAYMENT_STATUS.FAILED },
    )
    await request.deleteOne()
  }
}

module.exports = {
  toDateText,
  getReplyDeadline, // CHANGED
  toTargetData,
  toRequestData,
  toProviderData,
  notifyPatient,
  notifyProvider,
  getPaidPayment,
  refundTarget,
  endTarget,
  closeIfFinished,
  refundUnitCharge, // CHANGED
  autoCancelOthers,
  expireOverdue,
  notifyExpiringDonorRequests,
  deleteUnpaid,
}

