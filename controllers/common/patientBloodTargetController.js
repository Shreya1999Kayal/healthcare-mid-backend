const mongoose = require("mongoose")
const PatientBloodRequest = require("../../models/blood/PatientBloodRequest")
const PatientBloodTarget = require("../../models/blood/PatientBloodTarget")
const Donor = require("../../models/donor/Donor")
const { getIneligibleReason } = require("../../utils/donorEligibility.utils")
const { getNearbyDonationDate } = require("../../services/blood/donorDonationRecordService") // CHANGED
const HospitalBloodStock = require("../../models/hospital/HospitalBloodStock")
// CHANGED: + notifyIfStockDropped
const { getOrCreateInventory, getReservedMap, getGroupRow, notifyIfStockDropped } = require("../../services/blood/bloodInventoryService")
const {
  toProviderData,
  notifyPatient,
  getPaidPayment,
  refundTarget, // CHANGED
  endTarget,
  closeIfFinished,
  autoCancelOthers,
  expireOverdue,
} = require("../../services/blood/patientBloodRequestService")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const {
  STATUS,
  BLOOD_TARGET_TYPES,
  BLOOD_TARGET_STATUS,
  PATIENT_BLOOD_STATUS,
} = require("../../utils/constants.utils.js")

// CHANGED: new file, incoming patient blood requests for hospital / blood bank / donor
// Units: blood bank -> reserved on accept, taken out on deliver (same as hospital requests)
//        hospital   -> taken out of HospitalBloodStock on accept
//        donor      -> no stock

const takeHospitalUnits = (hospitalId, group, units) =>
  HospitalBloodStock.findOneAndUpdate(
    { hospitalId, bloodGroup: group, units: { $gte: units } }, // only if enough
    { $inc: { units: -units } },
    { new: true },
  )

const giveHospitalUnitsBack = (hospitalId, group, units) =>
  HospitalBloodStock.updateOne({ hospitalId, bloodGroup: group }, { $inc: { units } })

const POPULATE_REQUEST = { path: "requestId", populate: { path: "patientUserId", select: "phone" } }

class PatientBloodTargetController {
  constructor(targetType) {
    this.targetType = targetType // hospital | bloodBank | donor
  }

