const mongoose = require("mongoose")
const BloodCamp = require("../../models/bloodBank/BloodCamp")
const BloodBank = require("../../models/bloodBank/BloodBank")
const CampRegistration = require("../../models/bloodBank/CampRegistration")
const CampCollection = require("../../models/bloodBank/CampCollection")
const Feedback = require("../../models/patient/Feedback")
const User = require("../../models/user/User")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { getTodayDate } = require("../../utils/bloodCamp.utils.js")
const {
  STATUS,
  ROLES,
  APPROVAL_STATUS,
  CAMP_STATUS,
  CAMP_REG_STATUS,
  COLLECTION_STATUS,
  REVIEW_TARGETS,
  REVIEWER_ROLES,
} = require("../../utils/constants.utils.js")

const CAMP_LIMIT = 20
const DETAILS_LIMIT = 10

// CHANGED: new file - camps on the public Blood page (no login)
// never send a phone, email or donor's full name from here
class PublicCampController {
  // approved + active camp organisers only
  getOrganiserIds = async () => {
    const users = await User.find({
      role: ROLES.CAMP,
      approvalStatus: APPROVAL_STATUS.APPROVED,
      isActive: true,
      isBlocked: false,
      isDeleted: false,
    }).select("_id")
    const organisers = await BloodBank.find({ userId: { $in: users.map((user) => user._id) } }).select("_id")
    return organisers.map((item) => String(item._id))
  }

  // { campEventId: units } from donors marked "donated"
  getUnits = async (filter) => {
    const list = await CampRegistration.find({ ...filter, status: CAMP_REG_STATUS.DONATED }).select("bloodCampId unitsDonated")
    const units = {}
    for (const reg of list) {
      const key = String(reg.bloodCampId)
      units[key] = (units[key] || 0) + (reg.unitsDonated || 1)
    }
    return units
  }

  // same shape as PublicCamp in React (campId is populated)
  toCampData = (camp, units, today) => ({
    id: String(camp._id),
    title: camp.title,
    date: camp.date,
    startTime: camp.startTime,
    endTime: camp.endTime,
    venue: camp.venue,
    city: camp.city,
    note: camp.note,
    isUpcoming: camp.date >= today,
    unitsCollected: units,
    organiserName: camp.campId ? camp.campId.bankName : "",
    organiserPhoto: camp.campId && camp.campId.profilePhoto ? camp.campId.profilePhoto.url : "",
  })

  // ================= LIST (?view=upcoming | past) =================
  getCamps = async (req, res) => {
    try {
      const isPast = req.query.view === "past"
      const today = getTodayDate()

      const camps = await BloodCamp.find({
        campId: { $in: await this.getOrganiserIds() },
        status: CAMP_STATUS.SCHEDULED, // cancelled camps are hidden
        date: isPast ? { $lt: today } : { $gte: today },
      })
        .populate("campId", "bankName profilePhoto")
        .sort({ date: isPast ? -1 : 1, startTime: 1 })
        .limit(CAMP_LIMIT)

      const units = await this.getUnits({ bloodCampId: { $in: camps.map((camp) => camp._id) } })

      return sendSuccess(res, STATUS.OK, "Camps fetched successfully.", {
        camps: camps.map((camp) => this.toCampData(camp, units[String(camp._id)] || 0, today)),
      })
    } catch (error) {
      console.log("Error in public getCamps - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load camps.")
    }
  }

  // ================= ONE CAMP + ITS ORGANISER =================
  getCampDetails = async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) return sendError(res, STATUS.NOT_FOUND, "Camp not found.")

      const camp = await BloodCamp.findOne({ _id: req.params.id, status: CAMP_STATUS.SCHEDULED }).populate(
        "campId",
        "bankName profilePhoto about city establishedYear",
      )
      const organiserIds = await this.getOrganiserIds()
      if (!camp || !camp.campId || !organiserIds.includes(String(camp.campId._id))) {
        return sendError(res, STATUS.NOT_FOUND, "Camp not found.")
      }

      const organiser = camp.campId
      const today = getTodayDate()

      const pastCamps = await BloodCamp.find({
        campId: organiser._id,
        status: CAMP_STATUS.SCHEDULED,
        date: { $lt: today },
      }).sort({ date: -1 })
      const units = await this.getUnits({ campId: organiser._id })

      // banks that accepted this organiser's blood
      const collections = await CampCollection.find({
        campId: organiser._id,
        status: COLLECTION_STATUS.ACCEPTED,
      }).populate("bankId", "bankName")
      const partnerBanks = []
      for (const item of collections) {
        if (item.bankId && !partnerBanks.includes(item.bankId.bankName)) partnerBanks.push(item.bankId.bankName)
      }

      const feedbacks = await Feedback.find({
        bloodBankId: organiser._id,
        targetType: REVIEW_TARGETS.CAMP,
        status: APPROVAL_STATUS.APPROVED,
      })
        .populate("patientId", "name")
        .populate("reviewerBankId", "bankName")
        .sort({ createdAt: -1 })

      let ratingTotal = 0
      for (const item of feedbacks) ratingTotal += item.rating

      const reviews = feedbacks.slice(0, DETAILS_LIMIT).map((item) => {
        let name = "Donor"
        if (item.reviewerRole === REVIEWER_ROLES.BLOOD_BANK) {
          name = item.reviewerBankId ? item.reviewerBankId.bankName : "Blood bank"
        } else if (item.patientId) {
          name = item.patientId.name.split(" ")[0] // first name only
        }
        return { id: String(item._id), name, rating: item.rating, comment: item.comment }
      })

      let totalUnits = 0
      for (const count of Object.values(units)) totalUnits += count

      return sendSuccess(res, STATUS.OK, "Camp fetched successfully.", {
        camp: this.toCampData(camp, units[String(camp._id)] || 0, today),
        organiser: {
          name: organiser.bankName,
          photoUrl: organiser.profilePhoto ? organiser.profilePhoto.url : "",
          about: organiser.about,
          city: organiser.city,
          since: organiser.establishedYear,
          campsHeld: pastCamps.length,
          totalUnits,
          partnerBanks,
          averageRating: feedbacks.length > 0 ? Math.round((ratingTotal / feedbacks.length) * 10) / 10 : 0,
          totalReviews: feedbacks.length,
          pastEvents: pastCamps.slice(0, DETAILS_LIMIT).map((item) => ({
            id: String(item._id),
            title: item.title,
            date: item.date,
            units: units[String(item._id)] || 0,
          })),
          reviews,
        },
      })
    } catch (error) {
      console.log("Error in public getCampDetails - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load the camp.")
    }
  }
}

module.exports = new PublicCampController()
