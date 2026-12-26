const mongoose = require("mongoose")
const BloodCamp = require("../../models/bloodBank/BloodCamp")
const CampRegistration = require("../../models/bloodBank/CampRegistration")
const Donor = require("../../models/donor/Donor")
const User = require("../../models/user/User")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { createNotification } = require("../../services/common/notificationService")
const { getTodayDate, getCampView } = require("../../utils/bloodCamp.utils.js")
const { getIneligibleReason, getUsableDonorUserIds, isUsableDonorUser } = require("../../utils/donorEligibility.utils.js")
const { changeRegistrations, populateRegistration, toRegistrationRows } = require("../../services/blood/bloodCampService")
const { isCampLocked, refreshCampCollection } = require("../../services/blood/campCollectionService") // CHANGED
const { getNearbyDonationDate } = require("../../services/blood/donorDonationRecordService") // CHANGED
const {
  STATUS,
  ROLES,
  BLOOD_GROUPS,
  CAMP_STATUS,
  CAMP_VIEWS,
  CAMP_DONOR_TYPES,
  CAMP_REG_SOURCES,
  CAMP_REG_STATUS,
  NOTIFICATION_TYPES,
  DONOR_RULES, // CHANGED
} = require("../../utils/constants.utils.js")

const LOCKED_MESSAGE = "Units of this camp are already handed over, so its donors can't be changed." // CHANGED

// CHANGED: camp organiser Donors section (real data, replaces donorsList)
class CampRegistrationController {
  // only this organiser's camp
  findMyCamp = async (bloodCampId, req) => {
    if (!mongoose.Types.ObjectId.isValid(bloodCampId)) return null
    return BloodCamp.findOne({ _id: bloodCampId, campId: req.bloodBank._id })
  }

