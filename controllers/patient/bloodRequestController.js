const mongoose = require("mongoose")
const User = require("../../models/user/User")
const Hospital = require("../../models/hospital/Hospital")
const HospitalBloodStock = require("../../models/hospital/HospitalBloodStock")
const BloodBank = require("../../models/bloodBank/BloodBank")
const BloodInventory = require("../../models/bloodBank/BloodInventory")
const PatientBloodRequest = require("../../models/blood/PatientBloodRequest")
const PatientBloodTarget = require("../../models/blood/PatientBloodTarget")
const Donor = require("../../models/donor/Donor")
const { getIneligibleReason } = require("../../utils/donorEligibility.utils")
const Payment = require("../../models/payment/Payment")
const razorpay = require("../../config/razorpay")
const fileUploadService = require("../../services/common/fileUploadService")
const { getReservedMap, getGroupRow } = require("../../services/blood/bloodInventoryService")
const { isValidSignature, capturePayment } = require("../../services/payment/paymentService")
const {
  toDateText,
  getReplyDeadline, // CHANGED
  toRequestData,
  notifyPatient,
  notifyProvider,
  getPaidPayment,
  endTarget,
  closeIfFinished,
  expireOverdue,
} = require("../../services/blood/patientBloodRequestService")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const {
  STATUS,
  ROLES,
  APPROVAL_STATUS,
  BLOOD_GROUPS,
  PAYMENT_STATUS,
  PAYMENT_TYPES,
  BLOOD_REQUEST_FEE,
  BLOOD_REFUND_AMOUNT,
  BLOOD_UNIT_PRICE, // CHANGED
  BLOOD_TARGETS_MAX,
  BLOOD_TARGET_TYPES,
  BLOOD_TARGET_STATUS,
  PATIENT_BLOOD_STATUS,
} = require("../../utils/constants.utils.js")

// patient sends one request to selected providers and pays ₹20 per provider

// today "yyyy-mm-dd" in India time (server runs in UTC)
const getTodayText = () => new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10)

// approved + active login
const OPEN_USER = { approvalStatus: APPROVAL_STATUS.APPROVED, isActive: true, isBlocked: false, isDeleted: false }

const BLOOD_FOLDER = "seva/blood-requests"

// ================= PROVIDER LISTS =================
const getHospitalProviders = async (group) => {
  const users = await User.find({ ...OPEN_USER, role: ROLES.HOSPITAL }).select("_id")
  const userIds = users.map((user) => user._id)
  const hospitals = await Hospital.find({ userId: { $in: userIds } }).select("hospitalName city").sort({ hospitalName: 1 })

  const list = []
  for (const hospital of hospitals) {
    const stock = await HospitalBloodStock.findOne({ hospitalId: hospital._id, bloodGroup: group })
    list.push({
      id: hospital._id,
      type: BLOOD_TARGET_TYPES.HOSPITAL,
      name: hospital.hospitalName,
      city: hospital.city,
      units: stock ? stock.units : 0,
    })
  }
  return list
}

// blood banks only, units = total - reserved
const getBankProviders = async (group) => {
  const users = await User.find({ ...OPEN_USER, role: ROLES.BLOOD_BANK }).select("_id") // CHANGED: camps removed
  const userIds = users.map((user) => user._id)
  const banks = await BloodBank.find({ userId: { $in: userIds } }).select("bankName city userId").sort({ bankName: 1 })

  const list = []
  for (const bank of banks) {
    let units = 0
    const inventory = await BloodInventory.findOne({ userId: bank.userId })
    if (inventory) {
      const reserved = await getReservedMap(bank.userId)
      const row = getGroupRow(inventory, group)
      units = (row ? row.totalUnits : 0) - reserved[group]
    }
    list.push({ id: bank._id, type: BLOOD_TARGET_TYPES.BLOOD_BANK, name: bank.bankName, city: bank.city, units })
  }
  return list
}

