const mongoose = require("mongoose")
const BloodCamp = require("../../models/bloodBank/BloodCamp")
const BloodBank = require("../../models/bloodBank/BloodBank")
const CampRegistration = require("../../models/bloodBank/CampRegistration")
const User = require("../../models/user/User")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { getTodayDate } = require("../../utils/bloodCamp.utils.js")
const { getIneligibleReason } = require("../../utils/donorEligibility.utils.js")
const {
  changeRegistrations,
  populateRegistration,
  toRegistrationRows,
  isApprovedOrganiser,
  notifyCampOrganiser,
} = require("../../services/blood/bloodCampService")
const {
  STATUS,
  ROLES,
  APPROVAL_STATUS,
  CAMP_STATUS,
  CAMP_DONOR_TYPES,
  CAMP_REG_SOURCES,
  CAMP_REG_STATUS,
} = require("../../utils/constants.utils.js")

// CHANGED: donor sees camps, registers, accepts / declines invites
class DonorBloodCampController {
  // a camp donors can still join: scheduled + today or later
  isOpenCamp = (camp) => camp && camp.status === CAMP_STATUS.SCHEDULED && camp.date >= getTodayDate()

  sendRow = async (res, statusCode, message, registrationId) => {
    const reg = await populateRegistration(CampRegistration.findById(registrationId))
    const rows = await toRegistrationRows([reg])
    return sendSuccess(res, statusCode, message, { registration: rows[0] })
  }

  // ================= UPCOMING CAMPS (verified organisers only) =================
  getUpcomingCamps = async (req, res) => {
    try {
      const campUsers = await User.find({
        role: ROLES.CAMP,
        approvalStatus: APPROVAL_STATUS.APPROVED,
        isActive: true,
        isDeleted: false,
      }).select("_id")
      const organisers = await BloodBank.find({ userId: { $in: campUsers.map((user) => user._id) } }).select("_id")

      const list = await BloodCamp.find({
        campId: { $in: organisers.map((item) => item._id) },
        status: CAMP_STATUS.SCHEDULED,
        date: { $gte: getTodayDate() },
      })
        .populate("campId", "bankName")
        .sort({ date: 1, startTime: 1 })

      const mine = await CampRegistration.find({ donorUserId: req.user._id, bloodCampId: { $in: list.map((camp) => camp._id) } })

      const camps = list.map((camp) => {
        const reg = mine.find((item) => String(item.bloodCampId) === String(camp._id))
        return {
          id: String(camp._id),
          title: camp.title,
          date: camp.date,
          startTime: camp.startTime,
          endTime: camp.endTime,
          venue: camp.venue,
          city: camp.city,
          address: camp.address,
          organiser: camp.campId ? camp.campId.bankName : "",
          myStatus: reg ? reg.status : "", // "" = not joined
          registrationId: reg ? String(reg._id) : "",
          ineligibleReason: getIneligibleReason(req.donor, camp.date), // "" = can register
        }
      })

      return sendSuccess(res, STATUS.OK, "Camps fetched successfully.", { camps })
    } catch (error) {
      console.log("Error in getUpcomingCamps - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load camps.")
    }
  }

  // ================= SELF REGISTER =================
  register = async (req, res) => {
    try {
      const { bloodCampId } = req.params
      if (!mongoose.Types.ObjectId.isValid(bloodCampId)) return sendError(res, STATUS.NOT_FOUND, "Camp not found.")

      const camp = await BloodCamp.findById(bloodCampId)
      if (!this.isOpenCamp(camp) || !(await isApprovedOrganiser(camp.campId))) {
        return sendError(res, STATUS.BAD_REQUEST, "This camp is not open for registration.")
      }

      const reason = getIneligibleReason(req.donor, camp.date)
      if (reason) return sendError(res, STATUS.BAD_REQUEST, reason)

      const exists = await CampRegistration.findOne({ bloodCampId: camp._id, donorUserId: req.user._id })
      if (exists) {
        const message = exists.status === CAMP_REG_STATUS.INVITED
          ? "You are already invited. Accept the invite instead."
          : "You have already joined this camp."
        return sendError(res, STATUS.CONFLICT, message)
      }

      const reg = await CampRegistration.create({
        bloodCampId: camp._id,
        campId: camp.campId,
        donorType: CAMP_DONOR_TYPES.SEVA,
        donorUserId: req.user._id,
        source: CAMP_REG_SOURCES.SELF,
        status: CAMP_REG_STATUS.REGISTERED,
        respondedAt: new Date(),
      })
      await changeRegistrations(camp._id, 1)
      await notifyCampOrganiser(camp, `${req.donor.fullName} (${req.donor.bloodGroup}) registered for "${camp.title}".`)

      return this.sendRow(res, STATUS.CREATED, "You are registered for this camp.", reg._id)
    } catch (error) {
      console.log("Error in register - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not register for the camp.")
    }
  }

