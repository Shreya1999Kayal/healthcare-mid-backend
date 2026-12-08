const Appointment = require("../../models/appointment/Appointment")
const { APPOINTMENT_STATUS, QUEUE_STATUS, DEFAULT_CONSULT_MINUTES } = require("../../utils/constants.utils.js")
const { APPOINTMENT_POPULATE, toAppointmentData } = require("../appointment/appointmentService")
const { getTodayIso } = require("./slotService")

// CHANGED: new file, shared queue helpers

// Place in line: skipped patients get a bigger number, others keep booking order
const getOrder = (appointment) => appointment.queueOrder ?? appointment.startMinutes

// Old bookings have no queueStatus saved yet -> treat as waiting
const getQueueStatus = (appointment) => appointment.queueStatus || QUEUE_STATUS.WAITING

// What React gets for one row
const toQueueData = (appointment, token) => {
  const data = toAppointmentData(appointment)
  return {
    id: data.id,
    token, // 1, 2, 3... per chamber, in booking order
    order: getOrder(appointment),
    patientName: data.patient ? data.patient.name : "Patient",
    patientEmail: data.patient ? data.patient.email : "",
    reason: data.reason,
    time: data.time,
    chamberId: data.chamber ? String(data.chamber.id) : "",
    chamberName: data.chamber ? data.chamber.name : "Chamber",
    // completed from Appointments page also counts as done here
    status: appointment.status === APPOINTMENT_STATUS.COMPLETED ? QUEUE_STATUS.DONE : getQueueStatus(appointment),
  }
}

// Today's confirmed + completed appointments of this doctor -> queue + average minutes
const buildQueue = async (doctorId) => {
  const appointments = await Appointment.find({
    doctorId,
    date: getTodayIso(),
    status: { $in: [APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.COMPLETED] },
  })
    .populate(APPOINTMENT_POPULATE)
    .sort({ startMinutes: 1 })

  const tokens = {}
  const queue = appointments.map((appointment) => {
    const key = String(appointment.chamberId ? appointment.chamberId._id : "")
    tokens[key] = (tokens[key] || 0) + 1
    return toQueueData(appointment, tokens[key])
  })

  // average of (done - called) for patients seen today
  const timed = appointments.filter((appointment) => appointment.calledAt && appointment.doneAt)
  const avgMinutes = timed.length
    ? Math.max(
        1,
        Math.round(
          timed.reduce((total, appointment) => total + (appointment.doneAt - appointment.calledAt), 0) /
            timed.length /
            60000,
        ),
      )
    : DEFAULT_CONSULT_MINUTES

  return { queue, avgMinutes }
}

// Patient leaves the room -> queue done + appointment completed
const finishAppointment = async (appointment) => {
  appointment.queueStatus = QUEUE_STATUS.DONE
  appointment.doneAt = new Date()
  appointment.status = APPOINTMENT_STATUS.COMPLETED
  await appointment.save()
}

module.exports = { getOrder, getQueueStatus, buildQueue, finishAppointment }