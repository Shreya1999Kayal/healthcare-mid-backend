// CHANGED: new file. Admin "Blood banks" page (banks + camps), same style as adminAppointmentController
const User = require("../../models/user/User")
const BloodBank = require("../../models/bloodBank/BloodBank")
const BloodCamp = require("../../models/bloodBank/BloodCamp")
const BloodInventory = require("../../models/bloodBank/BloodInventory")
const CampCollection = require("../../models/bloodBank/CampCollection")
const authService = require("../../services/user/authService")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { getTodayDate, getCampView } = require("../../utils/bloodCamp.utils.js")
const { STATUS, ROLES, APPROVAL_STATUS, BLOOD_GROUPS, CAMP_STATUS, CAMP_VIEWS } = require("../../utils/constants.utils.js")

// approved blood bank logins only (pending / rejected are on the verification page)
const BANK_FILTER = { role: ROLES.BLOOD_BANK, approvalStatus: APPROVAL_STATUS.APPROVED, isDeleted: false }

// ?page=1&limit=5
const getPageLimit = (query) => ({
  page: Math.max(Number(query.page) || 1, 1),
  limit: Math.min(Math.max(Number(query.limit) || 5, 1), 50),
})

// one page of a list + the pagination numbers
const paginate = (list, page, limit) => ({
  rows: list.slice((page - 1) * limit, page * limit),
  pagination: { totalItems: list.length, totalPages: Math.ceil(list.length / limit), page, limit },
})

// true when the box is empty or any value contains the text
const hasText = (search, values) => {
  const text = String(search || "").trim().toLowerCase()
  return !text || values.some((value) => value.toLowerCase().includes(text))
}

// inventory groups -> { "A+": 5, "A-": 0, ... } (no inventory yet = all 0)
const toStock = (inventory) => {
  const stock = {}
  BLOOD_GROUPS.forEach((group) => {
    const row = inventory ? inventory.groups.find((item) => item.group === group) : null
    stock[group] = row ? row.totalUnits : 0
  })
  return stock
}

// scheduled / cancelled in the database -> cancelled, today, upcoming or completed on the page
const getCampStatus = (camp, today) => {
  if (camp.status === CAMP_STATUS.CANCELLED) return "cancelled"
  const view = getCampView(camp.date, today)
  return view === CAMP_VIEWS.PAST ? "completed" : view // "today" or "upcoming"
}

class AdminBloodBankController {
  // ================= BLOOD BANKS: LIST (search + pagination) =================
  // ?page=1&limit=5&search=city
  getBloodBanks = async (req, res) => {
    const { page, limit } = getPageLimit(req.query)

    const users = await User.find(BANK_FILTER).select("isActive").sort({ createdAt: -1 })
    const userIds = users.map((user) => user._id)
    const records = await BloodBank.find({ userId: { $in: userIds } })
    const inventories = await BloodInventory.find({ userId: { $in: userIds } })

    const banks = users
      .map((user) => {
        const bank = records.find((item) => item.userId.toString() === user._id.toString())
        if (!bank) return null

        const inventory = inventories.find((item) => item.userId.toString() === user._id.toString())
        const stock = toStock(inventory)
        const lowLimit = inventory ? inventory.lowStockLimit : 0 // the bank's own limit

        return {
          id: bank._id,
          userId: user._id, // suspend uses this id
          name: bank.bankName,
          city: bank.city,
          phone: bank.phone,
          linkedHospital: bank.linkedHospital,
          stock,
          lowGroups: BLOOD_GROUPS.filter((group) => stock[group] <= lowLimit),
          isActive: user.isActive,
        }
      })
      .filter(Boolean)

    // cards + alerts count ALL banks (not only this page); suspended banks give no alert
    const lowStockBanks = banks
      .filter((bank) => bank.isActive && bank.lowGroups.length > 0)
      .map((bank) => ({ id: bank.id, name: bank.name, groups: bank.lowGroups }))

    const upcomingCamps = await BloodCamp.countDocuments({
      status: CAMP_STATUS.SCHEDULED,
      date: { $gt: getTodayDate() }, // date is text "2026-12-31"
    })

    const found = banks.filter((bank) => hasText(req.query.search, [bank.name, bank.city, bank.id.toString()]))
    const { rows, pagination } = paginate(found, page, limit)

    return sendSuccess(res, STATUS.OK, "Blood banks fetched successfully.", {
      banks: rows,
      stats: { total: banks.length, upcomingCamps, lowStockBanks },
      pagination,
    })
  }

  // ================= CAMPS: LIST (search + status + pagination) =================
  // ?page=1&limit=5&search=drive&status=upcoming
  getCamps = async (req, res) => {
    const { page, limit } = getPageLimit(req.query)
    const { search, status } = req.query
    const today = getTodayDate()

    const camps = await BloodCamp.find()
      .populate("campId", "bankName") // the organiser
      .populate("partnerBankId", "bankName")
      .sort({ date: -1 }) // latest first

    const list = camps
      .map((camp) => ({
        id: camp._id,
        title: camp.title,
        organiser: camp.campId ? camp.campId.bankName : "Organiser removed",
        bloodBank: camp.partnerBankId ? camp.partnerBankId.bankName : "Blood bank removed",
        city: camp.city,
        date: camp.date,
        registered: camp.registrations,
        status: getCampStatus(camp, today),
      }))
      .filter((camp) => !status || camp.status === status)
      .filter((camp) => hasText(search, [camp.title, camp.organiser, camp.city]))

    const { rows, pagination } = paginate(list, page, limit)

    // units only for the camps on this page (null = nothing saved yet)
    const collections = await CampCollection.find({ bloodCampId: { $in: rows.map((camp) => camp.id) } })
    const data = rows.map((camp) => {
      const collection = collections.find((item) => item.bloodCampId.toString() === camp.id.toString())
      return { ...camp, collected: collection ? collection.totalUnits : null }
    })

    return sendSuccess(res, STATUS.OK, "Camps fetched successfully.", { camps: data, pagination })
  }

  // ================= SUSPEND / REACTIVATE (toggle) =================
  // same as toggleDoctorActive: suspended -> login blocked, open sessions stop at once
  toggleBloodBankActive = async (req, res) => {
    const user = await User.findOne({ ...BANK_FILTER, _id: req.params.userId })
    if (!user) {
      return sendError(res, STATUS.NOT_FOUND, "Blood bank not found.")
    }

    const isActive = !user.isActive

    await User.findByIdAndUpdate(user._id, isActive ? { isActive } : { isActive, $inc: { tokenVersion: 1 } })
    if (!isActive) {
      await authService.deleteRefreshToken(user._id)
    }

    return sendSuccess(res, STATUS.OK, `Blood bank is now ${isActive ? "active" : "suspended"}.`, {
      userId: user._id,
      isActive,
    })
  }
}

module.exports = new AdminBloodBankController()