// donor profile (blood group) is not built yet -> all approved active donors
const getDonorProviders = async (group, city) => {
  const users = await User.find({ ...OPEN_USER, role: ROLES.DONOR }).select("_id name")
  const donors = await Donor.find({
    userId: { $in: users.map((user) => user._id) },
    ...(group ? { bloodGroup: group } : {}),
    ...(city ? { city: String(city).trim() } : {}),
    available: { $ne: false },
  }).collation({ locale: "en", strength: 2 }).select("userId fullName bloodGroup city bio profilePhoto dateOfBirth weight lastDonationDate").sort({ fullName: 1 })
  const today = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10)
  const eligibleDonors = donors.filter((donor) => !getIneligibleReason(donor, today))
  const byId = new Map(users.map((user) => [String(user._id), user]))
  return eligibleDonors.map((donor) => {
    const user = byId.get(String(donor.userId))
    return {
      id: donor.userId,
      type: BLOOD_TARGET_TYPES.DONOR,
      name: donor.fullName || user?.name || "Donor",
      city: donor.city,
      bloodGroup: donor.bloodGroup,
      bio: donor.bio || "",
      profilePhoto: donor.profilePhoto?.url || "",
      units: null,
    }
  })
}

// ================= ONE PICKED PROVIDER -> row details (null = not allowed) =================
const findProvider = async (targetType, targetId, group) => {
  if (!mongoose.Types.ObjectId.isValid(targetId)) return null

  if (targetType === BLOOD_TARGET_TYPES.HOSPITAL) {
    const hospital = await Hospital.findById(targetId)
    if (!hospital) return null
    const user = await User.findOne({ _id: hospital.userId, ...OPEN_USER, role: ROLES.HOSPITAL })
    if (!user) return null
    return {
      targetType,
      targetId: hospital._id,
      targetUserId: user._id,
      targetRole: user.role,
      targetName: hospital.hospitalName,
      targetCity: hospital.city,
    }
  }

  if (targetType === BLOOD_TARGET_TYPES.BLOOD_BANK) {
    const bank = await BloodBank.findById(targetId)
    if (!bank) return null
    const user = await User.findOne({ _id: bank.userId, ...OPEN_USER, role: ROLES.BLOOD_BANK }) // CHANGED: camps can't be picked
    if (!user) return null
    return {
      targetType,
      targetId: bank._id,
      targetUserId: user._id,
      targetRole: user.role,
      targetName: bank.bankName,
      targetCity: bank.city,
    }
  }

  if (targetType === BLOOD_TARGET_TYPES.DONOR) {
    const user = await User.findOne({ _id: targetId, ...OPEN_USER, role: ROLES.DONOR })
    if (!user) return null

    // Recheck the saved donor profile when the patient submits the request.
    const donor = await Donor.findOne({
      userId: user._id,
      bloodGroup: group,
      available: true,
    })
    if (!donor || getIneligibleReason(donor, getTodayText())) return null

    return {
      targetType,
      targetId: user._id,
      targetUserId: user._id,
      targetRole: user.role,
      targetName: donor.fullName,
      targetCity: donor.city,
    }
  }

  return null
}

// targets come as text in form-data -> list (bad text = empty list)
const readTargets = (text) => {
  try {
    const list = JSON.parse(text)
    if (!Array.isArray(list)) return []
    return list
  } catch (error) {
    return []
  }
}

// only this patient's request
const findMyRequest = async (req) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return null
  return PatientBloodRequest.findOne({ _id: req.params.id, patientUserId: req.user._id })
}

// request + its provider rows -> React data
const buildRequestData = async (request) => {
  const targets = await PatientBloodTarget.find({ requestId: request._id }).sort({ createdAt: 1 })
  return toRequestData(request, targets)
}