  // ================= MY SIGNUPS + INVITES (+ camp donations) =================
  getMyRegistrations = async (req, res) => {
    try {
      const list = await populateRegistration(CampRegistration.find({ donorUserId: req.user._id }).sort({ createdAt: -1 }))
      const registrations = await toRegistrationRows(list)
      return sendSuccess(res, STATUS.OK, "Registrations fetched successfully.", { registrations })
    } catch (error) {
      console.log("Error in getMyRegistrations - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load your camps.")
    }
  }

  // ================= ACCEPT / DECLINE INVITE =================
  respond = async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) return sendError(res, STATUS.NOT_FOUND, "Invite not found.")

      const reg = await CampRegistration.findOne({ _id: req.params.id, donorUserId: req.user._id })
      if (!reg) return sendError(res, STATUS.NOT_FOUND, "Invite not found.")
      if (reg.status !== CAMP_REG_STATUS.INVITED) return sendError(res, STATUS.BAD_REQUEST, "This invite is already answered.")

      const camp = await BloodCamp.findById(reg.bloodCampId)
      if (!this.isOpenCamp(camp)) return sendError(res, STATUS.BAD_REQUEST, "This camp is no longer open.")

      reg.respondedAt = new Date()

      if (req.body.accept) {
        if (req.donor.available !== true) return sendError(res, STATUS.BAD_REQUEST, "Your donor profile is currently unavailable.")
        const reason = getIneligibleReason(req.donor, camp.date) // checked again on accept
        if (reason) return sendError(res, STATUS.BAD_REQUEST, reason)

        reg.status = CAMP_REG_STATUS.REGISTERED
        await reg.save()
        await changeRegistrations(camp._id, 1)
        await notifyCampOrganiser(camp, `${req.donor.fullName} accepted your invite to "${camp.title}".`)
        return this.sendRow(res, STATUS.OK, "Invite accepted.", reg._id)
      }

      reg.status = CAMP_REG_STATUS.DECLINED
      await reg.save()
      await notifyCampOrganiser(camp, `${req.donor.fullName} declined your invite to "${camp.title}".`) // CHANGED
      return this.sendRow(res, STATUS.OK, "Invite declined.", reg._id)
    } catch (error) {
      console.log("Error in respond - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not answer the invite.")
    }
  }

  // ================= LEAVE A JOINED CAMP =================
  // CHANGED: new - row is deleted, so the donor can join this camp again later
  leave = async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) return sendError(res, STATUS.NOT_FOUND, "Registration not found.")

      const reg = await CampRegistration.findOne({ _id: req.params.id, donorUserId: req.user._id })
      if (!reg) return sendError(res, STATUS.NOT_FOUND, "Registration not found.")

      const camp = await BloodCamp.findById(reg.bloodCampId)
      if (!this.isOpenCamp(camp)) return sendError(res, STATUS.BAD_REQUEST, "This camp is already over or cancelled.")

      // only while "registered" (not after the organiser marked attended / donated / deferred)
      const removed = await CampRegistration.findOneAndDelete({ _id: reg._id, status: CAMP_REG_STATUS.REGISTERED })
      if (!removed) return sendError(res, STATUS.BAD_REQUEST, "You can leave only a camp you are registered for.")

      await changeRegistrations(camp._id, -1)
      await notifyCampOrganiser(camp, `${req.donor.fullName} left "${camp.title}".`)
      return sendSuccess(res, STATUS.OK, "You left this camp.", { id: req.params.id })
    } catch (error) {
      console.log("Error in leave - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not leave the camp.")
    }
  }
}

module.exports = new DonorBloodCampController()
