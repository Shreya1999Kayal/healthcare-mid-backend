const mongoose = require("mongoose")
const Prescription = require("../../models/medical/Prescription")
const Appointment = require("../../models/appointment/Appointment") // CHANGED: to check if follow-up is booked
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, APPOINTMENT_STATUS, FOLLOW_UP_STATUS } = require("../../utils/constants.utils.js") // CHANGED: + FOLLOW_UP_STATUS
const { APPOINTMENT_POPULATE, toAppointmentData } = require("../../services/appointment/appointmentService") // CHANGED
const { PRESCRIPTION_POPULATE, toPrescriptionData } = require("../../services/medical/prescriptionService")

// CHANGED: new file, patient sees own prescriptions (read only)

class PatientPrescriptionController {
  // ================= LIST =================
  getMyPrescriptions = async (req, res) => {
    const prescriptions = await Prescription.find({ patientId: req.user._id })
      .populate(PRESCRIPTION_POPULATE)
      .sort({ createdAt: -1 }) // newest first

    return sendSuccess(res, STATUS.OK, "Prescriptions fetched successfully.", {
      prescriptions: prescriptions.map(toPrescriptionData),
    })
  }

  // ================= GET ONE =================
  getMyPrescription = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, STATUS.NOT_FOUND, "Prescription not found.")
    }

    // _id + patientId -> can't open another patient's prescription
    const prescription = await Prescription.findOne({ _id: req.params.id, patientId: req.user._id }).populate(
      PRESCRIPTION_POPULATE,
    )
    if (!prescription) {
      return sendError(res, STATUS.NOT_FOUND, "Prescription not found.")
    }

    return sendSuccess(res, STATUS.OK, "Prescription fetched successfully.", {
      prescription: toPrescriptionData(prescription),
    })
  }

  // ================= FOLLOW-UPS =================
  // CHANGED: new method, prescriptions that have a follow-up date set by the doctor
  getMyFollowUps = async (req, res) => {
    // CHANGED: small helper - first booking made with this doctor after a given time
    const findBooking = (doctorId, after) =>
      Appointment.findOne({
        patientId: req.user._id,
        doctorId,
        isActive: true,
        status: { $in: [APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.COMPLETED] },
        createdAt: { $gt: after },
      }).sort({ createdAt: 1 })

    // CHANGED: booking info, same 3 fields for both lists
    const toBookingInfo = (booking) => ({
      isBooked: booking ? true : false,
      bookedDate: booking ? booking.date : "",
      bookedTime: booking ? booking.time : "",
    })

    const followUps = []

    // 1. prescriptions with a follow-up date
    const prescriptions = await Prescription.find({
      patientId: req.user._id,
      followUpDate: { $nin: ["", null] },
    }).populate(PRESCRIPTION_POPULATE)

    for (const prescription of prescriptions) {
      const doctorId = prescription.doctorId ? prescription.doctorId._id : null
      const booking = await findBooking(doctorId, prescription.createdAt)
      followUps.push({
        ...toPrescriptionData(prescription),
        ...toBookingInfo(booking),
        followUpStatus: prescription.followUpStatus || FOLLOW_UP_STATUS.DUE, // CHANGED
      })
    }

    // 2. CHANGED: completed visits with a follow-up date in the notes, but no prescription
    const writtenIds = await Prescription.find({ patientId: req.user._id }).distinct("appointmentId")
    const appointments = await Appointment.find({
      patientId: req.user._id,
      status: APPOINTMENT_STATUS.COMPLETED,
      "consultation.followUpDate": { $nin: ["", null] },
      _id: { $nin: writtenIds },
    }).populate(APPOINTMENT_POPULATE)

    for (const appointment of appointments) {
      const data = toAppointmentData(appointment)
      const booking = await findBooking(data.doctor ? data.doctor.id : null, appointment.doneAt)

      followUps.push({
        id: data.id,
        diagnosis: appointment.consultation.diagnosis,
        medicines: [], // empty = no prescription, React hides "View prescription"
        advice: "",
        followUpDate: appointment.consultation.followUpDate,
        followUpStatus: appointment.consultation.followUpStatus || FOLLOW_UP_STATUS.DUE, // CHANGED
        visitDate: data.date,
        visitTime: data.time,
        appointmentId: data.id,
        doctor: data.doctor,
        chamber: data.chamber,
        createdAt: data.createdAt,
        ...toBookingInfo(booking),
      })
    }

    // CHANGED: two lists are joined, so sort here (nearest date first)
    followUps.sort((a, b) => a.followUpDate.localeCompare(b.followUpDate))

    return sendSuccess(res, STATUS.OK, "Follow-ups fetched successfully.", {
      followUps: followUps,
    })
  }
}

module.exports = new PatientPrescriptionController()
