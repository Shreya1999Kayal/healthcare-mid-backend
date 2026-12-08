const mongoose = require("mongoose")
const Prescription = require("../../models/medical/Prescription")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, NOTIFICATION_TYPES, FOLLOW_UP_STATUS } = require("../../utils/constants.utils.js")
const { PRESCRIPTION_POPULATE, toPrescriptionData } = require("../../services/medical/prescriptionService")
const { createNotification, getDoctorName } = require("../../services/common/notificationService")
const { getTodayIso } = require("../../services/doctor/slotService")

// CHANGED: new file, doctor Follow-ups (req.doctor comes from loadDoctor)
// A follow-up = a prescription of this doctor that has a followUpDate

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

// Only this doctor's prescription that has a follow-up
const findMyFollowUp = (req) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return null
  return Prescription.findOne({
    _id: req.params.id,
    doctorId: req.doctor._id,
    followUpDate: { $ne: "" },
  })
}

// Save, then send back the populated card
const saveAndLoad = async (prescription) => {
  await prescription.save()
  return Prescription.findById(prescription._id).populate(PRESCRIPTION_POPULATE)
}

class DoctorFollowUpController {
  // ================= LIST =================
  getFollowUps = async (req, res) => {
    const prescriptions = await Prescription.find({
      doctorId: req.doctor._id,
      followUpDate: { $ne: "" },
    })
      .populate(PRESCRIPTION_POPULATE)
      .sort({ followUpDate: 1 })

    const followUps = prescriptions
      .filter((prescription) => prescription.patientId) // patient account removed
      .map(toFollowUpItem)

    return sendSuccess(res, STATUS.OK, "Follow-ups fetched successfully.", {
      followUps,
      today: getTodayIso(), // React uses this, not a fixed date
    })
  }

  // ================= SEND REMINDER =================
  remind = async (req, res) => {
    const prescription = await findMyFollowUp(req)
    if (!prescription) {
      return sendError(res, STATUS.NOT_FOUND, "Follow-up not found.")
    }
    if (prescription.followUpStatus === FOLLOW_UP_STATUS.DONE) {
      return sendError(res, STATUS.BAD_REQUEST, "This follow-up is already done.")
    }

    prescription.followUpStatus = FOLLOW_UP_STATUS.REMINDED
    const saved = await saveAndLoad(prescription)

    await createNotification({
      userId: prescription.patientId,
      role: ROLES.PATIENT,
      type: NOTIFICATION_TYPES.FOLLOW_UP,
      message: `Reminder: ${getDoctorName(saved)} asked you to come back on ${saved.followUpDate}.`,
      link: "followUps",
    })

    return sendSuccess(res, STATUS.OK, "Reminder sent.", { followUp: toFollowUpItem(saved) })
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

    const prescription = await findMyFollowUp(req)
    if (!prescription) {
      return sendError(res, STATUS.NOT_FOUND, "Follow-up not found.")
    }

    prescription.followUpDate = dueDate // patient Follow-ups page reads this same field
    prescription.followUpStatus = FOLLOW_UP_STATUS.DUE
    const saved = await saveAndLoad(prescription)

    await createNotification({
      userId: prescription.patientId,
      role: ROLES.PATIENT,
      type: NOTIFICATION_TYPES.FOLLOW_UP,
      message: `${getDoctorName(saved)} moved your follow-up to ${dueDate}.`,
      link: "followUps",
    })

    return sendSuccess(res, STATUS.OK, "Follow-up rescheduled.", { followUp: toFollowUpItem(saved) })
  }

  // ================= MARK DONE =================
  markDone = async (req, res) => {
    const prescription = await findMyFollowUp(req)
    if (!prescription) {
      return sendError(res, STATUS.NOT_FOUND, "Follow-up not found.")
    }

    prescription.followUpStatus = FOLLOW_UP_STATUS.DONE
    const saved = await saveAndLoad(prescription)

    return sendSuccess(res, STATUS.OK, "Follow-up marked as done.", { followUp: toFollowUpItem(saved) })
  }
}

module.exports = new DoctorFollowUpController()
