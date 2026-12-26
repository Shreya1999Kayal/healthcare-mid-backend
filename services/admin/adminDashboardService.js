const User = require("../../models/user/User")
const Appointment = require("../../models/appointment/Appointment")
const Payment = require("../../models/payment/Payment")
const EmergencyCase = require("../../models/hospital/EmergencyCase")
const BloodInventory = require("../../models/bloodBank/BloodInventory")
const {
  ROLES,
  REGISTER_ROLES,
  APPROVAL_STATUS,
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
  ACTIVE_EMERGENCY_STATUS,
  BLOOD_GROUPS,
} = require("../../utils/constants.utils.js")
const { getTodayIso } = require("../doctor/slotService")

// CHANGED: new file, admin Dashboard (same idea as doctorDashboardService)

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const TIMEZONE = "Asia/Kolkata"

// readable names for the charts
const ROLE_LABELS = {
  patient: "Patients",
  doctor: "Doctors",
  hospital: "Hospitals",
  bloodBank: "Blood banks",
  camp: "Camps",
  donor: "Donors",
}

// roles that admin verifies (patients need no approval)
const VERIFY_ROLES = [ROLES.DOCTOR, ROLES.HOSPITAL, ROLES.BLOOD_BANK, ROLES.CAMP, ROLES.DONOR]

// real bookings only (no unpaid holds, no cancelled)
const ACTIVE_APPOINTMENT = [APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.COMPLETED]

// appointment status doughnut (pending_payment skipped)
const STATUS_ORDER = [
  APPOINTMENT_STATUS.PENDING,
  APPOINTMENT_STATUS.CONFIRMED,
  APPOINTMENT_STATUS.COMPLETED,
  APPOINTMENT_STATUS.CANCELLED,
  APPOINTMENT_STATUS.NO_SHOW, // CHANGED
]
const STATUS_LABELS = {
  pending: "Pending",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  "no-show": "No-show", // CHANGED
}

// every user except admin and deleted ones
const USER_FILTER = { role: { $ne: ROLES.ADMIN }, isDeleted: false }

// value of one aggregate row, 0 when the row is missing
const findCount = (rows, id, field = "count") => {
  const row = rows.find((item) => item._id === id)
  return row ? row[field] : 0
}

class AdminDashboardService {
  // "2026-07" ... "2026-12" and "Jul" ... "Dec" (count up to 12)
  getLastMonths = (count) => {
    const [year, month] = getTodayIso().split("-").map(Number)
    const keys = []
    const labels = []

    for (let i = count - 1; i >= 0; i--) {
      let m = month - i
      let y = year
      if (m <= 0) {
        m = m + 12 // went into last year
        y = y - 1
      }
      keys.push(`${y}-${m < 10 ? "0" + m : m}`)
      labels.push(MONTH_LABELS[m - 1])
    }

    return { keys, labels }
  }

  // aggregate rows -> one number per month, 0 for missing months
  fillMonths = (keys, rows, field = "count") => keys.map((key) => findCount(rows, key, field))

  // ================= NUMBERS (summary cards) =================
  getStats = async () => {
    const today = getTodayIso()

    const [totalUsers, roleRows, pendingVerifications, todayAppointments, activeEmergencies, revenueRows] =
      await Promise.all([
        User.countDocuments(USER_FILTER),
        User.aggregate([{ $match: USER_FILTER }, { $group: { _id: "$role", count: { $sum: 1 } } }]),
        User.countDocuments({ role: { $in: VERIFY_ROLES }, approvalStatus: APPROVAL_STATUS.PENDING, isDeleted: false }),
        Appointment.countDocuments({ date: today, status: { $in: ACTIVE_APPOINTMENT } }), // date is text "2026-12-09"
        EmergencyCase.countDocuments({ status: { $in: ACTIVE_EMERGENCY_STATUS } }),
        Payment.aggregate([
          { $match: { status: PAYMENT_STATUS.PAID } },
          {
            $group: {
              _id: null,
              // CHANGED: minus blood refunds (₹25 each). Appointments have none -> 0
              collected: { $sum: { $subtract: ["$amount", { $ifNull: ["$refundedAmount", 0] }] } },
              commission: { $sum: { $subtract: ["$adminCommission", { $ifNull: ["$refundedAmount", 0] }] } },
            },
          },
        ]),
      ])

    const revenue = revenueRows[0] // undefined when there are no payments

    return {
      totalUsers,
      patients: findCount(roleRows, ROLES.PATIENT),
      doctors: findCount(roleRows, ROLES.DOCTOR),
      hospitals: findCount(roleRows, ROLES.HOSPITAL),
      bloodBanks: findCount(roleRows, ROLES.BLOOD_BANK),
      camps: findCount(roleRows, ROLES.CAMP),
      donors: findCount(roleRows, ROLES.DONOR),
      pendingVerifications,
      todayAppointments,
      activeEmergencies,
      totalRevenue: revenue ? revenue.collected : 0,
      adminEarnings: revenue ? revenue.commission : 0,
    }
  }

