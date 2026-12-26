const mongoose = require("mongoose")
const BloodCamp = require("../../models/bloodBank/BloodCamp")
const BloodBank = require("../../models/bloodBank/BloodBank")
const CampRegistration = require("../../models/bloodBank/CampRegistration") // CHANGED
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { notifyCampDonors } = require("../../services/blood/bloodCampService") // CHANGED
const { countCampUnits, getUnitsByCamp } = require("../../services/blood/campCollectionService") // CHANGED
const { STATUS, CAMP_STATUS, CAMP_VIEWS, CAMP_REG_STATUS } = require("../../utils/constants.utils.js")
const { isUsableBank, getTodayDate, getCampView } = require("../../utils/bloodCamp.utils.js")

// CHANGED: same shape as CampEvent in React; view is worked out here so React does no date maths
// CHANGED: + units (counted from donors marked "donated")
const getCampData = (camp, today, units) => {
  const view = getCampView(camp.date, today) // CHANGED
  const partner = camp.partnerBankId // populated with bankName + city
  return {
    id: String(camp._id),
    title: camp.title,
    date: camp.date,
    startTime: camp.startTime,
    endTime: camp.endTime,
    venue: camp.venue,
    city: camp.city,
    address: camp.address,
    note: camp.note,
    targetUnits: camp.targetUnits,
    partnerBank: partner && partner.bankName
      ? { id: String(partner._id), bankName: partner.bankName, city: partner.city }
      : null,
    status: camp.status,
    cancelReason: camp.cancelReason,
    unitsCollected: view === CAMP_VIEWS.UPCOMING ? null : units, // CHANGED: was camp.unitsCollected
    registrations: camp.registrations,
    view, // CHANGED
  }
}

