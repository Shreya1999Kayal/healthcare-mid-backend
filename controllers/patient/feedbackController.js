const mongoose = require("mongoose")
const Feedback = require("../../models/patient/Feedback")
const Appointment = require("../../models/appointment/Appointment")
const Chamber = require("../../models/doctor/Chamber") // CHANGED
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const {
  STATUS,
  APPOINTMENT_STATUS,
  APPROVAL_STATUS,
  CHAMBER_TYPES, // CHANGED
  REVIEW_TARGETS, // CHANGED
} = require("../../utils/constants.utils.js")

const DOCTOR_POPULATE = {
  path: "doctorId",
  select: "specialisation profilePhoto userId",
  populate: { path: "userId", select: "name" },
}

// CHANGED: hospital name + photos for hospital review cards
const HOSPITAL_POPULATE = { path: "hospitalId", select: "hospitalName city photos" }

// CHANGED: chamber -> hospital, tells if the visit was at a hospital
const CHAMBER_POPULATE = {
  path: "chamberId",
  select: "chamberType hospitalId",
  populate: { path: "hospitalId", select: "hospitalName city photos" },
}

// CHANGED: old reviews have no targetType -> they are doctor reviews
const isHospitalReview = (feedback) => feedback.targetType === REVIEW_TARGETS.HOSPITAL

// CHANGED: first photo = cover
const getHospitalPhoto = (hospital) => {
  if (hospital && hospital.photos && hospital.photos.length > 0) {
    return hospital.photos[0].url
  }
  return ""
}

// same shape for every review card in React
const toFeedbackData = (feedback) => {
  const doctor = feedback.doctorId
  const hospital = feedback.hospitalId
  return {
    _id: feedback._id,
    appointmentId: feedback.appointmentId,
    targetType: isHospitalReview(feedback) ? REVIEW_TARGETS.HOSPITAL : REVIEW_TARGETS.DOCTOR, // CHANGED
    doctorId: doctor ? doctor._id : null,
    doctorName: doctor && doctor.userId ? doctor.userId.name : "",
    specialisation: doctor ? doctor.specialisation : "",
    doctorPhoto: doctor && doctor.profilePhoto ? doctor.profilePhoto.url : "",
    hospitalId: hospital ? hospital._id : null, // CHANGED
    hospitalName: hospital ? hospital.hospitalName : "", // CHANGED
    hospitalPhoto: getHospitalPhoto(hospital), // CHANGED
    rating: feedback.rating,
    comment: feedback.comment,
    status: feedback.status,
    adminNote: feedback.adminNote,
    createdAt: feedback.createdAt,
  }
}

class PatientFeedbackController {
  // ================= ELIGIBLE (Write a Review tab) =================
  // CHANGED: one item per appointment per target (doctor item + hospital item)
  getEligibleAppointments = async (req, res) => {
    // 1. this patient's completed appointments
    const appointments = await Appointment.find({
      patientId: req.user._id,
      status: APPOINTMENT_STATUS.COMPLETED,
    })
      .populate(DOCTOR_POPULATE)
      .populate(CHAMBER_POPULATE) // CHANGED
      .sort({ date: -1 })

    // 2. CHANGED: reviewed appointment ids, kept apart per type
    const reviewed = await Feedback.find({ patientId: req.user._id }).select("appointmentId targetType")
    const doctorReviewedIds = []
    const hospitalReviewedIds = []
    for (const item of reviewed) {
      if (isHospitalReview(item)) {
        hospitalReviewedIds.push(item.appointmentId.toString())
      } else {
        doctorReviewedIds.push(item.appointmentId.toString())
      }
    }

    // 3. keep only the not-reviewed ones
    const eligible = []
    for (const appointment of appointments) {
      const id = appointment._id.toString()
      const doctor = appointment.doctorId
      const chamber = appointment.chamberId

      // CHANGED: hospital only when the chamber is a hospital chamber
      const hospital = chamber && chamber.chamberType === CHAMBER_TYPES.HOSPITAL ? chamber.hospitalId : null

      const item = {
        appointmentId: appointment._id,
        date: appointment.date,
        time: appointment.time,
        doctorName: doctor && doctor.userId ? doctor.userId.name : "",
        specialisation: doctor ? doctor.specialisation : "",
        doctorPhoto: doctor && doctor.profilePhoto ? doctor.profilePhoto.url : "",
        hospitalName: hospital ? hospital.hospitalName : "", // CHANGED
        hospitalPhoto: getHospitalPhoto(hospital), // CHANGED
      }

      if (!doctorReviewedIds.includes(id)) {
        eligible.push({ ...item, targetType: REVIEW_TARGETS.DOCTOR }) // CHANGED
      }
      if (hospital && !hospitalReviewedIds.includes(id)) {
        eligible.push({ ...item, targetType: REVIEW_TARGETS.HOSPITAL }) // CHANGED
      }
    }

    return sendSuccess(res, STATUS.OK, "Eligible appointments fetched successfully.", {
      appointments: eligible,
    })
  }