class PatientBloodRequestController {
  // ================= PROVIDERS (step 2 tabs) =================
  // GET ?type=hospital|bloodBank|donor&group=O-
  getProviders = async (req, res) => {
    const { type, group } = req.query

    if (!Object.values(BLOOD_TARGET_TYPES).includes(type)) {
      return sendError(res, STATUS.BAD_REQUEST, "Pick hospitals, blood banks or donors.")
    }
    if (!BLOOD_GROUPS.includes(group)) {
      return sendError(res, STATUS.BAD_REQUEST, "Pick a blood group first.")
    }

    let providers = []
    if (type === BLOOD_TARGET_TYPES.HOSPITAL) providers = await getHospitalProviders(group)
    if (type === BLOOD_TARGET_TYPES.BLOOD_BANK) providers = await getBankProviders(group)
    if (type === BLOOD_TARGET_TYPES.DONOR) providers = await getDonorProviders(group, req.query.city)

    return sendSuccess(res, STATUS.OK, "Providers fetched successfully.", {
      providers,
      fee: BLOOD_REQUEST_FEE,
      unitPrice: BLOOD_UNIT_PRICE, // CHANGED
    })
  }

  // ================= MY REQUESTS =================
  getMyRequests = async (req, res) => {
    // 1. overdue rows -> expired + refunded first
    await expireOverdue({ patientUserId: req.user._id })

    // 2. paid requests only (unpaid ones are hidden and cleaned by cron)
    const requests = await PatientBloodRequest.find({
      patientUserId: req.user._id,
      status: { $ne: PATIENT_BLOOD_STATUS.AWAITING_PAYMENT },
    }).sort({ createdAt: -1 })

    const ids = requests.map((request) => request._id)
    const targets = await PatientBloodTarget.find({ requestId: { $in: ids } }).sort({ createdAt: 1 })

    const list = []
    for (const request of requests) {
      const mine = targets.filter((target) => String(target.requestId) === String(request._id))
      list.push(toRequestData(request, mine))
    }

    return sendSuccess(res, STATUS.OK, "Blood requests fetched successfully.", { bloodRequests: list })
  }

  // ================= ONE REQUEST =================
  getRequest = async (req, res) => {
    await expireOverdue({ patientUserId: req.user._id })

    const request = await findMyRequest(req)
    if (!request) {
      return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    }

    return sendSuccess(res, STATUS.OK, "Blood request fetched successfully.", {
      bloodRequest: await buildRequestData(request),
    })
  }

  getDonorContact = async (req, res) => {
    const request = await findMyRequest(req)
    if (!request) return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    const target = await PatientBloodTarget.findOne({
      _id: req.params.targetId,
      requestId: request._id,
      patientUserId: req.user._id,
      targetType: BLOOD_TARGET_TYPES.DONOR,
      isPaid: true,
      status: { $in: [BLOOD_TARGET_STATUS.ACCEPTED, BLOOD_TARGET_STATUS.DISPATCHED, BLOOD_TARGET_STATUS.DELIVERED, BLOOD_TARGET_STATUS.DONATED] },
    })
    if (!target || !request.paymentId) return sendError(res, STATUS.FORBIDDEN, "Paid donor contact access is required.")
    const payment = await Payment.findOne({
      _id: request.paymentId,
      bloodRequestId: request._id,
      patientId: req.user._id,
      status: PAYMENT_STATUS.PAID,
      razorpayPaymentId: { $ne: "" },
    })
    if (!payment) return sendError(res, STATUS.FORBIDDEN, "Paid donor contact access is required.")
    const donor = await Donor.findOne({ userId: target.targetUserId }).select("phone")
    if (!donor) return sendError(res, STATUS.NOT_FOUND, "Donor profile not found.")
    return sendSuccess(res, STATUS.OK, "Donor contact fetched successfully.", { phone: donor.phone })
  }

