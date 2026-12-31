// CHANGED: new file. Admin "Donors" page, same style as adminBloodBankController
const User = require("../../models/user/User")
const Donor = require("../../models/donor/Donor")
const authService = require("../../services/user/authService")
const { getDonorDonationRecords } = require("../../services/blood/donorDonationRecordService")
const { addDays, getIneligibleReason } = require("../../utils/donorEligibility.utils.js")
const { getTodayDate } = require("../../utils/bloodCamp.utils.js")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, APPROVAL_STATUS, DONOR_RULES } = require("../../utils/constants.utils.js")

// approved donor logins only (pending / rejected are on the verification page)
const DONOR_FILTER = { role: ROLES.DONOR, approvalStatus: APPROVAL_STATUS.APPROVED, isDeleted: false }

// eligible    = can donate today
// waiting     = less than 90 days since the last donation
// notEligible = age or weight rule fails
const getEligibility = (donor, lastDonation, today) => {
  // empty lastDonationDate -> only age and weight are checked here
  const reason = getIneligibleReason(
    { dateOfBirth: donor.dateOfBirth, weight: donor.weight, lastDonationDate: "" },
    today,
  )
  if (reason) {
    return { eligibility: "notEligible", nextDate: "", reason: reason.replace(" on the camp day", "") }
  }

  const nextDate = lastDonation ? addDays(lastDonation, DONOR_RULES.GAP_DAYS) : ""
  if (nextDate > today) return { eligibility: "waiting", nextDate, reason: "" }
  return { eligibility: "eligible", nextDate: "", reason: "" }
}

class AdminDonorController {
  // ================= DONORS: LIST (search + filters + pagination) =================
  // ?page=1&limit=5&search=rahul&bloodGroup=O+&eligibility=eligible&status=active
  getDonors = async (req, res) => {
    const page = Math.max(Number(req.query.page) || 1, 1)
    const limit = Math.min(Math.max(Number(req.query.limit) || 5, 1), 50)
    const { search, bloodGroup, eligibility, status } = req.query
    const today = getTodayDate()

    const users = await User.find(DONOR_FILTER).select("isActive").sort({ createdAt: -1 })
    const records = await Donor.find({ userId: { $in: users.map((user) => user._id) } })

    const rows = await Promise.all(
      users.map(async (user) => {
        const donor = records.find((item) => item.userId.toString() === user._id.toString())
        if (!donor) return null

        // camp + patient donations (Donor.totalDonations counts camps only)
        const history = await getDonorDonationRecords(user._id, donor)

        return {
          id: donor._id,
          userId: user._id, // suspend uses this id
          name: donor.fullName,
          bloodGroup: donor.bloodGroup,
          city: donor.city,
          phone: donor.phone,
          lastDonation: history.lastDonationDate, // "" = never
          donations: history.records.length,
          ...getEligibility(donor, history.lastDonationDate, today),
          isActive: user.isActive,
        }
      }),
    )
    const donors = rows.filter(Boolean)

    // cards count ALL donors (not only the filtered page)
    const stats = {
      total: donors.length,
      eligible: donors.filter((donor) => donor.isActive && donor.eligibility === "eligible").length,
      suspended: donors.filter((donor) => !donor.isActive).length,
    }

    const text = String(search || "").trim().toLowerCase()
    const found = donors.filter((donor) => {
      const values = [donor.name, donor.city, donor.phone, donor.id.toString()]
      if (text && !values.some((value) => value.toLowerCase().includes(text))) return false
      if (bloodGroup && donor.bloodGroup !== bloodGroup) return false
      if (eligibility && donor.eligibility !== eligibility) return false
      if (status && donor.isActive !== (status === "active")) return false
      return true
    })

    return sendSuccess(res, STATUS.OK, "Donors fetched successfully.", {
      donors: found.slice((page - 1) * limit, page * limit),
      stats,
      pagination: {
        totalItems: found.length,
        totalPages: Math.ceil(found.length / limit),
        page,
        limit,
      },
    })
  }

  // ================= SUSPEND / REACTIVATE (toggle) =================
  // same as toggleBloodBankActive: suspended -> login blocked, open sessions stop at once
  toggleDonorActive = async (req, res) => {
    const user = await User.findOne({ ...DONOR_FILTER, _id: req.params.userId })
    if (!user) {
      return sendError(res, STATUS.NOT_FOUND, "Donor not found.")
    }

    const isActive = !user.isActive

    await User.findByIdAndUpdate(user._id, isActive ? { isActive } : { isActive, $inc: { tokenVersion: 1 } })
    if (!isActive) {
      await authService.deleteRefreshToken(user._id)
    }

    return sendSuccess(res, STATUS.OK, `Donor is now ${isActive ? "active" : "suspended"}.`, {
      userId: user._id,
      isActive,
    })
  }
}

module.exports = new AdminDonorController()