class BloodCampController {
  // only this organiser's camp (another organiser's id -> null)
  findMyCamp = async (req) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.campId)) return null // bad id -> 404, not a crash
    return BloodCamp.findOne({ _id: req.params.campId, campId: req.bloodBank._id })
  }

  // empty -> partner from the camp Profile; must still be a verified bank
  pickPartnerBank = async (partnerBankId, campRecord) => {
    const bankId = partnerBankId || campRecord.partnerBankId
    if (!bankId) return { message: "Choose a partner blood bank (or set one in your Profile)." }

    const bank = await BloodBank.findById(bankId)
    const usable = await isUsableBank(bank)
    if (!usable) return { message: "Choose a verified Seva blood bank." }

    return { bankId: bank._id }
  }

  checkDateAndTime = (body, today) => {
    if (body.date < today) return "Camp date can't be in the past."
    if (body.endTime <= body.startTime) return "End time must be after start time."
    return ""
  }

  sendCamp = async (res, statusCode, message, camp) => {
    await camp.populate("partnerBankId", "bankName city")
    const { totalUnits } = await countCampUnits(camp._id) // CHANGED
    return sendSuccess(res, statusCode, message, { camp: getCampData(camp, getTodayDate(), totalUnits) }) // CHANGED
  }

  // CHANGED: blood already given at this camp -> it can't be cancelled or moved to another day
  hasDonations = async (camp) => {
    const donated = await CampRegistration.findOne({ bloodCampId: camp._id, status: CAMP_REG_STATUS.DONATED })
    return Boolean(donated)
  }

  // ================= GET ALL MY CAMPS =================
  getCamps = async (req, res) => {
    try {
      const today = getTodayDate()
      const list = await BloodCamp.find({ campId: req.bloodBank._id })
        .populate("partnerBankId", "bankName city")
        .sort({ date: 1, startTime: 1 })

      const unitsByCamp = await getUnitsByCamp(req.bloodBank._id) // CHANGED
      const camps = list.map((camp) => getCampData(camp, today, unitsByCamp[String(camp._id)] || 0)) // CHANGED
      const counts = {
        upcoming: camps.filter((camp) => camp.view === CAMP_VIEWS.UPCOMING).length,
        today: camps.filter((camp) => camp.view === CAMP_VIEWS.TODAY).length,
        past: camps.filter((camp) => camp.view === CAMP_VIEWS.PAST).length,
      }

      return sendSuccess(res, STATUS.OK, "Camps fetched successfully.", { camps, counts, today })
    } catch (error) {
      console.log("Error in getCamps - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load camps.")
    }
  }

  // ================= CREATE =================
  createCamp = async (req, res) => {
    try {
      const { partnerBankId, ...details } = req.body
      const problem = this.checkDateAndTime(details, getTodayDate())
      if (problem) return sendError(res, STATUS.BAD_REQUEST, problem)

      const partner = await this.pickPartnerBank(partnerBankId, req.bloodBank)
      if (partner.message) return sendError(res, STATUS.BAD_REQUEST, partner.message)

      const camp = await BloodCamp.create({
        ...details,
        partnerBankId: partner.bankId,
        campId: req.bloodBank._id,
        status: CAMP_STATUS.SCHEDULED,
      })

      return this.sendCamp(res, STATUS.CREATED, "Camp created.", camp)
    } catch (error) {
      console.log("Error in createCamp - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not create the camp.")
    }
  }

  // ================= EDIT (upcoming / today only) =================
  updateCamp = async (req, res) => {
    try {
      const camp = await this.findMyCamp(req)
      if (!camp) return sendError(res, STATUS.NOT_FOUND, "Camp not found.")

      const today = getTodayDate()
      if (camp.status === CAMP_STATUS.CANCELLED) {
        return sendError(res, STATUS.BAD_REQUEST, "A cancelled camp can't be edited.")
      }
      if (getCampView(camp.date, today) === CAMP_VIEWS.PAST) {
        return sendError(res, STATUS.BAD_REQUEST, "A past camp can't be edited. You can only mark its donors.")
      }

      const { partnerBankId, ...details } = req.body
      const problem = this.checkDateAndTime(details, today)
      if (problem) return sendError(res, STATUS.BAD_REQUEST, problem)

      const partner = await this.pickPartnerBank(partnerBankId, req.bloodBank)
      if (partner.message) return sendError(res, STATUS.BAD_REQUEST, partner.message)

      // CHANGED: date can't move once blood is collected
      if (details.date !== camp.date && (await this.hasDonations(camp))) {
        return sendError(res, STATUS.BAD_REQUEST, "Donors already donated at this camp, so the date can't be changed.")
      }

      // CHANGED: did anything a donor cares about change?
      const importantFields = ["date", "startTime", "endTime", "venue", "city", "address"]
      const isMoved = importantFields.some((field) => details[field] !== camp[field])

      camp.set(details)
      camp.partnerBankId = partner.bankId
      await camp.save()

      // CHANGED: tell the donors
      let extra = ""
      if (isMoved) {
        extra = await notifyCampDonors(
          camp,
          `"${camp.title}" has changed. It is now on ${camp.date}, ${camp.startTime} - ${camp.endTime} at ${camp.venue}, ${camp.city}.`,
        )
      }

      return this.sendCamp(res, STATUS.OK, `Camp updated.${extra}`, camp) // CHANGED
    } catch (error) {
      console.log("Error in updateCamp - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not update the camp.")
    }
  }

  // ================= CANCEL (soft - nothing is deleted) =================
  cancelCamp = async (req, res) => {
    try {
      const camp = await this.findMyCamp(req)
      if (!camp) return sendError(res, STATUS.NOT_FOUND, "Camp not found.")

      if (camp.status === CAMP_STATUS.CANCELLED) {
        return sendError(res, STATUS.BAD_REQUEST, "Camp is already cancelled.")
      }
      if (getCampView(camp.date, getTodayDate()) === CAMP_VIEWS.PAST) {
        return sendError(res, STATUS.BAD_REQUEST, "A past camp can't be cancelled.")
      }

      // CHANGED: cancelling would lose the units already collected
      if (await this.hasDonations(camp)) {
        return sendError(res, STATUS.BAD_REQUEST, "Donors already donated at this camp, so it can't be cancelled.")
      }

      camp.status = CAMP_STATUS.CANCELLED
      camp.cancelReason = req.body.reason
      camp.cancelledAt = new Date()
      await camp.save()

      // CHANGED: tell the donors
      const extra = await notifyCampDonors(
        camp,
        `"${camp.title}" on ${camp.date} is cancelled. Reason: ${camp.cancelReason}`,
      )

      return this.sendCamp(res, STATUS.OK, `Camp cancelled.${extra}`, camp) // CHANGED
    } catch (error) {
      console.log("Error in cancelCamp - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not cancel the camp.")
    }
  }
}

module.exports = new BloodCampController()