  // ================= SAVE REQUEST (not sent until paid) =================
  createRequest = async (req, res) => {
    const { patient, hospitalName, hospitalCity, group, component, units, urgency, requiredBy, note } = req.body

    // 1. date
    if (requiredBy < getTodayText()) {
      return sendError(res, STATUS.BAD_REQUEST, "Date can't be in the past.")
    }

    // 2. both files
    const files = req.files || {}
    if (!files.prescription || !files.testReport) {
      return sendError(res, STATUS.BAD_REQUEST, "Upload the prescription and the blood group test report.")
    }

    // 3. picked providers
    const picked = readTargets(req.body.targets)
    if (picked.length === 0) {
      return sendError(res, STATUS.BAD_REQUEST, "Pick at least one hospital, blood bank or donor.")
    }
    if (picked.length > BLOOD_TARGETS_MAX) {
      return sendError(res, STATUS.BAD_REQUEST, `You can pick up to ${BLOOD_TARGETS_MAX} providers.`)
    }

    const providers = []
    const seen = []
    for (const item of picked) {
      const key = item.targetType + "-" + item.targetId
      if (seen.includes(key)) continue // same provider twice -> once
      seen.push(key)

      const provider = await findProvider(item.targetType, item.targetId, group)
      if (!provider) {
        return sendError(res, STATUS.BAD_REQUEST, "One of the providers you picked is not taking requests now. Please refresh the list.")
      }
      providers.push(provider)
    }

    // CHANGED: unit charge once + provider fee per provider (always from DB values, never from React)
    const unitAmount = units * BLOOD_UNIT_PRICE
    const providerAmount = providers.length * BLOOD_REQUEST_FEE

    // 4. upload files
    const prescription = await fileUploadService.uploadFile(files.prescription[0], BLOOD_FOLDER)
    const testReport = await fileUploadService.uploadFile(files.testReport[0], BLOOD_FOLDER)

    // 5. save request + one row per provider (delete files if saving fails)
    let request = null
    try {
      request = await PatientBloodRequest.create({
        patientUserId: req.user._id,
        patient,
        hospitalName,
        hospitalCity,
        group,
        component,
        units,
        urgency,
        requiredBy,
        note,
        prescription: { fileName: files.prescription[0].originalname, url: prescription.url, publicId: prescription.publicId },
        testReport: { fileName: files.testReport[0].originalname, url: testReport.url, publicId: testReport.publicId },
        targetCount: providers.length,
        unitAmount, // CHANGED
        providerAmount, // CHANGED
        totalAmount: unitAmount + providerAmount, // CHANGED: was providers x 30 only
      })

      for (const provider of providers) {
        await PatientBloodTarget.create({
          ...provider,
          requestId: request._id,
          patientUserId: req.user._id,
          group,
          units,
        })
      }
    } catch (error) {
      await fileUploadService.deleteFile(prescription.publicId)
      await fileUploadService.deleteFile(testReport.publicId)
      if (request) {
        await PatientBloodTarget.deleteMany({ requestId: request._id })
        await request.deleteOne()
      }
      throw error
    }

    return sendSuccess(
      res,
      STATUS.CREATED,
      `Pay ₹${request.totalAmount} (units ₹${unitAmount} + providers ₹${providerAmount}) to send this request.`, // CHANGED
      { bloodRequest: await buildRequestData(request) },
    )
  }

  // ================= RAZORPAY ORDER =================
  createOrder = async (req, res) => {
    const request = await findMyRequest(req)
    if (!request) {
      return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    }
    if (request.status !== PATIENT_BLOOD_STATUS.AWAITING_PAYMENT) {
      return sendError(res, STATUS.BAD_REQUEST, "This request is already paid.")
    }

    // CHANGED: don't take money when the date has passed
    if (toDateText(request.requiredBy) < getTodayText()) {
      return sendError(res, STATUS.BAD_REQUEST, "The needed date has passed. Please make a new request.")
    }

    // retry -> old unfinished orders of this request become failed
    await Payment.updateMany(
      { bloodRequestId: request._id, status: PAYMENT_STATUS.CREATED },
      { status: PAYMENT_STATUS.FAILED },
    )

    // amount always from DB (targetCount x 30), never from React
    let order
    try {
      order = await razorpay.orders.create({
        amount: request.totalAmount * 100,
        currency: "INR",
        receipt: String(request._id),
      })
    } catch (error) {
      return sendError(res, STATUS.SERVER_ERROR, "Payment could not start. Please try again.")
    }

    const payment = await Payment.create({
      type: PAYMENT_TYPES.BLOOD_REQUEST,
      patientId: req.user._id,
      bloodRequestId: request._id,
      amount: request.totalAmount,
      adminCommission: request.totalAmount, // Seva's share = amount - refunds
      doctorShare: 0,
      razorpayOrderId: order.id,
    })

    request.paymentId = payment._id
    await request.save()

    return sendSuccess(res, STATUS.CREATED, "Order created. Please complete the payment.", {
      orderId: order.id,
      amount: order.amount, // paise
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID, // public key only
      requestId: request._id,
    })
  }

