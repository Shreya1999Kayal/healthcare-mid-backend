const Appointment = require("../../models/appointment/Appointment")
const Chamber = require("../../models/doctor/Chamber")
const Feedback = require("../../models/patient/Feedback")
const { APPOINTMENT_STATUS, QUEUE_STATUS, APPROVAL_STATUS, REVIEW_TARGETS } = require("../../utils/constants.utils.js")
const { getTodayIso } = require("../doctor/slotService")
const { APPOINTMENT_POPULATE, toAppointmentData, getNowMinutes } = require("./appointmentService")

// CHANGED: new file, doctor Dashboard (same idea as patientDashboardService)

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

// real bookings only (no unpaid holds, no cancelled)
const ACTIVE = { $in: [APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.COMPLETED] }

// CHANGED: queueStatus decides the badge on today's list
const getDashboardStatus = (appointment) => {
  if (appointment.status === APPOINTMENT_STATUS.COMPLETED || appointment.queueStatus === QUEUE_STATUS.DONE) return "completed"
  if (appointment.queueStatus === QUEUE_STATUS.IN_CONSULTATION) return "in-consultation"
  if (appointment.queueStatus === QUEUE_STATUS.CHECKED_IN) return "checked-in"
  return appointment.status // pending / confirmed
}

class DoctorDashboardService {
  // chamberId = null -> all chambers
  getDashboard = async (doctorId, chamberId) => {
    const today = getTodayIso()
    const nowMinutes = getNowMinutes()

    const base = { doctorId }
    if (chamberId) base.chamberId = chamberId

    // ---- today's list ----
    const todayDocs = await Appointment.find({ ...base, date: today, status: ACTIVE })
      .sort({ startMinutes: 1 })
      .populate(APPOINTMENT_POPULATE)

    const todayAppointments = todayDocs.map((item) => {
      const data = toAppointmentData(item)
      return {
        id: String(item._id),
        patient: data.patient ? data.patient.name : "Patient",
        time: item.time,
        reason: item.reason,
        chamberId: data.chamber ? String(data.chamber.id) : "",
        chamberName: data.chamber ? data.chamber.name : "",
        status: getDashboardStatus(item),
        startMinutes: item.startMinutes, // only for next appointment below
      }
    })

    const waiting = todayAppointments.filter((item) => item.status === "checked-in").length

    // ---- next: checked-in first, else next confirmed slot not passed ----
    const next =
      todayAppointments.find((item) => item.status === "checked-in") ||
      todayAppointments.find((item) => item.status === "confirmed" && item.startMinutes > nowMinutes) ||
      null

    // ---- total patients (distinct, completed visits) ----
    const patientIds = await Appointment.distinct("patientId", { ...base, status: APPOINTMENT_STATUS.COMPLETED })

    // ---- rating (admin-approved doctor reviews only) ----
    const reviews = await Feedback.find({
      doctorId,
      targetType: { $ne: REVIEW_TARGETS.HOSPITAL },
      status: APPROVAL_STATUS.APPROVED,
    }).select("rating")
    const sum = reviews.reduce((total, item) => total + item.rating, 0)
    const rating = reviews.length ? Math.round((sum / reviews.length) * 10) / 10 : 0

    // ---- patients by chamber ----
    const chambers = await Chamber.find({ doctorId }).populate("hospitalId", "hospitalName")
    const patientsByChamber = []
    for (const chamber of chambers) {
      const ids = await Appointment.distinct("patientId", {
        doctorId,
        chamberId: chamber._id,
        status: APPOINTMENT_STATUS.COMPLETED,
      })
      patientsByChamber.push({
        id: String(chamber._id),
        hospital: chamber.hospitalId ? chamber.hospitalId.hospitalName : chamber.clinicName,
        patients: ids.length,
      })
    }

    // ---- last 7 days (ending today) ----
    const weekly = []
    const todayDate = new Date(`${today}T00:00:00Z`)
    for (let i = 6; i >= 0; i--) {
      const day = new Date(todayDate.getTime() - i * 24 * 60 * 60 * 1000)
      const iso = day.toISOString().slice(0, 10)
      const count = await Appointment.countDocuments({ ...base, date: iso, status: ACTIVE })
      weekly.push({ day: DAY_NAMES[day.getUTCDay()], appointments: count })
    }

    // startMinutes not needed in React
    const clean = (item) => ({
      id: item.id, patient: item.patient, time: item.time, reason: item.reason,
      chamberId: item.chamberId, chamberName: item.chamberName, status: item.status,
    })

    return {
      stats: {
        today: todayAppointments.length,
        waiting,
        totalPatients: patientIds.length,
        rating,
        reviewsCount: reviews.length,
      },
      todayAppointments: todayAppointments.map(clean),
      nextAppointment: next ? clean(next) : null,
      patientsByChamber,
      weekly,
    }
  }
}

module.exports = new DoctorDashboardService()