  // only this organiser's registration
  findMyRegistration = async (req) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return null
    return CampRegistration.findOne({ _id: req.params.id, campId: req.bloodBank._id })
  }

  // new donors only for a camp that is not cancelled and not over
  getClosedReason = (camp) => {
    if (camp.status === CAMP_STATUS.CANCELLED) return "This camp is cancelled."
    if (getCampView(camp.date, getTodayDate()) === CAMP_VIEWS.PAST) return "This camp is over."
    return ""
  }

  sendRow = async (res, statusCode, message, registrationId) => {
    const reg = await populateRegistration(CampRegistration.findById(registrationId))
    const rows = await toRegistrationRows([reg])
    return sendSuccess(res, statusCode, message, { donor: rows[0] })
  }

  // ================= GET DONORS (one camp or "all") =================
  getDonors = async (req, res) => {
    try {
      const bloodCampId = req.query.bloodCampId || "all"
      const filter = { campId: req.bloodBank._id }

      if (bloodCampId !== "all") {
        if (!mongoose.Types.ObjectId.isValid(bloodCampId)) return sendError(res, STATUS.BAD_REQUEST, "Choose a valid camp.")
        filter.bloodCampId = bloodCampId
      }

      const list = await populateRegistration(CampRegistration.find(filter).sort({ createdAt: -1 }))
      const donors = await toRegistrationRows(list)

      return sendSuccess(res, STATUS.OK, "Donors fetched successfully.", { donors })
    } catch (error) {
      console.log("Error in getDonors - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load donors.")
    }
  }

  // ================= ELIGIBLE SEVA DONORS TO INVITE =================
  getEligibleDonors = async (req, res) => {
    try {
      const camp = await this.findMyCamp(req.query.bloodCampId, req)
      if (!camp) return sendError(res, STATUS.NOT_FOUND, "Camp not found.")

      const closed = this.getClosedReason(camp)
      if (closed) return sendError(res, STATUS.BAD_REQUEST, closed)

      // donors already in this camp (any status) are left out
      const already = await CampRegistration.find({ bloodCampId: camp._id, donorType: CAMP_DONOR_TYPES.SEVA }).select("donorUserId")
      const alreadyIds = already.map((reg) => String(reg.donorUserId))

      const filter = { userId: { $in: await getUsableDonorUserIds() } }
      if (BLOOD_GROUPS.includes(req.query.bloodGroup)) filter.bloodGroup = req.query.bloodGroup

      const list = await Donor.find(filter).sort({ fullName: 1 })
      const donors = list
        .filter((donor) => !alreadyIds.includes(String(donor.userId)))
        .filter((donor) => donor.available === true)
        .filter((donor) => getIneligibleReason(donor, camp.date) === "")
        .map((donor) => ({
          userId: String(donor.userId),
          name: donor.fullName,
          bloodGroup: donor.bloodGroup,
          city: donor.city,
          lastDonationDate: donor.lastDonationDate,
          totalDonations: donor.totalDonations,
        }))

      return sendSuccess(res, STATUS.OK, "Eligible donors fetched successfully.", { donors })
    } catch (error) {
      console.log("Error in getEligibleDonors - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load eligible donors.")
    }
  }

  // ================= ADD OUTSIDER (walk-in, no Seva account) =================
  addOutsider = async (req, res) => {
    try {
      const { bloodCampId, ...details } = req.body
      const camp = await this.findMyCamp(bloodCampId, req)
      if (!camp) return sendError(res, STATUS.NOT_FOUND, "Camp not found.")
      if (camp.status === CAMP_STATUS.CANCELLED) return sendError(res, STATUS.BAD_REQUEST, "This camp is cancelled.")
      if (await isCampLocked(camp._id)) return sendError(res, STATUS.BAD_REQUEST, LOCKED_MESSAGE) // CHANGED

      // on Seva already -> must be invited, so their records stay linked
      const sevaUser = await User.findOne({ phone: details.phone, role: ROLES.DONOR, isDeleted: false })
      if (sevaUser) return sendError(res, STATUS.CONFLICT, "This phone belongs to a Seva donor. Invite them instead.")

      const exists = await CampRegistration.findOne({ bloodCampId: camp._id, "outsider.phone": details.phone })
      if (exists) return sendError(res, STATUS.CONFLICT, "This phone is already added to this camp.")

      const reg = await CampRegistration.create({
        bloodCampId: camp._id,
        campId: req.bloodBank._id,
        donorType: CAMP_DONOR_TYPES.OUTSIDER,
        outsider: details,
        source: CAMP_REG_SOURCES.ORGANISER,
        status: CAMP_REG_STATUS.REGISTERED,
      })
      await changeRegistrations(camp._id, 1)

      return this.sendRow(res, STATUS.CREATED, "Donor added.", reg._id)
    } catch (error) {
      console.log("Error in addOutsider - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not add the donor.")
    }
  }

  // ================= INVITE VERIFIED + ELIGIBLE DONORS =================
  inviteDonors = async (req, res) => {
    try {
      const { bloodCampId, donorIds } = req.body
      const camp = await this.findMyCamp(bloodCampId, req)
      if (!camp) return sendError(res, STATUS.NOT_FOUND, "Camp not found.")

      const closed = this.getClosedReason(camp)
      if (closed) return sendError(res, STATUS.BAD_REQUEST, closed)

      let invited = 0
      for (const userId of donorIds) {
        // checked again here - the list in React may be old
        const usable = await isUsableDonorUser(userId)
        const donor = await Donor.findOne({ userId })
        const exists = await CampRegistration.findOne({ bloodCampId: camp._id, donorUserId: userId })
        if (!usable || !donor || donor.available !== true || exists || getIneligibleReason(donor, camp.date)) continue

        await CampRegistration.create({
          bloodCampId: camp._id,
          campId: req.bloodBank._id,
          donorType: CAMP_DONOR_TYPES.SEVA,
          donorUserId: userId,
          source: CAMP_REG_SOURCES.INVITE,
          status: CAMP_REG_STATUS.INVITED,
          invitedAt: new Date(),
        })
        await createNotification({
          userId,
          role: ROLES.DONOR,
          type: NOTIFICATION_TYPES.BLOOD,
          message: `${req.bloodBank.bankName} invited you to "${camp.title}" on ${camp.date}.`,
          link: "camp-invites", // CHANGED: was "camps" (donor route is camp-invites)
        })
        invited += 1
      }

      if (invited === 0) {
        return sendError(res, STATUS.BAD_REQUEST, "No donor could be invited (already added or not eligible).")
      }
      const skipped = donorIds.length - invited
      const message = skipped > 0 ? `${invited} invited, ${skipped} skipped.` : `${invited} donor(s) invited.`
      return sendSuccess(res, STATUS.OK, message, { invited, skipped })
    } catch (error) {
      console.log("Error in inviteDonors - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not send invites.")
    }
  }

  // seva donor gave blood -> 90-day rule starts again + thank-you notification
  recordSevaDonation = async (reg, camp) => {
    const donor = await Donor.findOne({ userId: reg.donorUserId })
    if (!donor) return

    if (!donor.lastDonationDate || camp.date > donor.lastDonationDate) donor.lastDonationDate = camp.date
    donor.totalDonations += 1
    await donor.save()

    await createNotification({
      userId: reg.donorUserId,
      role: ROLES.DONOR,
      type: NOTIFICATION_TYPES.BLOOD,
      message: `Thank you! Your donation at "${camp.title}" on ${camp.date} is recorded.`,
      link: "records", // CHANGED: was "donation-history" (donor route is records)
    })
  }

  // ================= MARK ATTENDED / DONATED / DEFERRED =================
  updateStatus = async (req, res) => {
    try {
      const reg = await this.findMyRegistration(req)
      if (!reg) return sendError(res, STATUS.NOT_FOUND, "Donor not found.")

      const camp = await BloodCamp.findById(reg.bloodCampId)
      if (!camp || camp.status === CAMP_STATUS.CANCELLED) return sendError(res, STATUS.BAD_REQUEST, "This camp is cancelled.")
      if (getCampView(camp.date, getTodayDate()) === CAMP_VIEWS.UPCOMING) {
        return sendError(res, STATUS.BAD_REQUEST, "Status can be marked on or after the camp day.")
      }

      if (await isCampLocked(camp._id)) return sendError(res, STATUS.BAD_REQUEST, LOCKED_MESSAGE) // CHANGED

      const { status, unitsDonated, deferReason } = req.body
      const allowedFrom = status === CAMP_REG_STATUS.ATTENDED
        ? [CAMP_REG_STATUS.REGISTERED]
        : [CAMP_REG_STATUS.REGISTERED, CAMP_REG_STATUS.ATTENDED]
      if (!allowedFrom.includes(reg.status)) {
        return sendError(res, STATUS.BAD_REQUEST, `A ${reg.status} donor can't be marked ${status}.`)
      }

      const isSevaDonation = status === CAMP_REG_STATUS.DONATED && reg.donorType === CAMP_DONOR_TYPES.SEVA

      // CHANGED: 90-day rule is checked again here, before anything is saved
      if (isSevaDonation) {
        const donor = await Donor.findOne({ userId: reg.donorUserId })
        if (!donor) return sendError(res, STATUS.BAD_REQUEST, "Donor details not found.")

        const nearbyDate = await getNearbyDonationDate(reg.donorUserId, donor, camp.date)
        if (nearbyDate) {
          return sendError(
            res,
            STATUS.BAD_REQUEST,
            `This donor also donated on ${nearbyDate}. There must be ${DONOR_RULES.GAP_DAYS} days between donations. Mark as deferred.`,
          )
        }
      }

      // CHANGED: collect the changes first, then save them in one query
      const now = new Date()
      const changes = { status }
      if (status === CAMP_REG_STATUS.ATTENDED) changes.attendedAt = now
      if (status === CAMP_REG_STATUS.DEFERRED) changes.deferReason = deferReason
      if (status === CAMP_REG_STATUS.DONATED) {
        changes.unitsDonated = unitsDonated
        changes.donatedAt = now
        changes.attendedAt = reg.attendedAt || now
      }

      // CHANGED: status is in the filter, so a double click can't count the donation twice
      const updated = await CampRegistration.findOneAndUpdate(
        { _id: reg._id, status: { $in: allowedFrom } },
        changes,
        { new: true },
      )
      if (!updated) return sendError(res, STATUS.CONFLICT, "This donor was just updated. Please refresh.")

      // CHANGED: camp.unitsCollected removed - units are counted from donated donors
      if (isSevaDonation) await this.recordSevaDonation(updated, camp)
      if (status === CAMP_REG_STATUS.DONATED) await refreshCampCollection(camp)

      return this.sendRow(res, STATUS.OK, `Marked as ${status}.`, reg._id)
    } catch (error) {
      console.log("Error in updateStatus - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not update the status.")
    }
  }

  // ================= CORRECT UNITS OF A DONATED DONOR =================
  // CHANGED: new - replaces "Record units" on the camp card
  updateDonorUnits = async (req, res) => {
    try {
      const reg = await this.findMyRegistration(req)
      if (!reg) return sendError(res, STATUS.NOT_FOUND, "Donor not found.")
      if (reg.status !== CAMP_REG_STATUS.DONATED) {
        return sendError(res, STATUS.BAD_REQUEST, "Units can be changed only for a donated donor.")
      }
      if (await isCampLocked(reg.bloodCampId)) return sendError(res, STATUS.BAD_REQUEST, LOCKED_MESSAGE)

      const camp = await BloodCamp.findById(reg.bloodCampId)
      if (!camp) return sendError(res, STATUS.NOT_FOUND, "Camp not found.")

      reg.unitsDonated = req.body.unitsDonated
      await reg.save()
      await refreshCampCollection(camp)

      return this.sendRow(res, STATUS.OK, "Units updated.", reg._id)
    } catch (error) {
      console.log("Error in updateDonorUnits - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not update the units.")
    }
  }

  // ================= REMOVE (wrong entry, before the camp day work) =================
  removeDonor = async (req, res) => {
    try {
      const reg = await this.findMyRegistration(req)
      if (!reg) return sendError(res, STATUS.NOT_FOUND, "Donor not found.")

      if (![CAMP_REG_STATUS.INVITED, CAMP_REG_STATUS.REGISTERED].includes(reg.status)) {
        return sendError(res, STATUS.BAD_REQUEST, "Only invited or registered donors can be removed.")
      }

      if (reg.status === CAMP_REG_STATUS.REGISTERED) await changeRegistrations(reg.bloodCampId, -1)
      await reg.deleteOne()

      return sendSuccess(res, STATUS.OK, "Donor removed.", { id: req.params.id })
    } catch (error) {
      console.log("Error in removeDonor - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not remove the donor.")
    }
  }
}

module.exports = new CampRegistrationController()
