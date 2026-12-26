const BloodRequest = require("../../models/blood/BloodRequest")
const HospitalBloodStock = require("../../models/hospital/HospitalBloodStock")
// CHANGED: + notifyIfStockDropped
const { getOrCreateInventory, getReservedMap, getGroupRow, notifyIfStockDropped } = require("../../services/blood/bloodInventoryService")
const { createNotification } = require("../../services/common/notificationService")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, NOTIFICATION_TYPES, BLOOD_REQUEST_STATUS, BLOOD_REQUESTER } = require("../../utils/constants.utils.js") // CHANGED: + BLOOD_REQUESTER

const toDateText = (date) => (date ? new Date(date).toISOString().slice(0, 10) : "")

// CHANGED: what React gets (same names as BloodBankRequest)
const toBankRequestData = (request) => ({
  id: request._id,
  // CHANGED: patient request -> hospital name typed by the patient
  hospitalName: request.hospitalId ? request.hospitalId.hospitalName : request.hospitalName || "Hospital removed",
  requesterType: request.requesterType, // CHANGED: "hospital" | "patient"
  patient: request.patient,
  group: request.group,
  component: request.component,
  units: request.units,
  urgency: request.urgency,
  requiredBy: toDateText(request.requiredBy),
  requestedOn: toDateText(request.createdAt),
  note: request.note,
  status: request.status,
  rejectReason: request.rejectReason,
})

// only this bank's own request
const findMyRequest = (req) =>
  BloodRequest.findOne({ _id: req.params.id, bankUserId: req.user._id }).populate("hospitalId", "hospitalName userId")

// CHANGED: was notifyHospital - tells whoever sent the request
const notifyRequester = async (request, message) => {
  if (request.requesterType === BLOOD_REQUESTER.PATIENT) {
    if (!request.patientUserId) return
    await createNotification({
      userId: request.patientUserId,
      role: ROLES.PATIENT,
      type: NOTIFICATION_TYPES.BLOOD,
      message,
      link: "bloodRequests", // patient sidebar section
    })
    return
  }

  if (!request.hospitalId) return
  await createNotification({
    userId: request.hospitalId.userId,
    role: ROLES.HOSPITAL,
    type: NOTIFICATION_TYPES.BLOOD,
    message,
    link: "blood",
  })
}

class BloodRequestController {
  // ================= LIST =================
  getMyRequests = async (req, res) => {
    const requests = await BloodRequest.find({ bankUserId: req.user._id })
      .populate("hospitalId", "hospitalName userId")
      .sort({ createdAt: -1 })

    return sendSuccess(res, STATUS.OK, "Blood requests fetched successfully.", {
      bloodRequests: requests.map(toBankRequestData),
    })
  }

  // ================= ACCEPT =================
  // Units become "reserved" (total stays, available goes down)
  acceptRequest = async (req, res) => {
    const request = await findMyRequest(req)
    if (!request) {
      return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    }
    if (request.status !== BLOOD_REQUEST_STATUS.REQUESTED) {
      return sendError(res, STATUS.BAD_REQUEST, "Only new requests can be accepted.")
    }

    const inventory = await getOrCreateInventory(req.user)
    const reservedMap = await getReservedMap(req.user._id)
    const row = getGroupRow(inventory, request.group)
    const available = (row ? row.totalUnits : 0) - reservedMap[request.group]

    if (available < request.units) {
      return sendError(res, STATUS.BAD_REQUEST, `Only ${available} unit(s) of ${request.group} available.`)
    }

    request.status = BLOOD_REQUEST_STATUS.ACCEPTED
    request.acceptedAt = new Date()
    await request.save()

    await notifyRequester(request, `Your ${request.group} request for ${request.patient} was accepted. Units are reserved.`)

    // CHANGED: accepting reserves units -> available goes down -> maybe low / out alert
    await notifyIfStockDropped({
      user: req.user,
      group: request.group,
      before: available,
      after: available - request.units,
      limit: inventory.lowStockLimit,
    })

    return sendSuccess(res, STATUS.OK, "Request accepted.", { bloodRequest: toBankRequestData(request) })
  }