  // ================= CHARTS =================
  getCharts = async () => {
    const { keys, labels } = this.getLastMonths(6)
    const firstDay = `${keys[0]}-01` // "2026-07-01"
    const startDate = new Date(`${firstDay}T00:00:00+05:30`) // same day in India time
    const monthOf = { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: TIMEZONE } }

    const [appointmentRows, revenueRows, registrationRows, roleRows, verificationRows, statusRows, bloodRows] =
      await Promise.all([
        // appointments per month ("2026-12-09" -> "2026-12")
        Appointment.aggregate([
          { $match: { date: { $gte: firstDay }, status: { $in: ACTIVE_APPOINTMENT } } },
          { $group: { _id: { $substr: ["$date", 0, 7] }, count: { $sum: 1 } } },
        ]),
        // revenue per month
        Payment.aggregate([
          { $match: { status: PAYMENT_STATUS.PAID, createdAt: { $gte: startDate } } },
          {
            $group: {
              _id: monthOf,
              // CHANGED: same rule as the totals
              commission: { $sum: { $subtract: ["$adminCommission", { $ifNull: ["$refundedAmount", 0] }] } },
              collected: { $sum: { $subtract: ["$amount", { $ifNull: ["$refundedAmount", 0] }] } },
            },
          },
        ]),
        // new registrations per month
        User.aggregate([
          { $match: { ...USER_FILTER, createdAt: { $gte: startDate } } },
          { $group: { _id: monthOf, count: { $sum: 1 } } },
        ]),
        // users by role
        User.aggregate([{ $match: USER_FILTER }, { $group: { _id: "$role", count: { $sum: 1 } } }]),
        // verification status per role
        User.aggregate([
          { $match: { role: { $in: VERIFY_ROLES }, isDeleted: false } },
          { $group: { _id: { role: "$role", status: "$approvalStatus" }, count: { $sum: 1 } } },
        ]),
        // appointment status (unpaid holds skipped)
        Appointment.aggregate([
          { $match: { status: { $ne: APPOINTMENT_STATUS.PENDING_PAYMENT } } },
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ]),
        // blood stock: one row per group from every inventory
        BloodInventory.aggregate([
          { $unwind: "$groups" },
          { $group: { _id: "$groups.group", units: { $sum: "$groups.totalUnits" } } },
        ]),
      ])

    // verification rows have _id { role, status }
    const verificationCount = (role, status) => {
      const row = verificationRows.find((item) => item._id.role === role && item._id.status === status)
      return row ? row.count : 0
    }

    return {
      appointmentsByMonth: { labels, data: this.fillMonths(keys, appointmentRows) },
      revenueByMonth: {
        labels,
        data: this.fillMonths(keys, revenueRows, "commission"), // admin earnings
        collected: this.fillMonths(keys, revenueRows, "collected"), // total paid by patients
      },
      registrationsByMonth: { labels, data: this.fillMonths(keys, registrationRows) },
      usersByRole: {
        labels: REGISTER_ROLES.map((role) => ROLE_LABELS[role]),
        data: REGISTER_ROLES.map((role) => findCount(roleRows, role)),
      },
      verificationStatus: {
        labels: VERIFY_ROLES.map((role) => ROLE_LABELS[role]),
        pending: VERIFY_ROLES.map((role) => verificationCount(role, APPROVAL_STATUS.PENDING)),
        approved: VERIFY_ROLES.map((role) => verificationCount(role, APPROVAL_STATUS.APPROVED)),
        rejected: VERIFY_ROLES.map((role) => verificationCount(role, APPROVAL_STATUS.REJECTED)),
      },
      appointmentStatus: {
        labels: STATUS_ORDER.map((status) => STATUS_LABELS[status]),
        data: STATUS_ORDER.map((status) => findCount(statusRows, status)),
      },
      bloodStock: {
        labels: BLOOD_GROUPS,
        data: BLOOD_GROUPS.map((group) => findCount(bloodRows, group, "units")), // BLOOD_GROUPS order
      },
    }
  }

  getDashboard = async () => {
    const [stats, charts] = await Promise.all([this.getStats(), this.getCharts()])
    return { stats, charts }
  }
}

module.exports = new AdminDashboardService()
