const mongoose = require("mongoose")
const Prescription = require("../../models/medical/Prescription")
const Appointment = require("../../models/appointment/Appointment") // CHANGED: follow-ups set in Consultations are saved here
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, NOTIFICATION_TYPES, FOLLOW_UP_STATUS, APPOINTMENT_STATUS } = require("../../utils/constants.utils.js") // CHANGED: + APPOINTMENT_STATUS
const { PRESCRIPTION_POPULATE, toPrescriptionData } = require("../../services/medical/prescriptionService")
const { APPOINTMENT_POPULATE, toAppointmentData } = require("../../services/appointment/appointmentService") // CHANGED
const { createNotification, getDoctorName } = require("../../services/common/notificationService")
const { getTodayIso } = require("../../services/doctor/slotService")

// Doctor Follow-ups (req.doctor comes from loadDoctor)
// CHANGED: a follow-up = a prescription with a followUpDate,
// OR a completed visit with a followUpDate in its notes and no prescription yet

const HAS_DATE = { $nin: ["", null] } // CHANGED: used in every follow-up query

// One card (same names as React DoctorFollowUp)
const toFollowUpItem = (prescription) => {
  const data = toPrescriptionData(prescription)
  return {
    id: data.id,
    patientId: data.patient ? String(data.patient.id) : "",
    patient: data.patient ? data.patient.name : "Patient",
    chamberId: data.chamber ? String(data.chamber.id) : "",
    chamberName: data.chamber ? data.chamber.name : "Chamber",
    dueDate: data.followUpDate,
    reason: data.diagnosis,
    lastVisit: data.visitDate,
    status: prescription.followUpStatus || FOLLOW_UP_STATUS.DUE,
  }
}

// CHANGED: new - same card, but made from the consultation notes
const toAppointmentFollowUpItem = (appointment) => {
  const data = toAppointmentData(appointment)
  return {
    id: data.id,
    patientId: data.patient ? String(data.patient.id) : "",
    patient: data.patient ? data.patient.name : "Patient",
    chamberId: data.chamber ? String(data.chamber.id) : "",
    chamberName: data.chamber ? data.chamber.name : "Chamber",
    dueDate: appointment.consultation.followUpDate,
    reason: appointment.consultation.diagnosis,
    lastVisit: data.date,
    status: appointment.consultation.followUpStatus || FOLLOW_UP_STATUS.DUE,
  }
}

// CHANGED: looks in prescriptions first, then in completed visits
// returns { record, isVisit, status } or null
const findMyFollowUp = async (req) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return null

  const prescription = await Prescription.findOne({
    _id: req.params.id,
    doctorId: req.doctor._id,
    followUpDate: HAS_DATE,
  })
  if (prescription) {
    return { record: prescription, isVisit: false, status: prescription.followUpStatus }
  }

  const appointment = await Appointment.findOne({
    _id: req.params.id,
    doctorId: req.doctor._id,
    status: APPOINTMENT_STATUS.COMPLETED,
    "consultation.followUpDate": HAS_DATE,
  })
  if (!appointment) return null

  // prescription was written after the page opened -> its own card is used now
  const written = await Prescription.exists({ appointmentId: appointment._id })
  if (written) return null

  return { record: appointment, isVisit: true, status: appointment.consultation.followUpStatus }
}

// CHANGED: saves on the right record, then sends back the card + doctor name
const saveFollowUp = async ({ record, isVisit }, status, dueDate) => {
  if (isVisit) {
    record.consultation.followUpStatus = status
    if (dueDate) record.consultation.followUpDate = dueDate
    await record.save()

    const saved = await Appointment.findById(record._id).populate(APPOINTMENT_POPULATE)
    return { followUp: toAppointmentFollowUpItem(saved), doctorName: getDoctorName(saved) }
  }

  record.followUpStatus = status
  if (dueDate) record.followUpDate = dueDate
  await record.save()

  const saved = await Prescription.findById(record._id).populate(PRESCRIPTION_POPULATE)
  return { followUp: toFollowUpItem(saved), doctorName: getDoctorName(saved) }
}

