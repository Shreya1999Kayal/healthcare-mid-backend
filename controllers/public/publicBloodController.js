const User = require("../../models/user/User")
const Donor = require("../../models/donor/Donor")
const Hospital = require("../../models/hospital/Hospital")
const HospitalBloodStock = require("../../models/hospital/HospitalBloodStock")
const BloodBank = require("../../models/bloodBank/BloodBank")
const BloodInventory = require("../../models/bloodBank/BloodInventory")
const BloodCamp = require("../../models/bloodBank/BloodCamp")
const { getReservedMap } = require("../../services/blood/bloodInventoryService")
const { getIneligibleReason, getUsableDonorUserIds } = require("../../utils/donorEligibility.utils.js")
const { getTodayDate } = require("../../utils/bloodCamp.utils.js")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, APPROVAL_STATUS, BLOOD_GROUPS, CAMP_STATUS } = require("../../utils/constants.utils.js")

// CHANGED: new file - real blood banks and donors for the public pages (no login)
// never send a donor's phone, email or full name from here
class PublicBloodController {
  // approved + active logins of one role
  getOpenUserIds = async (role) => {
    const users = await User.find({
      role,
      approvalStatus: APPROVAL_STATUS.APPROVED,
      isActive: true,
      isBlocked: false,
      isDeleted: false,
    }).select("_id")
    return users.map((user) => user._id)
  }

  // hospitals that have at least one blood group in stock
  getHospitalBanks = async () => {
    const userIds = await this.getOpenUserIds(ROLES.HOSPITAL)
    const hospitals = await Hospital.find({ userId: { $in: userIds } }).sort({ hospitalName: 1 })
    const stocks = await HospitalBloodStock.find({
      hospitalId: { $in: hospitals.map((hospital) => hospital._id) },
      units: { $gt: 0 },
    })

    const banks = []
    for (const hospital of hospitals) {
      const mine = stocks.filter((stock) => String(stock.hospitalId) === String(hospital._id))
      if (mine.length === 0) continue
      banks.push({
        id: String(hospital._id),
        type: "hospital",
        name: hospital.hospitalName,
        address: `${hospital.address}, ${hospital.city}`,
        phone: hospital.phone,
        timings: hospital.openingHours || "Call for timings",
        availableGroups: BLOOD_GROUPS.filter((group) => mine.some((stock) => stock.bloodGroup === group)),
      })
    }
    return banks
  }

  // blood bank logins, available = total - reserved
  getOrganisationBanks = async () => {
    const userIds = await this.getOpenUserIds(ROLES.BLOOD_BANK)
    const list = await BloodBank.find({ userId: { $in: userIds } }).sort({ bankName: 1 })

    const banks = []
    for (const bank of list) {
      const inventory = await BloodInventory.findOne({ userId: bank.userId })
      const reserved = await getReservedMap(bank.userId)
      const rows = inventory ? inventory.groups : []
      banks.push({
        id: String(bank._id),
        type: "organisation",
        name: bank.bankName,
        address: `${bank.address}, ${bank.city}`,
        phone: bank.phone,
        timings: bank.timings,
        availableGroups: BLOOD_GROUPS.filter((group) =>
          rows.some((row) => row.group === group && row.totalUnits - reserved[group] > 0),
        ),
      })
    }
    return banks
  }

  // verified + available + can donate today
  getEligibleDonors = async (group) => {
    const filter = { userId: { $in: await getUsableDonorUserIds() }, available: { $ne: false } }
    if (group) filter.bloodGroup = group
    const donors = await Donor.find(filter).sort({ fullName: 1 })
    const today = getTodayDate()
    return donors.filter((donor) => getIneligibleReason(donor, today) === "")
  }

  // ================= BLOOD BANKS (?view=hospital | organisation) =================
  getBloodBanks = async (req, res) => {
    try {
      const banks =
        req.query.view === "organisation" ? await this.getOrganisationBanks() : await this.getHospitalBanks()
      return sendSuccess(res, STATUS.OK, "Blood banks fetched successfully.", { banks })
    } catch (error) {
      console.log("Error in public getBloodBanks - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load blood banks.")
    }
  }

  // ================= DONORS (?group=O+, no group = all) =================
  getDonors = async (req, res) => {
    try {
      const { group } = req.query
      if (group && !BLOOD_GROUPS.includes(group)) {
        return sendError(res, STATUS.BAD_REQUEST, "Choose a valid blood group.")
      }

      const list = await this.getEligibleDonors(group)
      const donors = list.map((donor) => ({
        id: String(donor._id),
        name: donor.fullName.split(" ")[0], // first name only
        bloodGroup: donor.bloodGroup,
        city: donor.city,
        lastDonated: donor.lastDonationDate || null,
      }))
      return sendSuccess(res, STATUS.OK, "Donors fetched successfully.", { donors })
    } catch (error) {
      console.log("Error in public getDonors - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load donors.")
    }
  }

  // ================= HOME CARD COUNTS =================
  getSummary = async (req, res) => {
    try {
      const donors = await this.getEligibleDonors("")
      const hospitalBanks = await this.getHospitalBanks()
      const bankUserIds = await this.getOpenUserIds(ROLES.BLOOD_BANK)
      const bankCount = await BloodBank.countDocuments({ userId: { $in: bankUserIds } })

      const campUserIds = await this.getOpenUserIds(ROLES.CAMP)
      const organisers = await BloodBank.find({ userId: { $in: campUserIds } }).select("_id")
      const nextCamp = await BloodCamp.findOne({
        campId: { $in: organisers.map((item) => item._id) },
        status: CAMP_STATUS.SCHEDULED,
        date: { $gte: getTodayDate() },
      }).sort({ date: 1, startTime: 1 })

      return sendSuccess(res, STATUS.OK, "Blood summary fetched successfully.", {
        summary: {
          donorCount: donors.length,
          bankCount: hospitalBanks.length + bankCount,
          nextCamp: nextCamp ? { date: nextCamp.date, city: nextCamp.city } : null,
        },
      })
    } catch (error) {
      console.log("Error in public getSummary - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load the blood summary.")
    }
  }
}

module.exports = new PublicBloodController()
