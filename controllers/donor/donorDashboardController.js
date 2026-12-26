const Donor = require("../../models/donor/Donor")
const { getDonorDonationRecords } = require("../../services/blood/donorDonationRecordService")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, DONOR_RULES } = require("../../utils/constants.utils.js")
const { addDays } = require("../../utils/donorEligibility.utils.js") // CHANGED
const { getTodayDate } = require("../../utils/bloodCamp.utils.js") // CHANGED

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const lastSixMonths = () => {
  const now = new Date()
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
    return { key, label: MONTHS[date.getMonth()] }
  })
}

const getMyDashboard = async (req, res) => {
  try {
    const donor = req.donor || await Donor.findOne({ userId: req.user._id })
    if (!donor) return sendError(res, STATUS.NOT_FOUND, "Donor profile not found.")

    const { records, lastDonationDate } = await getDonorDonationRecords(req.user._id, donor)
    const monthData = lastSixMonths()
    const counts = Object.fromEntries(monthData.map(({ key }) => [key, 0]))
    for (const record of records) {
      const key = String(record.donatedOn || "").slice(0, 7)
      if (Object.prototype.hasOwnProperty.call(counts, key)) counts[key] += 1
    }

    // CHANGED: "yyyy-mm-dd" text in India time, so the date is never one day off
    const today = getTodayDate()
    const nextEligibleOn = lastDonationDate ? addDays(lastDonationDate, DONOR_RULES.GAP_DAYS) : null
    let daysLeft = 0
    if (nextEligibleOn && nextEligibleOn > today) {
      daysLeft = Math.round((new Date(nextEligibleOn) - new Date(today)) / 86400000)
    }
    const patientDonations = records.filter((record) => record.source === "patient")

    return sendSuccess(res, STATUS.OK, "Donor dashboard fetched successfully.", {
      summary: {
        totalDonations: records.length,
        patientsHelped: patientDonations.length,
        lastDonationDate: lastDonationDate || null,
      },
      eligibility: {
        // CHANGED: same names as DonorEligibility in React
        eligible: daysLeft === 0,
        lastDonated: lastDonationDate || null,
        nextEligibleOn,
        daysLeft,
      },
      monthLabels: monthData.map(({ label }) => label),
      monthlyDonations: monthData.map(({ key }) => counts[key]),
      recentDonations: records.slice(0, 5),
    })
  } catch (error) {
    console.log("Error loading donor dashboard -", error)
    return sendError(res, STATUS.SERVER_ERROR, "Could not load donor dashboard.")
  }
}

module.exports = { getMyDashboard }