  // ================= CREATE =================
  createFeedback = async (req, res) => {
    const { appointmentId, rating, comment } = req.body
    const targetType = req.body.targetType || REVIEW_TARGETS.DOCTOR // CHANGED

    // 1. appointment must be this patient's
    const appointment = await Appointment.findOne({ _id: appointmentId, patientId: req.user._id })
    if (!appointment) {
      return sendError(res, STATUS.NOT_FOUND, "Appointment not found.")
    }

    // 2. only after a completed appointment
    if (appointment.status !== APPOINTMENT_STATUS.COMPLETED) {
      return sendError(res, STATUS.BAD_REQUEST, "You can review only after a completed appointment.")
    }

    // 3. CHANGED: one review per appointment per type
    const typeFilter =
      targetType === REVIEW_TARGETS.HOSPITAL ? REVIEW_TARGETS.HOSPITAL : { $ne: REVIEW_TARGETS.HOSPITAL }
    const exists = await Feedback.findOne({ appointmentId: appointmentId, targetType: typeFilter })
    if (exists) {
      return sendError(res, STATUS.CONFLICT, "You already reviewed this " + targetType + " for this appointment.")
    }

    // 4. CHANGED: hospital review -> visit must be at a hospital chamber
    let hospitalId = null
    if (targetType === REVIEW_TARGETS.HOSPITAL) {
      const chamber = await Chamber.findById(appointment.chamberId).select("chamberType hospitalId")
      if (!chamber || chamber.chamberType !== CHAMBER_TYPES.HOSPITAL || !chamber.hospitalId) {
        return sendError(res, STATUS.BAD_REQUEST, "This visit was not at a hospital.")
      }
      hospitalId = chamber.hospitalId
    }

    // 5. save as pending (admin approves later)
    const feedback = await Feedback.create({
      patientId: req.user._id,
      doctorId: appointment.doctorId,
      hospitalId: hospitalId, // CHANGED
      targetType: targetType, // CHANGED
      appointmentId: appointmentId,
      rating: rating,
      comment: comment,
    })
    await feedback.populate(DOCTOR_POPULATE)
    await feedback.populate(HOSPITAL_POPULATE) // CHANGED

    return sendSuccess(res, STATUS.CREATED, "Review submitted. It will show after admin approval.", {
      feedback: toFeedbackData(feedback),
    })
  }

  // ================= MY REVIEWS (My Reviews tab) =================
  getMyFeedbacks = async (req, res) => {
    const feedbacks = await Feedback.find({ patientId: req.user._id })
      .populate(DOCTOR_POPULATE)
      .populate(HOSPITAL_POPULATE) // CHANGED
      .sort({ createdAt: -1 })

    return sendSuccess(res, STATUS.OK, "Reviews fetched successfully.", {
      feedbacks: feedbacks.map(toFeedbackData),
    })
  }

  // ================= DELETE (only while pending) =================
  // (unchanged)
  deleteFeedback = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, STATUS.NOT_FOUND, "Review not found.")
    }

    const feedback = await Feedback.findOne({ _id: req.params.id, patientId: req.user._id })
    if (!feedback) {
      return sendError(res, STATUS.NOT_FOUND, "Review not found.")
    }

    if (feedback.status !== APPROVAL_STATUS.PENDING) {
      return sendError(res, STATUS.BAD_REQUEST, "Only pending reviews can be deleted.")
    }

    await feedback.deleteOne()

    return sendSuccess(res, STATUS.OK, "Review deleted successfully.")
  }

  // ================= ONE DOCTOR'S APPROVED REVIEWS =================
  getDoctorFeedbacks = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.doctorId)) {
      return sendError(res, STATUS.NOT_FOUND, "Doctor not found.")
    }

    const feedbacks = await Feedback.find({
      doctorId: req.params.doctorId,
      targetType: { $ne: REVIEW_TARGETS.HOSPITAL }, // CHANGED: hospital reviews don't show on the doctor
      status: APPROVAL_STATUS.APPROVED,
    })
      .populate("patientId", "name")
      .sort({ createdAt: -1 })

    const reviews = feedbacks.map((item) => ({
      _id: item._id,
      patientName: item.patientId ? item.patientId.name : "",
      rating: item.rating,
      comment: item.comment,
      createdAt: item.createdAt,
    }))

    return sendSuccess(res, STATUS.OK, "Doctor reviews fetched successfully.", { reviews: reviews })
  }
}

module.exports = new PatientFeedbackController()
