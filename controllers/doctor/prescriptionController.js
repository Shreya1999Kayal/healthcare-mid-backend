const mongoose = require("mongoose")
const Appointment = require("../../models/appointment/Appointment")
const Prescription = require("../../models/medical/Prescription")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const {
  STATUS,
  APPOINTMENT_STATUS,
  ROLES, // CHANGED: notification role
  NOTIFICATION_TYPES, // CHANGED
  FOLLOW_UP_STATUS, // CHANGED: doctor Follow-ups
} = require("../../utils/constants.utils.js")
const { createNotification, getDoctorName } = require("../../services/common/notificationService") // CHANGED: in-app notifications
const { PRESCRIPTION_POPULATE, toPrescriptionData } = require("../../services/medical/prescriptionService")
const { APPOINTMENT_POPULATE, toAppointmentData } = require("../../services/appointment/appointmentService") // CHANGED: pending visits list

// CHANGED: new file, doctor writes / sees / edits prescriptions (req.doctor comes from loadDoctor). No delete.

class DoctorPrescriptionController {
  // ================= CREATE =================
  createPrescription = async (req, res) => {
    const { appointmentId, diagnosis, medicines, advice, followUpDate } = req.body

    // 1. only this doctor's appointment
    const appointment = await Appointment.findOne({ _id: appointmentId, doctorId: req.doctor._id })
    if (!appointment) {
      return sendError(res, STATUS.NOT_FOUND, "Appointment not found.")
    }

    // 2. visit must be completed
    if (appointment.status !== APPOINTMENT_STATUS.COMPLETED) {
      return sendError(res, STATUS.BAD_REQUEST, "Mark the appointment as completed first.")
    }

    // 3. one prescription per appointment
    const already = await Prescription.findOne({ appointmentId: appointment._id })
    if (already) {
      return sendError(res, STATUS.CONFLICT, "Prescription already written for this appointment.")
    }

    // 4. follow-up can't be before the visit
    if (followUpDate && followUpDate < appointment.date) {
      return sendError(res, STATUS.BAD_REQUEST, "Follow-up date can't be before the visit date.")
    }

    // 5. ids come from the appointment, not from req.body
    // CHANGED: same date as in the notes -> keep its status, so a "done" follow-up doesn't become "due" again
    const visitNotes = appointment.consultation
    const followUpStatus =
      followUpDate && visitNotes?.followUpDate === followUpDate ? visitNotes.followUpStatus : FOLLOW_UP_STATUS.DUE

    const prescription = await Prescription.create({
      appointmentId: appointment._id,
      doctorId: req.doctor._id,
      patientId: appointment.patientId,
      chamberId: appointment.chamberId,
      diagnosis,
      medicines,
      advice,
      followUpDate,
      followUpStatus, // CHANGED
    })

    const saved = await Prescription.findById(prescription._id).populate(PRESCRIPTION_POPULATE)

    // CHANGED: prescription added -> notify patient
    await createNotification({
      userId: appointment.patientId,
      role: ROLES.PATIENT,
      type: NOTIFICATION_TYPES.PRESCRIPTION,
      message: `${getDoctorName(saved)} added a prescription for your visit on ${appointment.date}.`,
      link: "prescriptions",
    })

    // CHANGED: follow-up date set -> second notification
    if (followUpDate) {
      await createNotification({
        userId: appointment.patientId,
        role: ROLES.PATIENT,
        type: NOTIFICATION_TYPES.FOLLOW_UP,
        message: `${getDoctorName(saved)} asked you to come back on ${followUpDate}.`,
        link: "followUps",
      })
    }

    return sendSuccess(res, STATUS.CREATED, "Prescription saved successfully.", {
      prescription: toPrescriptionData(saved),
    })
  }
    // ================= VISITS WITHOUT PRESCRIPTION =================
  // CHANGED: completed visits of this doctor that have no prescription yet (form dropdown)
  getPendingVisits = async (req, res) => {
    const doneIds = await Prescription.find({ doctorId: req.doctor._id }).distinct("appointmentId")

    const appointments = await Appointment.find({
      doctorId: req.doctor._id,
      status: APPOINTMENT_STATUS.COMPLETED,
      _id: { $nin: doneIds },
    })
      .populate(APPOINTMENT_POPULATE)
      .sort({ date: -1, startMinutes: -1 })
      .limit(50)

    const visits = appointments
      .filter((appointment) => appointment.patientId) // patient account removed
      .map((appointment) => {
        const data = toAppointmentData(appointment)
        return {
          id: data.id,
          date: data.date,
          time: data.time,
          patientName: data.patient ? data.patient.name : "Patient",
          chamberName: data.chamber ? data.chamber.name : "Chamber",
          // CHANGED: filled from the consultation notes so the doctor doesn't type them again
          diagnosis: appointment.consultation?.diagnosis || "",
          followUpDate: appointment.consultation?.followUpDate || "",
        }
      })

    return sendSuccess(res, STATUS.OK, "Pending visits fetched successfully.", { visits })
  }

  // ================= LIST =================
  // ?patientId= &chamberId= (both optional)
  getDoctorPrescriptions = async (req, res) => {
    const { patientId, chamberId } = req.query
    const filter = { doctorId: req.doctor._id }

    if (patientId && mongoose.Types.ObjectId.isValid(patientId)) filter.patientId = patientId
    if (chamberId && mongoose.Types.ObjectId.isValid(chamberId)) filter.chamberId = chamberId

    const prescriptions = await Prescription.find(filter).populate(PRESCRIPTION_POPULATE).sort({ createdAt: -1 })

    return sendSuccess(res, STATUS.OK, "Prescriptions fetched successfully.", {
      prescriptions: prescriptions.map(toPrescriptionData),
    })
  }

  // ================= GET ONE =================
  getDoctorPrescription = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, STATUS.NOT_FOUND, "Prescription not found.")
    }

    const prescription = await Prescription.findOne({ _id: req.params.id, doctorId: req.doctor._id }).populate(
      PRESCRIPTION_POPULATE,
    )
    if (!prescription) {
      return sendError(res, STATUS.NOT_FOUND, "Prescription not found.")
    }

    return sendSuccess(res, STATUS.OK, "Prescription fetched successfully.", {
      prescription: toPrescriptionData(prescription),
    })
  }

  // ================= UPDATE =================
  updatePrescription = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, STATUS.NOT_FOUND, "Prescription not found.")
    }

    // only this doctor's prescription
    const prescription = await Prescription.findOne({ _id: req.params.id, doctorId: req.doctor._id })
    if (!prescription) {
      return sendError(res, STATUS.NOT_FOUND, "Prescription not found.")
    }

    const { diagnosis, medicines, advice, followUpDate } = req.body

    // follow-up can't be before the visit
    const appointment = await Appointment.findById(prescription.appointmentId).select("date")
    if (followUpDate && appointment && followUpDate < appointment.date) {
      return sendError(res, STATUS.BAD_REQUEST, "Follow-up date can't be before the visit date.")
    }

    prescription.diagnosis = diagnosis
    prescription.medicines = medicines
    prescription.advice = advice
    // CHANGED: new follow-up date -> card goes back to "due"
    if (followUpDate !== prescription.followUpDate) {
      prescription.followUpStatus = FOLLOW_UP_STATUS.DUE
    }
    prescription.followUpDate = followUpDate
    await prescription.save()

    const saved = await Prescription.findById(prescription._id).populate(PRESCRIPTION_POPULATE)
    return sendSuccess(res, STATUS.OK, "Prescription updated successfully.", {
      prescription: toPrescriptionData(saved),
    })
  }
}

module.exports = new DoctorPrescriptionController()