  // ================= VERIFY -> request goes to providers =================
  verifyPayment = async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body

    // 1. only this patient's blood payment
    const payment = await Payment.findOne({
      razorpayOrderId: razorpay_order_id,
      patientId: req.user._id,
      type: PAYMENT_TYPES.BLOOD_REQUEST,
    })
    if (!payment) {
      return sendError(res, STATUS.NOT_FOUND, "Payment not found.")
    }

    const request = await PatientBloodRequest.findById(payment.bloodRequestId)
    if (!request) {
      return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    }

    // 2. verify clicked twice
    if (payment.status === PAYMENT_STATUS.PAID) {
      return sendSuccess(res, STATUS.OK, "Payment already verified.", { bloodRequest: await buildRequestData(request) })
    }

    // 3. signature check
    if (!isValidSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
      payment.status = PAYMENT_STATUS.FAILED
      await payment.save()
      return sendError(res, STATUS.BAD_REQUEST, "Payment verification failed.")
    }

    // 4. take the money
    payment.razorpayPaymentId = razorpay_payment_id
    payment.razorpaySignature = razorpay_signature
    await capturePayment(razorpay_payment_id, payment.amount)
    payment.status = PAYMENT_STATUS.PAID
    await payment.save()

    // 5. reply window begins when payment is verified
    const now = new Date()
    const replyBy = getReplyDeadline(request.requiredBy, now) // CHANGED

    request.paymentId = payment._id
    request.status = PATIENT_BLOOD_STATUS.WAITING
    request.paidAt = now
    request.expiresAt = replyBy
    await request.save()

    // 6. providers can see it now
    await PatientBloodTarget.updateMany({ requestId: request._id }, { isPaid: true, expiresAt: request.expiresAt })

    // 7. notify
    const targets = await PatientBloodTarget.find({ requestId: request._id })
    for (const target of targets) {
      await notifyProvider(
        target,
        `New blood request: ${request.units} unit(s) of ${request.group} for ${request.patient} at ${request.hospitalName}. Please reply by ${toDateText(request.expiresAt)}.`, // CHANGED
      )
    }
    await notifyPatient(request, `Payment of ₹${payment.amount} received. Your ${request.group} request was sent to ${targets.length} provider(s).`)