  // only this provider's own paid row
  findMyTarget = async (req) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return null
    return PatientBloodTarget.findOne({
      _id: req.params.id,
      targetUserId: req.user._id,
      targetType: this.targetType,
      isPaid: true,
    })
  }

  // row + request -> React data
  sendRow = async (res, message, targetId) => {
    const row = await PatientBloodTarget.findById(targetId).populate(POPULATE_REQUEST)
    return sendSuccess(res, STATUS.OK, message, { bloodRequest: toProviderData(row) })
  }

  // ================= LIST =================
  // GET ?status=pending (optional)
  getRequests = async (req, res) => {
    await expireOverdue({ targetUserId: req.user._id })

    const filter = { targetUserId: req.user._id, targetType: this.targetType, isPaid: true }
    if (req.query.status && Object.values(BLOOD_TARGET_STATUS).includes(req.query.status)) {
      filter.status = req.query.status
    }

    const targets = await PatientBloodTarget.find(filter).populate(POPULATE_REQUEST).sort({ createdAt: -1 })

    const list = []
    for (const target of targets) {
      if (target.requestId) list.push(toProviderData(target)) // request deleted -> skip
    }

    return sendSuccess(res, STATUS.OK, "Patient blood requests fetched successfully.", { bloodRequests: list })
  }

  // ================= ACCEPT (first one wins) =================
  acceptRequest = async (req, res) => {
    const target = await this.findMyTarget(req)
    if (!target) {
      return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    }
    if (target.status !== BLOOD_TARGET_STATUS.PENDING) {
      return sendError(res, STATUS.BAD_REQUEST, `This request is already ${target.status}.`)
    }
    if (this.targetType === BLOOD_TARGET_TYPES.DONOR) {
      const donor = await Donor.findOne({ userId: req.user._id })
      if (!donor || donor.available === false) {
        return sendError(res, STATUS.FORBIDDEN, "You are not available to accept donor requests.")
      }
      const today = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10)
      const reason = getIneligibleReason(donor, today)
      if (reason) return sendError(res, STATUS.FORBIDDEN, reason)

      // CHANGED: one accepted request at a time (a donor can donate only once in 90 days)
      const active = await PatientBloodTarget.findOne({
        targetUserId: req.user._id,
        targetType: BLOOD_TARGET_TYPES.DONOR,
        status: { $in: [BLOOD_TARGET_STATUS.ACCEPTED, BLOOD_TARGET_STATUS.DISPATCHED] },
      })
      if (active) return sendError(res, STATUS.CONFLICT, "Finish or cancel your current request first.")
    }
    if (target.expiresAt && target.expiresAt < new Date()) {
      await expireOverdue({ _id: target._id })
      return sendError(res, STATUS.BAD_REQUEST, "This request has expired.")
    }

    // 1. stock check
    let bankAvailable = null // CHANGED: kept for the stock alert after accept
    let bankLimit = 0 // CHANGED
    if (this.targetType === BLOOD_TARGET_TYPES.BLOOD_BANK) {
      const inventory = await getOrCreateInventory(req.user)
      const reservedMap = await getReservedMap(req.user._id)
      const row = getGroupRow(inventory, target.group)
      const available = (row ? row.totalUnits : 0) - reservedMap[target.group]
      if (available < target.units) {
        return sendError(res, STATUS.BAD_REQUEST, `Only ${available} unit(s) of ${target.group} available.`)
      }
      bankAvailable = available // CHANGED
      bankLimit = inventory.lowStockLimit // CHANGED
    }

    let hospitalTaken = null // CHANGED: kept for the hospital stock alert after accept
    if (this.targetType === BLOOD_TARGET_TYPES.HOSPITAL) {
      const taken = await takeHospitalUnits(target.targetId, target.group, target.units)
      if (!taken) {
        return sendError(res, STATUS.BAD_REQUEST, `Not enough ${target.group} units in your blood stock.`)
      }
      hospitalTaken = taken // CHANGED: stock row after the units were taken
    }

    // 2. claim the request (only works if nobody accepted yet -> first one wins)
    const request = await PatientBloodRequest.findOneAndUpdate(
      { _id: target.requestId, acceptedTargetId: null, status: PATIENT_BLOOD_STATUS.WAITING },
      { acceptedTargetId: target._id, status: PATIENT_BLOOD_STATUS.ACCEPTED, acceptedAt: new Date() },
      { new: true },
    )
    if (!request) {
      if (this.targetType === BLOOD_TARGET_TYPES.HOSPITAL) {
        await giveHospitalUnitsBack(target.targetId, target.group, target.units)
      }
      return sendError(res, STATUS.CONFLICT, "This request was already accepted by another provider.")
    }

    // 3. my row -> accepted (patient may have cancelled at the same moment)
    const accepted = await PatientBloodTarget.findOneAndUpdate(
      { _id: target._id, status: BLOOD_TARGET_STATUS.PENDING },
      { status: BLOOD_TARGET_STATUS.ACCEPTED, acceptedAt: new Date() },
      { new: true },
    )
    if (!accepted) {
      // undo the claim
      await PatientBloodRequest.updateOne(
        { _id: request._id },
        { acceptedTargetId: null, status: PATIENT_BLOOD_STATUS.WAITING, acceptedAt: null },
      )
      if (this.targetType === BLOOD_TARGET_TYPES.HOSPITAL) {
        await giveHospitalUnitsBack(target.targetId, target.group, target.units)
      }
      await closeIfFinished(request)
      return sendError(res, STATUS.CONFLICT, "The patient just cancelled this request.")
    }

    // 4. everyone else -> auto-cancelled + full provider fee back
    const payment = await getPaidPayment(request)
    await autoCancelOthers(request, accepted._id, payment)

    await notifyPatient(
      request,
      `${accepted.targetName} accepted your ${request.group} request. Other providers were cancelled and refunded.`,
    )

    // CHANGED: blood bank only - reserved units may make the group low / out
    if (bankAvailable !== null) {
      await notifyIfStockDropped({
        user: req.user,
        group: target.group,
        before: bankAvailable,
        after: bankAvailable - target.units,
        limit: bankLimit,
      })
    }

    // CHANGED: hospital only - units were taken out, may be low / out now
    if (hospitalTaken) {
      await notifyIfStockDropped({
        user: req.user,
        group: target.group,
        before: hospitalTaken.units + target.units,
        after: hospitalTaken.units,
        limit: hospitalTaken.lowLimit,
        link: "blood",
      })
    }

    return this.sendRow(res, "Request accepted.", accepted._id)
  }

  // ================= REJECT (full provider fee back to patient) =================
  rejectRequest = async (req, res) => {
    const target = await this.findMyTarget(req)
    if (!target) {
      return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    }
    if (target.status !== BLOOD_TARGET_STATUS.PENDING) {
      return sendError(res, STATUS.BAD_REQUEST, "Only new requests can be rejected.")
    }

    const request = await PatientBloodRequest.findById(target.requestId)
    const payment = await getPaidPayment(request)
    const ended = await endTarget(target._id, BLOOD_TARGET_STATUS.REJECTED, req.body.reason, payment)
    if (!ended) {
      return sendError(res, STATUS.CONFLICT, "This request just changed. Please refresh.")
    }

    await notifyPatient(
      request,
      `${ended.targetName} rejected your ${request.group} request: ${req.body.reason}. ₹${ended.refundAmount} will be refunded.`,
    )
    await closeIfFinished(request)

    return this.sendRow(res, "Request rejected.", ended._id)
  }

  // ================= CANCEL AFTER ACCEPTING (donor + blood bank) =================
  // CHANGED: blood bank allowed too. Hospital is not, its units leave the stock on accept
  cancelAccepted = async (req, res) => {
    if (this.targetType === BLOOD_TARGET_TYPES.HOSPITAL) { // CHANGED: was "not donor"
      return sendError(res, STATUS.FORBIDDEN, "Hospitals can't cancel an accepted request.") // CHANGED
    }
    const target = await this.findMyTarget(req)
    if (!target) return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")

    // 1. my row: accepted -> rejected (only if still accepted, so no double refund)
    const cancelled = await PatientBloodTarget.findOneAndUpdate(
      { _id: target._id, status: BLOOD_TARGET_STATUS.ACCEPTED },
      { status: BLOOD_TARGET_STATUS.REJECTED, rejectReason: req.body.reason, endedAt: new Date() },
      { new: true },
    )
    if (!cancelled) return sendError(res, STATUS.BAD_REQUEST, "Only an accepted request can be cancelled.")

    // 2. the request has no provider now
    const request = await PatientBloodRequest.findOneAndUpdate(
      { _id: cancelled.requestId, acceptedTargetId: cancelled._id },
      { acceptedTargetId: null, status: PATIENT_BLOOD_STATUS.WAITING, acceptedAt: null },
      { new: true },
    )

    if (request) {
      // 3. provider fee back
      const payment = await getPaidPayment(request)
      if (payment) await refundTarget(cancelled, payment)

      // 4. tell the patient
      // CHANGED: a bank delivers, a donor donates -> different words
      const problem =
        this.targetType === BLOOD_TARGET_TYPES.DONOR
          ? `can't donate for your ${request.group} request any more`
          : `can't deliver your ${request.group} request any more`
      const message = `${cancelled.targetName} ${problem}. ₹${cancelled.refundAmount} will be refunded. Please send a new request. Reason: ${req.body.reason}`
      await notifyPatient(request, message.slice(0, 300))

      // 5. no provider left -> request closed + unit charge back
      await closeIfFinished(request)
    }

    return this.sendRow(res, "Request cancelled. The patient will be refunded.", cancelled._id)
  }

  markDonated = async (req, res) => {
    if (this.targetType !== BLOOD_TARGET_TYPES.DONOR) {
      return sendError(res, STATUS.FORBIDDEN, "Only donors can mark a request donated.")
    }
    const target = await this.findMyTarget(req)
    if (!target) return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    if (![BLOOD_TARGET_STATUS.ACCEPTED, BLOOD_TARGET_STATUS.DISPATCHED].includes(target.status)) {
      return sendError(res, STATUS.BAD_REQUEST, "Only an accepted donor request can be marked donated.")
    }
    const donor = await Donor.findOne({ userId: req.user._id })
    if (!donor) return sendError(res, STATUS.NOT_FOUND, "Donor profile not found.")

    const donatedAt = new Date()
    const donatedDate = new Date(donatedAt.getTime() + 330 * 60 * 1000).toISOString().slice(0, 10)

    // CHANGED: 90-day rule - the donor may have donated at a camp after accepting this request
    const nearbyDate = await getNearbyDonationDate(req.user._id, donor, donatedDate)
    if (nearbyDate) {
      return sendError(res, STATUS.BAD_REQUEST, `You already donated on ${nearbyDate}. There must be 90 days between donations.`)
    }

    const updated = await PatientBloodTarget.findOneAndUpdate(
      { _id: target._id, targetUserId: req.user._id, status: { $in: [BLOOD_TARGET_STATUS.ACCEPTED, BLOOD_TARGET_STATUS.DISPATCHED] } },
      { status: BLOOD_TARGET_STATUS.DONATED, donatedAt },
      { new: true },
    )
    if (!updated) return sendError(res, STATUS.CONFLICT, "This request just changed. Please refresh.")

    donor.lastDonationDate = donatedDate
    await donor.save()
    const request = await PatientBloodRequest.findByIdAndUpdate(
      updated.requestId,
      { status: PATIENT_BLOOD_STATUS.DONATED },
      { new: true },
    )
    await notifyPatient(request, `${updated.targetName} marked the ${request.group} request as donated.`)
    return this.sendRow(res, "Donation recorded. Your 90-day donation interval has started.", updated._id)
  }

  // ================= DISPATCH =================
  dispatchRequest = async (req, res) => {
    const target = await this.findMyTarget(req)
    if (!target) {
      return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    }

    const updated = await PatientBloodTarget.findOneAndUpdate(
      { _id: target._id, status: BLOOD_TARGET_STATUS.ACCEPTED },
      { status: BLOOD_TARGET_STATUS.DISPATCHED, dispatchedAt: new Date() },
      { new: true },
    )
    if (!updated) {
      return sendError(res, STATUS.BAD_REQUEST, "Only accepted requests can be dispatched.")
    }

    const request = await PatientBloodRequest.findByIdAndUpdate(
      target.requestId,
      { status: PATIENT_BLOOD_STATUS.DISPATCHED, dispatchedAt: new Date() },
      { new: true },
    )

    const message =
      this.targetType === BLOOD_TARGET_TYPES.DONOR
        ? `${updated.targetName} is on the way to donate ${request.group} for ${request.patient}.`
        : `${request.units} unit(s) of ${request.group} for ${request.patient} are on the way from ${updated.targetName}.`
    await notifyPatient(request, message)

    return this.sendRow(res, "Marked as dispatched.", updated._id)
  }

  // ================= DELIVER =================
  deliverRequest = async (req, res) => {
    const target = await this.findMyTarget(req)
    if (!target) {
      return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    }
    if (target.status !== BLOOD_TARGET_STATUS.DISPATCHED) {
      return sendError(res, STATUS.BAD_REQUEST, "Only dispatched requests can be delivered.")
    }

    // blood bank: units leave the inventory now (they were only reserved)
    let inventory = null
    let row = null
    if (this.targetType === BLOOD_TARGET_TYPES.BLOOD_BANK) {
      inventory = await getOrCreateInventory(req.user)
      row = getGroupRow(inventory, target.group)
      if (!row || row.totalUnits < target.units) {
        return sendError(res, STATUS.BAD_REQUEST, `Not enough ${target.group} units in your inventory.`)
      }
    }

    const updated = await PatientBloodTarget.findOneAndUpdate(
      { _id: target._id, status: BLOOD_TARGET_STATUS.DISPATCHED },
      { status: BLOOD_TARGET_STATUS.DELIVERED, deliveredAt: new Date() },
      { new: true },
    )
    if (!updated) {
      return sendError(res, STATUS.CONFLICT, "This request just changed. Please refresh.")
    }

    if (row) {
      row.totalUnits = row.totalUnits - target.units
      await inventory.save()
    }

    const request = await PatientBloodRequest.findByIdAndUpdate(
      target.requestId,
      { status: PATIENT_BLOOD_STATUS.DELIVERED, deliveredAt: new Date() },
      { new: true },
    )

    await notifyPatient(
      request,
      `${request.units} unit(s) of ${request.group} for ${request.patient} delivered by ${updated.targetName}. Please tap "Received" to confirm.`,
    )

    return this.sendRow(res, "Marked as delivered.", updated._id)
  }
}

module.exports = PatientBloodTargetController // CHANGED: the class, each route file creates its own
