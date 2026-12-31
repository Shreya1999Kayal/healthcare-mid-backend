const mongoose = require("mongoose")
const Appointment = require("../../models/appointment/Appointment")
const Patient = require("../../models/patient/Patient")
const User = require("../../models/user/User")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, APPOINTMENT_STATUS, QUEUE_STATUS } = require("../../utils/constants.utils.js")
const { APPOINTMENT_POPULATE, toAppointmentData } = require("../../services/appointment/appointmentService")
const { getTodayIso } = require("../../services/doctor/slotService")
const { getQueueStatus, finishAppointment } = require("../../services/doctor/queueService")

// CHANGED: new file, doctor Consultations (req.doctor comes from loadDoctor)
// Uses the same bookings as Queue: Start = patient goes inside, Complete = Queue "Done"

// queue status -> badge text React already has (waiting shows as "Confirmed")
const toBadgeStatus = (appointment) => {
  const queueStatus = getQueueStatus(appointment)
  if (queueStatus === QUEUE_STATUS.IN_CONSULTATION) return "in-consultation"
  if (queueStatus === QUEUE_STATUS.CHECKED_IN) return "checked-in"
  return "confirmed"
}

// patient inside first, then checked in, then not arrived
const BADGE_ORDER = { "in-consultation": 0, "checked-in": 1, confirmed: 2 }

// One row in "Today's patients"
const toConsultationItem = (appointment) => {
  const data = toAppointmentData(appointment)
  return {
    id: data.id,
    patientId: data.patient ? data.patient.id : "",
    patientName: data.patient ? data.patient.name : "Patient",
    reason: data.reason,
    date: data.date,
    time: data.time,
    chamberId: data.chamber ? String(data.chamber.id) : "",
    chamberName: data.chamber ? data.chamber.name : "Chamber",
    status: toBadgeStatus(appointment),
  }
}

// One row in "Past consultations"
const toPastConsultation = (appointment) => {
  const data = toAppointmentData(appointment)
  return {
    id: data.id,
    date: data.date,
    patientName: data.patient ? data.patient.name : "Patient",
    chamberId: data.chamber ? String(data.chamber.id) : "",
    chamberName: data.chamber ? data.chamber.name : "Chamber",
    symptoms: appointment.consultation?.symptoms || "",
    diagnosis: appointment.consultation?.diagnosis || "",
    testsAdvised: appointment.consultation?.testsAdvised || [],
    followUpDate: appointment.consultation?.followUpDate || "",
  }
}

// Only this doctor's confirmed booking for today
const findTodayAppointment = (req, id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) return null
  return Appointment.findOne({
    _id: id,
    doctorId: req.doctor._id,
    date: getTodayIso(),
    status: APPOINTMENT_STATUS.CONFIRMED,
  })
}

class DoctorConsultationController {
  // ================= TODAY'S PATIENTS =================
  getToday = async (req, res) => {
    const appointments = await Appointment.find({
      doctorId: req.doctor._id,
      date: getTodayIso(),
      status: APPOINTMENT_STATUS.CONFIRMED, // completed ones leave the list
    })
      .populate(APPOINTMENT_POPULATE)
      .sort({ startMinutes: 1 })

    const patients = appointments
      .filter((appointment) => appointment.patientId) // patient account removed
      .map(toConsultationItem)
      .sort((a, b) => BADGE_ORDER[a.status] - BADGE_ORDER[b.status])

    return sendSuccess(res, STATUS.OK, "Today's patients fetched successfully.", { patients })
  }

  // ================= PAST CONSULTATIONS =================
  getPast = async (req, res) => {
    const appointments = await Appointment.find({
      doctorId: req.doctor._id,
      status: APPOINTMENT_STATUS.COMPLETED,
      "consultation.symptoms": { $nin: ["", null] }, // only visits with notes
    })
      .populate(APPOINTMENT_POPULATE)
      .sort({ date: -1, startMinutes: -1 })
      .limit(50)

    return sendSuccess(res, STATUS.OK, "Past consultations fetched successfully.", {
      consultations: appointments.map(toPastConsultation),
    })
  }

