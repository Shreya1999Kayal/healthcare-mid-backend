const mongoose = require("mongoose")
const Appointment = require("../../models/appointment/Appointment")
const Chamber = require("../../models/doctor/Chamber")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, APPOINTMENT_STATUS, QUEUE_STATUS } = require("../../utils/constants.utils.js")
const { getTodayIso } = require("../../services/doctor/slotService")
// CHANGED: finishAppointment removed - only "Complete consultation" finishes a visit
const { getOrder, getQueueStatus, buildQueue } = require("../../services/doctor/queueService")

// CHANGED: new file, doctor Queue (req.doctor comes from loadDoctor)

// Only this doctor's confirmed appointment for today
const findQueueAppointment = (req, id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) return null
  return Appointment.findOne({
    _id: id,
    doctorId: req.doctor._id,
    date: getTodayIso(),
    status: APPOINTMENT_STATUS.CONFIRMED,
  })
}

class DoctorQueueController {
  // ================= TODAY'S QUEUE =================
  getQueue = async (req, res) => {
    const data = await buildQueue(req.doctor._id)
    return sendSuccess(res, STATUS.OK, "Queue fetched successfully.", data)
  }

  // ================= CHECK IN =================
  checkIn = async (req, res) => {
    const appointment = await findQueueAppointment(req, req.params.id)
    if (!appointment) {
      return sendError(res, STATUS.NOT_FOUND, "Patient not found in today's queue.")
    }
    if (getQueueStatus(appointment) !== QUEUE_STATUS.WAITING) {
      return sendError(res, STATUS.BAD_REQUEST, "Only a waiting patient can be checked in.")
    }

    appointment.queueStatus = QUEUE_STATUS.CHECKED_IN
    appointment.checkedInAt = new Date()
    await appointment.save()

    return sendSuccess(res, STATUS.OK, "Patient checked in.", await buildQueue(req.doctor._id))
  }

  // ================= SKIP (send to the end of the line) =================
  skip = async (req, res) => {
    const appointment = await findQueueAppointment(req, req.params.id)
    if (!appointment) {
      return sendError(res, STATUS.NOT_FOUND, "Patient not found in today's queue.")
    }

    const queueStatus = getQueueStatus(appointment)
    if (queueStatus !== QUEUE_STATUS.WAITING && queueStatus !== QUEUE_STATUS.CHECKED_IN) {
      return sendError(res, STATUS.BAD_REQUEST, "Only a patient in line can be skipped.")
    }

    const sameChamber = await Appointment.find({
      doctorId: req.doctor._id,
      chamberId: appointment.chamberId,
      date: appointment.date,
      status: APPOINTMENT_STATUS.CONFIRMED,
    })
    const lastOrder = Math.max(...sameChamber.map(getOrder))

    appointment.queueOrder = lastOrder + 1
    await appointment.save()

    return sendSuccess(res, STATUS.OK, "Patient moved to the end of the line.", await buildQueue(req.doctor._id))
  }

  // ================= CALL NEXT (one chamber) =================
  callNext = async (req, res) => {
    const { chamberId } = req.params
    if (!mongoose.Types.ObjectId.isValid(chamberId)) {
      return sendError(res, STATUS.NOT_FOUND, "Chamber not found.")
    }
    const chamber = await Chamber.findOne({ _id: chamberId, doctorId: req.doctor._id })
    if (!chamber) {
      return sendError(res, STATUS.NOT_FOUND, "Chamber not found.")
    }

    const base = {
      doctorId: req.doctor._id,
      chamberId: chamber._id,
      date: getTodayIso(),
      status: APPOINTMENT_STATUS.CONFIRMED,
    }

    // CHANGED: don't finish the patient inside, their notes must be saved first
    const current = await Appointment.findOne({ ...base, queueStatus: QUEUE_STATUS.IN_CONSULTATION })
    if (current) {
      return sendError(res, STATUS.BAD_REQUEST, "Write notes and complete the current consultation first.")
    }

    // checked in first, then not arrived, each in line order
    // (null = old bookings saved before queueStatus existed)
    const line = await Appointment.find({
      ...base,
      queueStatus: { $in: [QUEUE_STATUS.CHECKED_IN, QUEUE_STATUS.WAITING, null] },
    })
    const next = line.sort((a, b) => {
      const aChecked = getQueueStatus(a) === QUEUE_STATUS.CHECKED_IN ? 0 : 1
      const bChecked = getQueueStatus(b) === QUEUE_STATUS.CHECKED_IN ? 0 : 1
      return aChecked - bChecked || getOrder(a) - getOrder(b)
    })[0]

    // CHANGED: only "next" is checked now
    if (!next) {
      return sendError(res, STATUS.BAD_REQUEST, "Nobody is waiting in this chamber.")
    }

    next.queueStatus = QUEUE_STATUS.IN_CONSULTATION
    next.calledAt = new Date()
    await next.save()

    return sendSuccess(res, STATUS.OK, "Next patient called.", await buildQueue(req.doctor._id))
  }
}

module.exports = new DoctorQueueController()