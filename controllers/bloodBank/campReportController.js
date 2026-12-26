const BloodCamp = require("../../models/bloodBank/BloodCamp")
const CampRegistration = require("../../models/bloodBank/CampRegistration")
const CampCollection = require("../../models/bloodBank/CampCollection")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { getTodayDate } = require("../../utils/bloodCamp.utils.js")
const { saveEndedCampCollections } = require("../../services/blood/campCollectionService")
const {
  STATUS,
  BLOOD_GROUPS,
  CAMP_STATUS,
  CAMP_REG_STATUS,
  CAMP_DONOR_TYPES,
  COLLECTION_STATUS,
} = require("../../utils/constants.utils.js")

// CHANGED: new file - camp Reports built from BloodCamp + CampRegistration + CampCollection (no new model)
class CampReportController {
  // ================= CAMP: MY REPORTS =================
  getMyReports = async (req, res) => {
    try {
      const campId = req.bloodBank._id
      const today = getTodayDate()

      // 1. camps that ended since last time get their collection saved first (same as Collections page)
      await saveEndedCampCollections(campId)

      // 2. load everything of this organiser
      const camps = await BloodCamp.find({ campId })
      const registrations = await CampRegistration.find({ campId })
      const collections = await CampCollection.find({ campId })
        .populate("bankId", "bankName city")
        .sort({ createdAt: -1 })

      // 3. camp counts
      const cancelledCamps = camps.filter((camp) => camp.status === CAMP_STATUS.CANCELLED).length
      const upcomingCamps = camps.filter(
        (camp) => camp.status !== CAMP_STATUS.CANCELLED && camp.date > today,
      ).length

      // 4. donor counts (invited / declined are not counted as registered)
      const donated = registrations.filter((reg) => reg.status === CAMP_REG_STATUS.DONATED)
      const deferred = registrations.filter((reg) => reg.status === CAMP_REG_STATUS.DEFERRED)
      const registered = registrations.filter(
        (reg) => reg.status !== CAMP_REG_STATUS.INVITED && reg.status !== CAMP_REG_STATUS.DECLINED,
      )
      const sevaDonors = donated.filter((reg) => reg.donorType === CAMP_DONOR_TYPES.SEVA).length
      const outsiderDonors = donated.length - sevaDonors

      // 5. units by blood group (all collections added together)
      const byBloodGroup = {}
      BLOOD_GROUPS.forEach((group) => {
        byBloodGroup[group] = 0
      })
      collections.forEach((collection) => {
        BLOOD_GROUPS.forEach((group) => {
          byBloodGroup[group] = byBloodGroup[group] + (collection.units[group] || 0)
        })
      })

      const unitsCollected = collections.reduce((sum, item) => sum + item.totalUnits, 0)
      const accepted = collections.filter((item) => item.status === COLLECTION_STATUS.ACCEPTED)
      const unitsAccepted = accepted.reduce((sum, item) => sum + item.totalUnits, 0)
      const pendingHandovers = collections.filter((item) => item.status === COLLECTION_STATUS.HANDED_OVER).length

      // 6. one row per held camp (a camp is "held" once its collection is saved)
      const perCamp = collections.map((collection) => {
        const camp = camps.find((item) => String(item._id) === String(collection.bloodCampId))
        const campDonors = donated.filter((reg) => String(reg.bloodCampId) === String(collection.bloodCampId))
        return {
          collectionId: String(collection._id),
          campTitle: camp ? camp.title : "Camp removed",
          campDate: camp ? camp.date : "",
          venue: camp ? camp.venue : "",
          targetUnits: camp ? camp.targetUnits : 0,
          unitsCollected: collection.totalUnits,
          donors: campDonors.length,
          status: collection.status,
        }
      })

      // 7. accepted units grouped by bank  { bankId: row }
      const banks = {}
      accepted.forEach((collection) => {
        if (!collection.bankId) return
        const key = String(collection.bankId._id)
        if (!banks[key]) {
          banks[key] = {
            bankId: key,
            bankName: collection.bankId.bankName,
            city: collection.bankId.city || "",
            handovers: 0,
            units: 0,
          }
        }
        banks[key].handovers = banks[key].handovers + 1
        banks[key].units = banks[key].units + collection.totalUnits
      })
      const byBank = Object.values(banks).sort((a, b) => b.units - a.units)

      const stats = {
        campsHeld: collections.length,
        upcomingCamps,
        cancelledCamps,
        donorsDonated: donated.length,
        donorsRegistered: registered.length,
        donorsDeferred: deferred.length,
        sevaDonors,
        outsiderDonors,
        unitsCollected,
        unitsAccepted,
        pendingHandovers,
      }

      return sendSuccess(res, STATUS.OK, "Reports fetched successfully.", { stats, byBloodGroup, perCamp, byBank })
    } catch (error) {
      console.log("Error in camp getMyReports - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load reports.")
    }
  }
}

module.exports = new CampReportController()
