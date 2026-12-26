const BloodRequest = require("../../models/blood/BloodRequest")
const BloodBank = require("../../models/bloodBank/BloodBank")
const User = require("../../models/user/User")
const { createNotification } = require("../../services/common/notificationService")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, APPROVAL_STATUS, NOTIFICATION_TYPES, BLOOD_REQUEST_STATUS } = require("../../utils/constants.utils.js")

// CHANGED: today "yyyy-mm-dd" in India time (server runs in UTC)
const getTodayText = () => new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10)

// Date -> "yyyy-mm-dd" (same as React)
const toDateText = (date) => (date ? new Date(date).toISOString().slice(0, 10) : "")

// CHANGED: what React gets (same names as HospitalBloodRequest)
const toHospitalRequestData = (request) => ({
  id: request._id,
  patient: request.patient,
  group: request.group,
  component: request.component,
  units: request.units,
  urgency: request.urgency,
  bloodBankId: request.bloodBankId ? request.bloodBankId._id : "",
  bloodBank: request.bloodBankId ? request.bloodBankId.bankName : "Blood bank removed",
  requiredBy: toDateText(request.requiredBy),
  requestedOn: toDateText(request.createdAt),
  note: request.note,
  status: request.status,
  rejectReason: request.rejectReason,
})

// Bank can take requests only if approved, active and not blocked
const isBankOpen = (user) =>
  user && user.approvalStatus === APPROVAL_STATUS.APPROVED && user.isActive && !user.isBlocked

class HospitalBloodRequestController {
  // ================= BLOOD BANKS FOR THE DROPDOWN =================
  getBloodBanks = async (req, res) => {
    const users = await User.find({
      role: ROLES.BLOOD_BANK, // CHANGED: camps removed from the hospital dropdown
      approvalStatus: APPROVAL_STATUS.APPROVED,
      isActive: true,
      isBlocked: false,
    }).select("_id")

    const userIds = users.map((user) => user._id)
    const banks = await BloodBank.find({ userId: { $in: userIds } }).select("bankName city").sort({ bankName: 1 })

    return sendSuccess(res, STATUS.OK, "Blood banks fetched successfully.", {
      bloodBanks: banks.map((bank) => ({ id: bank._id, name: bank.bankName, city: bank.city })),
    })
  }

  // ================= MY REQUESTS =================
  getMyRequests = async (req, res) => {
    const requests = await BloodRequest.find({ hospitalId: req.hospital._id })
      .populate("bloodBankId", "bankName")
      .sort({ createdAt: -1 })

    return sendSuccess(res, STATUS.OK, "Blood requests fetched successfully.", {
      bloodRequests: requests.map(toHospitalRequestData),
    })
  }

  // ================= SEND REQUEST =================
  createRequest = async (req, res) => {
    const { bloodBankId, patient, group, component, units, urgency, requiredBy, note } = req.body

    if (requiredBy < getTodayText()) {
      return sendError(res, STATUS.BAD_REQUEST, "Date can't be in the past.")
    }

    const bank = await BloodBank.findById(bloodBankId)
    if (!bank) {
      return sendError(res, STATUS.NOT_FOUND, "Blood bank not found.")
    }

    const bankUser = await User.findById(bank.userId)
    // CHANGED: only blood banks take hospital requests (not camps)
    if (!bankUser || bankUser.role !== ROLES.BLOOD_BANK) {
      return sendError(res, STATUS.BAD_REQUEST, "Only blood banks can receive blood requests.")
    }
    if (!isBankOpen(bankUser)) {
      return sendError(res, STATUS.BAD_REQUEST, "This blood bank is not taking requests right now.")
    }

    const request = await BloodRequest.create({
      hospitalId: req.hospital._id,
      bloodBankId: bank._id,
      bankUserId: bank.userId,
      patient,
      group,
      component,
      units,
      urgency,
      requiredBy,
      note,
    })

    // tell the blood bank (link = Blood requests section)
    await createNotification({
      userId: bank.userId,
      role: bankUser.role,
      type: NOTIFICATION_TYPES.BLOOD,
      message: `${req.hospital.hospitalName} requested ${units} unit(s) of ${group}${urgency === "emergency" ? " (emergency)" : ""}.`,
      link: "requests",
    })

    await request.populate("bloodBankId", "bankName")

    return sendSuccess(res, STATUS.CREATED, `Request for ${units} unit(s) of ${group} sent to ${bank.bankName}.`, {
      bloodRequest: toHospitalRequestData(request),
    })
  }

  // ================= CANCEL =================
  // Only before delivery; an accepted request frees its reserved units
  cancelRequest = async (req, res) => {
    const request = await BloodRequest.findOne({ _id: req.params.id, hospitalId: req.hospital._id }).populate(
      "bloodBankId",
      "bankName userId",
    )
    if (!request) {
      return sendError(res, STATUS.NOT_FOUND, "Blood request not found.")
    }

    if (request.status !== BLOOD_REQUEST_STATUS.REQUESTED && request.status !== BLOOD_REQUEST_STATUS.ACCEPTED) {
      return sendError(res, STATUS.BAD_REQUEST, `A ${request.status} request can't be cancelled.`)
    }

    request.status = BLOOD_REQUEST_STATUS.CANCELLED
    request.cancelledAt = new Date()
    await request.save()

    if (request.bloodBankId) {
      const bankUser = await User.findById(request.bloodBankId.userId).select("role")
      if (bankUser) {
        await createNotification({
          userId: request.bloodBankId.userId,
          role: bankUser.role,
          type: NOTIFICATION_TYPES.BLOOD,
          message: `${req.hospital.hospitalName} cancelled the ${request.group} request for ${request.patient}.`,
          link: "requests",
        })
      }
    }

    return sendSuccess(res, STATUS.OK, `Request for ${request.patient} cancelled.`, {
      bloodRequest: toHospitalRequestData(request),
    })
  }
}

module.exports = new HospitalBloodRequestController()