    return sendSuccess(res, STATUS.OK, "Payment successful. Request sent.", {
      bloodRequest: toRequestData(request, targets),
    })
  }

  // ================= PAYMENT FAILED / CLOSED =================
  paymentFailed = async (req, res) => {
    const payment = await Payment.findOne({
      razorpayOrderId: req.body.razorpay_order_id,
      patientId: req.user._id,
      type: PAYMENT_TYPES.BLOOD_REQUEST,
    })
    if (!payment) {
      return sendError(res, STATUS.NOT_FOUND, "Payment not found.")
    }

    if (payment.status === PAYMENT_STATUS.CREATED) {
      payment.status = PAYMENT_STATUS.FAILED
      await payment.save()
    }

    return sendSuccess(res, STATUS.OK, "Payment cancelled. You can try again.")
  }

  // ================= CANCEL ONE PROVIDER =================
  cancelTarget = async (req, res) => {
    const request = await findMyRequest(req)
    if (!request || request.status === PATIENT_BLOOD_STATUS.AWAITING_PAYMENT) {
      return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    }
    if (request.acceptedTargetId) {
      return sendError(res, STATUS.BAD_REQUEST, "A provider already accepted this request. It can't be cancelled now.")
    }
    if (!mongoose.Types.ObjectId.isValid(req.params.targetId)) {
      return sendError(res, STATUS.NOT_FOUND, "Provider not found in this request.")
    }

    const found = await PatientBloodTarget.findOne({ _id: req.params.targetId, requestId: request._id })
    if (!found) {
      return sendError(res, STATUS.NOT_FOUND, "Provider not found in this request.")
    }
    if (found.status !== BLOOD_TARGET_STATUS.PENDING) {
      return sendError(res, STATUS.BAD_REQUEST, `This provider is already ${found.status}.`)
    }

    const payment = await getPaidPayment(request)
    const ended = await endTarget(found._id, BLOOD_TARGET_STATUS.CANCELLED, "Cancelled by patient.", payment)
    if (!ended) {
      return sendError(res, STATUS.CONFLICT, "This provider just replied. Please refresh.")
    }

    await notifyProvider(ended, `Patient ${request.patient} cancelled the ${request.group} request.`)
    await closeIfFinished(request)

    const fresh = await PatientBloodRequest.findById(request._id)
    // CHANGED: last provider cancelled -> request closed -> unit charge back too
    const unitBack = fresh.status === PATIENT_BLOOD_STATUS.CLOSED ? fresh.unitAmount : 0
    return sendSuccess(res, STATUS.OK, `Cancelled. ₹${ended.refundAmount + unitBack} will be refunded.`, {
      bloodRequest: await buildRequestData(fresh),
    })
  }

  // ================= CANCEL ALL PENDING PROVIDERS =================
  cancelRequest = async (req, res) => {
    const request = await findMyRequest(req)
    if (!request || request.status === PATIENT_BLOOD_STATUS.AWAITING_PAYMENT) {
      return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    }
    if (request.acceptedTargetId) {
      return sendError(res, STATUS.BAD_REQUEST, "A provider already accepted this request. It can't be cancelled now.")
    }

    const payment = await getPaidPayment(request)
    const pending = await PatientBloodTarget.find({ requestId: request._id, status: BLOOD_TARGET_STATUS.PENDING })

    let count = 0
    for (const target of pending) {
      const ended = await endTarget(target._id, BLOOD_TARGET_STATUS.CANCELLED, "Cancelled by patient.", payment)
      if (ended) {
        count = count + 1
        await notifyProvider(ended, `Patient ${request.patient} cancelled the ${request.group} request.`)
      }
    }
    await closeIfFinished(request)

    const fresh = await PatientBloodRequest.findById(request._id)
    // ₹20 per provider + full unit charge (request is closed now)
    const unitBack = fresh.status === PATIENT_BLOOD_STATUS.CLOSED ? fresh.unitAmount : 0
    const refundTotal = count * BLOOD_REFUND_AMOUNT + unitBack
    return sendSuccess(res, STATUS.OK, `${count} provider(s) cancelled. ₹${refundTotal} will be refunded.`, {
      bloodRequest: await buildRequestData(fresh),
    })
  }

  // ================= PATIENT GOT THE BLOOD =================
  markReceived = async (req, res) => {
    const request = await findMyRequest(req)
    if (!request) {
      return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    }
    if (request.status !== PATIENT_BLOOD_STATUS.DELIVERED) {
      return sendError(res, STATUS.BAD_REQUEST, "You can confirm only after the provider marks it delivered.")
    }

    if (!request.receivedAt) {
      request.receivedAt = new Date()
      await request.save()
    }

    return sendSuccess(res, STATUS.OK, "Thanks for confirming.", { bloodRequest: await buildRequestData(request) })
  }
}

module.exports = new PatientBloodRequestController()
