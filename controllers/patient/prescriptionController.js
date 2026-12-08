const mongoose = require("mongoose")
const Prescription = require("../../models/medical/Prescription")
const Appointment = require("../../models/appointment/Appointment") // CHANGED: to check if follow-up is booked
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, APPOINTMENT_STATUS } = require("../../utils/constants.utils.js") // CHANGED: APPOINTMENT_STATUS added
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
    // 1. only this patient's prescriptions with a follow-up date
    const prescriptions = await Prescription.find({
      patientId: req.user._id,
      followUpDate: { $ne: "" },
    })
      .populate(PRESCRIPTION_POPULATE)
      .sort({ followUpDate: 1 }) // nearest date first

    const followUps = []

    // 2. for each one, check if the patient already booked a new visit with the same doctor
    for (const prescription of prescriptions) {
      const doctorId = prescription.doctorId ? prescription.doctorId._id : null

      const booking = await Appointment.findOne({
        patientId: req.user._id,
        doctorId: doctorId,
        isActive: true,
        status: { $in: [APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.COMPLETED] },
        createdAt: { $gt: prescription.createdAt }, // booked after the prescription was written
      }).sort({ createdAt: 1 })

      // 3. same shape as a prescription + booking info
      followUps.push({
        ...toPrescriptionData(prescription),
        isBooked: booking ? true : false,
        bookedDate: booking ? booking.date : "",
        bookedTime: booking ? booking.time : "",
      })
    }

    return sendSuccess(res, STATUS.OK, "Follow-ups fetched successfully.", {
      followUps: followUps,
    })
  }
}

module.exports = new PatientPrescriptionController()
