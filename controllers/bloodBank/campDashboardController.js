const BloodCamp = require("../../models/bloodBank/BloodCamp")
const CampRegistration = require("../../models/bloodBank/CampRegistration")
const CampCollection = require("../../models/bloodBank/CampCollection")
const Feedback = require("../../models/patient/Feedback")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { getTodayDate } = require("../../utils/bloodCamp.utils.js")
const { saveEndedCampCollections } = require("../../services/blood/campCollectionService")
const {
  STATUS,
  BLOOD_GROUPS,
  CAMP_STATUS,
  CAMP_REG_STATUS,
  COLLECTION_STATUS,
  REVIEW_TARGETS,
  APPROVAL_STATUS,
} = require("../../utils/constants.utils.js")

// CHANGED: new file - camp Dashboard (stat cards + Chart.js data) built from existing models (no new model)
// req.bloodBank comes from loadBloodBank (camp organiser record)

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

// last 6 months from today: [{ key: "2026-07", label: "Jul" }, ... { key: "2026-12", label: "Dec" }]
const getLastSixMonths = (today) => {
  const year = Number(today.slice(0, 4))
  const month = Number(today.slice(5, 7)) - 1 // 0 = Jan
  const months = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date(year, month - i, 1)
    const monthText = String(d.getMonth() + 1).padStart(2, "0")
    months.push({ key: `${d.getFullYear()}-${monthText}`, label: MONTH_NAMES[d.getMonth()] })
  }
  return months
}

// camp row sent to the frontend
const toCampData = (camp) => ({
  id: String(camp._id),
  title: camp.title,
  date: camp.date,
  startTime: camp.startTime,
  endTime: camp.endTime,
  venue: camp.venue,
  city: camp.city,
  targetUnits: camp.targetUnits,
})

class CampDashboardController {
  // ================= CAMP: MY DASHBOARD =================
  getMyDashboard = async (req, res) => {
    try {
      const campId = req.bloodBank._id
      const today = getTodayDate()

      // 1. camps that ended get their collection saved first (same as Reports / Collections)
      await saveEndedCampCollections(campId)

      // 2. load everything of this organiser
      const camps = await BloodCamp.find({ campId }).sort({ date: 1, startTime: 1 })
      const registrations = await CampRegistration.find({ campId })
      const collections = await CampCollection.find({ campId })
        .populate("bloodCampId", "title date")
        .populate("bankId", "bankName")
        .sort({ createdAt: -1 })
      const reviews = await Feedback.find({
        targetType: REVIEW_TARGETS.CAMP,
        bloodBankId: campId,
        status: APPROVAL_STATUS.APPROVED,
      })

      // 3. today / upcoming camps ("yyyy-mm-dd" text compares correctly)
      const activeCamps = camps.filter((camp) => camp.status !== CAMP_STATUS.CANCELLED)
      const todayCamps = activeCamps.filter((camp) => camp.date === today)
      const upcomingCamps = activeCamps.filter((camp) => camp.date > today)

      // 4. donor status (invited / declined are not counted)
      const donorStatus = { registered: 0, donated: 0, deferred: 0 }
      registrations.forEach((reg) => {
        if (reg.status === CAMP_REG_STATUS.DONATED) donorStatus.donated++
        else if (reg.status === CAMP_REG_STATUS.DEFERRED) donorStatus.deferred++
        else if (reg.status === CAMP_REG_STATUS.REGISTERED || reg.status === CAMP_REG_STATUS.ATTENDED) donorStatus.registered++
      })
      const totalDonors = donorStatus.registered + donorStatus.donated + donorStatus.deferred

      // 5. units by blood group (all 8 groups start at 0)
      const unitsByGroup = {}
      BLOOD_GROUPS.forEach((group) => {
        unitsByGroup[group] = 0
      })
      collections.forEach((collection) => {
        BLOOD_GROUPS.forEach((group) => {
          unitsByGroup[group] = unitsByGroup[group] + (collection.units[group] || 0)
        })
      })
      const totalUnits = collections.reduce((sum, item) => sum + item.totalUnits, 0)
      const pendingHandovers = collections.filter((item) => item.status === COLLECTION_STATUS.HANDED_OVER).length

      // 6. average rating of approved reviews
      let avgRating = 0
      if (reviews.length > 0) {
        const sum = reviews.reduce((total, review) => total + review.rating, 0)
        avgRating = Number((sum / reviews.length).toFixed(1))
      }

      // 7. monthly chart data, missing months = 0  { "2026-12": 0 }
      const months = getLastSixMonths(today)
      const unitsMap = {}
      const campsMap = {}
      months.forEach((m) => {
        unitsMap[m.key] = 0
        campsMap[m.key] = 0
      })
      collections.forEach((collection) => {
        if (!collection.bloodCampId) return
        const key = collection.bloodCampId.date.slice(0, 7) // camp day "yyyy-mm"
        if (unitsMap[key] !== undefined) unitsMap[key] = unitsMap[key] + collection.totalUnits
      })
      activeCamps.forEach((camp) => {
        const key = camp.date.slice(0, 7)
        if (campsMap[key] !== undefined) campsMap[key] = campsMap[key] + 1
      })

      // 8. last 5 collections / handovers
      const recentHandovers = collections.slice(0, 5).map((collection) => ({
        id: String(collection._id),
        campTitle: collection.bloodCampId ? collection.bloodCampId.title : "Camp removed",
        campDate: collection.bloodCampId ? collection.bloodCampId.date : "",
        bankName: collection.bankId ? collection.bankId.bankName : "-",
        totalUnits: collection.totalUnits,
        status: collection.status,
      }))

      const stats = {
        upcomingCamps: upcomingCamps.length,
        todayCamps: todayCamps.length,
        totalDonors,
        donated: donorStatus.donated,
        deferred: donorStatus.deferred,
        totalUnits,
        pendingHandovers,
        avgRating,
        totalReviews: reviews.length,
      }

      return sendSuccess(res, STATUS.OK, "Dashboard fetched successfully.", {
        stats,
        todayCamps: todayCamps.map(toCampData),
        upcomingCamps: upcomingCamps.slice(0, 5).map(toCampData),
        donorStatus,
        unitsByGroup,
        monthLabels: months.map((m) => m.label),
        monthlyUnits: months.map((m) => unitsMap[m.key]),
        monthlyCamps: months.map((m) => campsMap[m.key]),
        recentHandovers,
      })
    } catch (error) {
      console.log("Error in camp getMyDashboard - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load dashboard.")
    }
  }
}

module.exports = new CampDashboardController()
