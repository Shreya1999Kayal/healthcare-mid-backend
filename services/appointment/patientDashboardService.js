const Appointment = require("../../models/appointment/Appointment")
const { APPOINTMENT_STATUS } = require("../../utils/constants.utils.js")
const { getTodayIso } = require("../doctor/slotService")
const {
  APPOINTMENT_POPULATE,
  toAppointmentData,
  getNowMinutes, // CHANGED: current minutes in India time, to skip today's passed slots
} = require("./appointmentService")

// CHANGED: new file, patient Dashboard reads counts from the same bookings as My Appointments

// CHANGED: unpaid holds are not real bookings, skip them in counts and lists
const NOT_HOLD = { $ne: APPOINTMENT_STATUS.PENDING_PAYMENT }

class PatientDashboardService {
  getDashboard = async (patientId) => {
    const today = getTodayIso() // "2026-12-05", same date text the Appointment model stores
    const nowMinutes = getNowMinutes() // CHANGED: e.g. 11:40 PM -> 1420

    // CHANGED: one shared "still to come" rule for the upcoming count + next appointment
    // later date OR today with a slot time not passed yet
    const upcomingFilter = {
      patientId,
      status: { $in: [APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.CONFIRMED] },
      $or: [
        { date: { $gt: today } },
        { date: today, startMinutes: { $gt: nowMinutes } },
      ],
    }

    // ---- counts ----
    const total = await Appointment.countDocuments({ patientId, status: NOT_HOLD }) // CHANGED

    const upcoming = await Appointment.countDocuments(upcomingFilter) // CHANGED: uses the shared rule

    const completed = await Appointment.countDocuments({
      patientId,
      status: APPOINTMENT_STATUS.COMPLETED,
    })

    const cancelled = await Appointment.countDocuments({
      patientId,
      status: APPOINTMENT_STATUS.CANCELLED,
    })

    // ---- next appointment (closest upcoming one) ----
    const nextAppointment = await Appointment.findOne(upcomingFilter) // CHANGED: uses the shared rule
      .sort({ date: 1, startMinutes: 1 })
      .populate(APPOINTMENT_POPULATE)

    // ---- last 5 appointments ----
    const recentAppointments = await Appointment.find({ patientId, status: NOT_HOLD }) // CHANGED
      .sort({ createdAt: -1 })
      .limit(5)
      .populate(APPOINTMENT_POPULATE)

    return {
      stats: { total, upcoming, completed, cancelled },
      nextAppointment: nextAppointment ? toAppointmentData(nextAppointment) : null,
      recentAppointments: recentAppointments.map(toAppointmentData),
    }
  }
}

module.exports = new PatientDashboardService()