class DoctorFollowUpController {
  // ================= LIST =================
  getFollowUps = async (req, res) => {
    const prescriptions = await Prescription.find({
      doctorId: req.doctor._id,
      followUpDate: HAS_DATE,
    })
      .populate(PRESCRIPTION_POPULATE)
      .sort({ followUpDate: 1 })

    // CHANGED: visits that already have a prescription are skipped, so no card shows twice
    const writtenIds = await Prescription.find({ doctorId: req.doctor._id }).distinct("appointmentId")
    const appointments = await Appointment.find({
      doctorId: req.doctor._id,
      status: APPOINTMENT_STATUS.COMPLETED,
      "consultation.followUpDate": HAS_DATE,
      _id: { $nin: writtenIds },
    }).populate(APPOINTMENT_POPULATE)

    // patientId is null when the patient account is removed
    const fromPrescriptions = prescriptions.filter((item) => item.patientId).map(toFollowUpItem)
    const fromVisits = appointments.filter((item) => item.patientId).map(toAppointmentFollowUpItem) // CHANGED

    return sendSuccess(res, STATUS.OK, "Follow-ups fetched successfully.", {
      followUps: [...fromPrescriptions, ...fromVisits], // CHANGED: React sorts by date
      today: getTodayIso(), // React uses this, not a fixed date
    })
  }

  // ================= SEND REMINDER =================
  remind = async (req, res) => {
    const found = await findMyFollowUp(req) // CHANGED
    if (!found) {
      return sendError(res, STATUS.NOT_FOUND, "Follow-up not found.")
    }
    if (found.status === FOLLOW_UP_STATUS.DONE) {
      return sendError(res, STATUS.BAD_REQUEST, "This follow-up is already done.")
    }

    const { followUp, doctorName } = await saveFollowUp(found, FOLLOW_UP_STATUS.REMINDED) // CHANGED

    await createNotification({
      userId: found.record.patientId,
      role: ROLES.PATIENT,
      type: NOTIFICATION_TYPES.FOLLOW_UP,
      message: `Reminder: ${doctorName} asked you to come back on ${followUp.dueDate}.`,
      link: "followUps",
    })

    return sendSuccess(res, STATUS.OK, "Reminder sent.", { followUp })
  }

  // ================= RESCHEDULE =================
  reschedule = async (req, res) => {
    const { dueDate } = req.body
    if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      return sendError(res, STATUS.BAD_REQUEST, "Pick a valid date.")
    }
    if (dueDate < getTodayIso()) {
      return sendError(res, STATUS.BAD_REQUEST, "Follow-up date can't be in the past.")
    }

    const found = await findMyFollowUp(req) // CHANGED
    if (!found) {
      return sendError(res, STATUS.NOT_FOUND, "Follow-up not found.")
    }

    const { followUp, doctorName } = await saveFollowUp(found, FOLLOW_UP_STATUS.DUE, dueDate) // CHANGED

    await createNotification({
      userId: found.record.patientId,
      role: ROLES.PATIENT,
      type: NOTIFICATION_TYPES.FOLLOW_UP,
      message: `${doctorName} moved your follow-up to ${dueDate}.`,
      link: "followUps",
    })

    return sendSuccess(res, STATUS.OK, "Follow-up rescheduled.", { followUp })
  }

  // ================= MARK DONE =================
  markDone = async (req, res) => {
    const found = await findMyFollowUp(req) // CHANGED
    if (!found) {
      return sendError(res, STATUS.NOT_FOUND, "Follow-up not found.")
    }

    // CHANGED: a second click must not notify again
    if (found.status === FOLLOW_UP_STATUS.DONE) {
      return sendError(res, STATUS.BAD_REQUEST, "This follow-up is already done.")
    }

    const { followUp, doctorName } = await saveFollowUp(found, FOLLOW_UP_STATUS.DONE) // CHANGED: + doctorName

    // CHANGED: tell the patient
    await createNotification({
      userId: found.record.patientId,
      role: ROLES.PATIENT,
      type: NOTIFICATION_TYPES.FOLLOW_UP,
      message: `${doctorName} marked your follow-up as done.`,
      link: "followUps",
    })

    return sendSuccess(res, STATUS.OK, "Follow-up marked as done.", { followUp })
  }
}

module.exports = new DoctorFollowUpController()