  // ================= ONE PATIENT (right side) =================
  getDetail = async (req, res) => {
    const { id } = req.params
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, STATUS.NOT_FOUND, "Appointment not found.")
    }

    const appointment = await Appointment.findOne({ _id: id, doctorId: req.doctor._id }).populate(APPOINTMENT_POPULATE)
    if (!appointment || !appointment.patientId) {
      return sendError(res, STATUS.NOT_FOUND, "Appointment not found.")
    }

    const patientId = appointment.patientId._id

    // name / email / phone from User, age / gender / blood group from Patient profile
    const user = await User.findById(patientId).select("name email phone")
    // CHANGED: + profilePhoto
    const profile = await Patient.findOne({ userId: patientId }).select("age gender bloodGroup profilePhoto")

    // this patient's earlier completed visits with THIS doctor
    const visits = await Appointment.find({
      doctorId: req.doctor._id,
      patientId,
      status: APPOINTMENT_STATUS.COMPLETED,
      _id: { $ne: appointment._id },
    }).sort({ date: -1, startMinutes: -1 })

    return sendSuccess(res, STATUS.OK, "Consultation fetched successfully.", {
      appointment: toConsultationItem(appointment),
      patient: {
        id: patientId,
        name: user ? user.name : "Patient",
        email: user ? user.email : "",
        phone: user ? user.phone || "" : "",
        age: profile ? profile.age : null,
        gender: profile ? profile.gender : "",
        bloodGroup: profile ? profile.bloodGroup : "",
        photo: profile?.profilePhoto?.url || "", // CHANGED: only the link, "" = no photo
      },
      pastVisits: visits.map((visit) => ({
        id: visit._id,
        date: visit.date,
        reason: visit.reason,
        symptoms: visit.consultation?.symptoms || "",
        diagnosis: visit.consultation?.diagnosis || "",
      })),
    })
  }

  // ================= START (patient goes inside) =================
  start = async (req, res) => {
    const appointment = await findTodayAppointment(req, req.params.id)
    if (!appointment) {
      return sendError(res, STATUS.NOT_FOUND, "Patient not found in today's list.")
    }

    const queueStatus = getQueueStatus(appointment)
    if (queueStatus === QUEUE_STATUS.IN_CONSULTATION) {
      return sendError(res, STATUS.BAD_REQUEST, "This consultation has already started.")
    }

    // one patient inside per chamber (same rule as Queue)
    const inside = await Appointment.findOne({
      doctorId: req.doctor._id,
      chamberId: appointment.chamberId,
      date: appointment.date,
      status: APPOINTMENT_STATUS.CONFIRMED,
      queueStatus: QUEUE_STATUS.IN_CONSULTATION,
    })
    if (inside) {
      return sendError(res, STATUS.BAD_REQUEST, "Finish the patient already inside this chamber first.")
    }

    appointment.queueStatus = QUEUE_STATUS.IN_CONSULTATION
    if (!appointment.checkedInAt) appointment.checkedInAt = new Date()
    appointment.calledAt = new Date()
    await appointment.save()

    return sendSuccess(res, STATUS.OK, "Consultation started.")
  }

  // ================= COMPLETE (save notes + finish) =================
  complete = async (req, res) => {
    const { symptoms, observations, notes, diagnosis, testsAdvised, followUpDate } = req.body

    if (!symptoms || !symptoms.trim()) {
      return sendError(res, STATUS.BAD_REQUEST, "Symptoms are required.")
    }
    if (!diagnosis || !diagnosis.trim()) {
      return sendError(res, STATUS.BAD_REQUEST, "Diagnosis is required.")
    }

    const appointment = await findTodayAppointment(req, req.params.id)
    if (!appointment) {
      return sendError(res, STATUS.NOT_FOUND, "Patient not found in today's list.")
    }
    if (getQueueStatus(appointment) !== QUEUE_STATUS.IN_CONSULTATION) {
      return sendError(res, STATUS.BAD_REQUEST, "Start the consultation first.")
    }
    if (followUpDate && followUpDate < appointment.date) {
      return sendError(res, STATUS.BAD_REQUEST, "Follow-up date can't be before the visit date.")
    }

    appointment.consultation = {
      symptoms,
      observations: observations || "",
      notes: notes || "",
      diagnosis,
      testsAdvised: Array.isArray(testsAdvised) ? testsAdvised : [],
      followUpDate: followUpDate || "",
    }

    // same as Queue "Done": queue done + appointment completed (prescription can be written after this)
    await finishAppointment(appointment)

    return sendSuccess(res, STATUS.OK, "Consultation completed.")
  }
}

module.exports = new DoctorConsultationController()