  // ================= REJECT =================
  rejectRequest = async (req, res) => {
    const request = await findMyRequest(req)
    if (!request) {
      return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    }
    if (request.status !== BLOOD_REQUEST_STATUS.REQUESTED) {
      return sendError(res, STATUS.BAD_REQUEST, "Only new requests can be rejected.")
    }

    request.status = BLOOD_REQUEST_STATUS.REJECTED
    request.rejectReason = req.body.reason
    request.rejectedAt = new Date()
    await request.save()

    await notifyRequester(request, `Your ${request.group} request for ${request.patient} was rejected: ${req.body.reason}`)

    return sendSuccess(res, STATUS.OK, "Request rejected.", { bloodRequest: toBankRequestData(request) })
  }

  // ================= CANCEL AFTER ACCEPTING =================
  // CHANGED: new - reserved units are counted from accepted requests, so they become free on their own
  cancelAccepted = async (req, res) => {
    const request = await findMyRequest(req)
    if (!request) {
      return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    }

    // only if still accepted (the hospital may cancel at the same moment)
    const cancelled = await BloodRequest.findOneAndUpdate(
      { _id: request._id, bankUserId: req.user._id, status: BLOOD_REQUEST_STATUS.ACCEPTED },
      { status: BLOOD_REQUEST_STATUS.REJECTED, rejectReason: req.body.reason, rejectedAt: new Date() },
      { new: true },
    ).populate("hospitalId", "hospitalName userId")
    if (!cancelled) {
      return sendError(res, STATUS.BAD_REQUEST, "Only an accepted request can be cancelled.")
    }

    const message = `Your accepted ${cancelled.group} request for ${cancelled.patient} can't be delivered. Please send a new request. Reason: ${req.body.reason}`
    await notifyRequester(cancelled, message.slice(0, 300)) // notification allows 300 characters

    return sendSuccess(res, STATUS.OK, "Request cancelled. Units are available again.", {
      bloodRequest: toBankRequestData(cancelled),
    })
  }

  // ================= DELIVER =================
  // Bank total goes down, hospital stock goes up
  deliverRequest = async (req, res) => {
    const request = await findMyRequest(req)
    if (!request) {
      return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    }
    if (request.status !== BLOOD_REQUEST_STATUS.ACCEPTED) {
      return sendError(res, STATUS.BAD_REQUEST, "Only accepted requests can be delivered.")
    }

    const inventory = await getOrCreateInventory(req.user)
    const row = getGroupRow(inventory, request.group)
    if (!row || row.totalUnits < request.units) {
      return sendError(res, STATUS.BAD_REQUEST, `Not enough ${request.group} units in your inventory.`)
    }

    // 1. take units out of the bank
    row.totalUnits = row.totalUnits - request.units
    await inventory.save()

    // 2. close the request
    request.status = BLOOD_REQUEST_STATUS.DELIVERED
    request.deliveredAt = new Date()
    await request.save()

    // 3. add units to the hospital's own blood stock (creates the group row if missing)
    if (request.hospitalId) {
      await HospitalBloodStock.findOneAndUpdate(
        { hospitalId: request.hospitalId._id, bloodGroup: request.group },
        { $inc: { units: request.units } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      )
    }

    // CHANGED: patient gets a different message (nothing goes to a hospital stock)
    const deliverMessage =
      request.requesterType === BLOOD_REQUESTER.PATIENT
        ? `${request.units} unit(s) of ${request.group} for ${request.patient} delivered to ${request.hospitalName}.`
        : `${request.units} unit(s) of ${request.group} for ${request.patient} delivered and added to your blood stock.`

    await notifyRequester(request, deliverMessage) // CHANGED

    return sendSuccess(res, STATUS.OK, "Marked as delivered.", { bloodRequest: toBankRequestData(request) })
  }
}

module.exports = new BloodRequestController()
