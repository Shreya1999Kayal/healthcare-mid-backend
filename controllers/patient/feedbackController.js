const mongoose = require("mongoose")
const Feedback = require("../../models/patient/Feedback")
const Appointment = require("../../models/appointment/Appointment")
const Chamber = require("../../models/doctor/Chamber") // CHANGED
const PatientBloodTarget = require("../../models/blood/PatientBloodTarget") // CHANGED: delivered blood rows
const Donor = require("../../models/donor/Donor")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const {
  STATUS,
  APPOINTMENT_STATUS,
  APPROVAL_STATUS,
  CHAMBER_TYPES, // CHANGED
  REVIEW_TARGETS, // CHANGED
  BLOOD_TARGET_TYPES, // CHANGED
  BLOOD_TARGET_STATUS, // CHANGED
  REVIEWER_ROLES,
} = require("../../utils/constants.utils.js")

const DOCTOR_POPULATE = {
  path: "doctorId",
  select: "specialisation profilePhoto userId",
  populate: { path: "userId", select: "name" },
}

// CHANGED: hospital name + photos for hospital review cards
const HOSPITAL_POPULATE = { path: "hospitalId", select: "hospitalName city photos" }

// CHANGED: bank name on blood bank review cards
const BLOOD_BANK_POPULATE = { path: "bloodBankId", select: "bankName" }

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
  const bank = feedback.bloodBankId // CHANGED
  return {
    _id: feedback._id,
    appointmentId: feedback.appointmentId,
    bloodRequestId: feedback.bloodRequestId, // CHANGED
    donorBloodTargetId: feedback.donorBloodTargetId,
    donorId: feedback.donorId ? feedback.donorId._id || feedback.donorId : null,
    donorName: feedback.donorId && feedback.donorId.fullName ? feedback.donorId.fullName : "",
    targetType: feedback.targetType || REVIEW_TARGETS.DOCTOR, // CHANGED: now 3 types (old rows = doctor)
    doctorId: doctor ? doctor._id : null,
    doctorName: doctor && doctor.userId ? doctor.userId.name : "",
    specialisation: doctor ? doctor.specialisation : "",
    doctorPhoto: doctor && doctor.profilePhoto ? doctor.profilePhoto.url : "",
    hospitalId: hospital ? hospital._id : null,
    hospitalName: hospital ? hospital.hospitalName : "",
    hospitalPhoto: getHospitalPhoto(hospital),
    bloodBankId: bank ? bank._id : null, // CHANGED
    bloodBankName: bank ? bank.bankName : "", // CHANGED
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

    // 2. CHANGED: reviewed ids, kept apart per type (blood reviews have no appointmentId)
    const reviewed = await Feedback.find({ patientId: req.user._id }).select("appointmentId bloodRequestId donorBloodTargetId targetType")
    const doctorReviewedIds = []
    const hospitalReviewedIds = []
    const bloodReviewedIds = [] // CHANGED
    const donorReviewedIds = []
    for (const item of reviewed) {
      if (item.targetType === REVIEW_TARGETS.BLOOD_BANK) {
        if (item.bloodRequestId) bloodReviewedIds.push(item.bloodRequestId.toString()) // CHANGED
      } else if (item.targetType === REVIEW_TARGETS.DONOR) {
        if (item.donorBloodTargetId) donorReviewedIds.push(item.donorBloodTargetId.toString())
      } else if (isHospitalReview(item)) {
        // CHANGED: hospital review can be about a visit OR about delivered blood
        if (item.bloodRequestId) {
          bloodReviewedIds.push(item.bloodRequestId.toString())
        } else if (item.appointmentId) {
          hospitalReviewedIds.push(item.appointmentId.toString())
        }
      } else {
        if (item.appointmentId) doctorReviewedIds.push(item.appointmentId.toString())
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

    // 4. CHANGED: blood delivered by a blood bank / camp, not reviewed yet
    const bloodTargets = await PatientBloodTarget.find({
      patientUserId: req.user._id,
      targetType: { $in: [BLOOD_TARGET_TYPES.BLOOD_BANK, BLOOD_TARGET_TYPES.HOSPITAL] }, // CHANGED: + hospital
      status: BLOOD_TARGET_STATUS.DELIVERED,
    }).sort({ deliveredAt: -1 })

    for (const target of bloodTargets) {
      const requestId = target.requestId.toString()
      if (bloodReviewedIds.includes(requestId)) continue

      const isHospital = target.targetType === BLOOD_TARGET_TYPES.HOSPITAL // CHANGED

      eligible.push({
        appointmentId: "",
        bloodRequestId: requestId,
        targetType: isHospital ? REVIEW_TARGETS.HOSPITAL : REVIEW_TARGETS.BLOOD_BANK, // CHANGED
        date: target.deliveredAt ? target.deliveredAt.toISOString().slice(0, 10) : "",
        time: "",
        doctorName: "",
        specialisation: "",
        doctorPhoto: "",
        hospitalName: isHospital ? target.targetName : "", // CHANGED
        hospitalPhoto: "",
        bloodBankName: isHospital ? "" : target.targetName, // CHANGED: copied when the request was made
        group: target.group,
        units: target.units,
      })
    }

    const donorTargets = await PatientBloodTarget.find({
      patientUserId: req.user._id,
      targetType: BLOOD_TARGET_TYPES.DONOR,
      status: BLOOD_TARGET_STATUS.DONATED,
    }).sort({ donatedAt: -1 })

    for (const target of donorTargets) {
      if (donorReviewedIds.includes(target._id.toString())) continue
      eligible.push({
        appointmentId: "",
        bloodRequestId: "",
        donorBloodTargetId: target._id.toString(),
        targetType: REVIEW_TARGETS.DONOR,
        date: target.donatedAt ? target.donatedAt.toISOString().slice(0, 10) : "",
        time: "",
        doctorName: "",
        specialisation: "",
        doctorPhoto: "",
        hospitalName: "",
        hospitalPhoto: "",
        donorName: target.targetName || "Donor",
      })
    }

    return sendSuccess(res, STATUS.OK, "Eligible appointments fetched successfully.", {
      appointments: eligible,
    })
  }

  // ================= CREATE (blood bank / camp) =================
  // CHANGED: new - review only after that bank delivered this patient's request
  createBloodBankFeedback = async (req, res) => {
    const { bloodRequestId, rating, comment } = req.body

    // 1. delivered row of this patient's request, from a blood bank / camp
    const target = await PatientBloodTarget.findOne({
      requestId: bloodRequestId,
      patientUserId: req.user._id,
      targetType: BLOOD_TARGET_TYPES.BLOOD_BANK,
      status: BLOOD_TARGET_STATUS.DELIVERED,
    })
    if (!target) {
      return sendError(res, STATUS.BAD_REQUEST, "You can review a blood bank only after it delivered your blood.")
    }

    // 2. one review per blood request
    const exists = await Feedback.findOne({ bloodRequestId: bloodRequestId, targetType: REVIEW_TARGETS.BLOOD_BANK })
    if (exists) {
      return sendError(res, STATUS.CONFLICT, "You already reviewed this blood bank for this request.")
    }

    // 3. save as pending (admin approves later)
    const feedback = await Feedback.create({
      patientId: req.user._id,
      targetType: REVIEW_TARGETS.BLOOD_BANK,
      bloodBankId: target.targetId, // BloodBank _id
      bloodRequestId: bloodRequestId,
      rating: rating,
      comment: comment,
    })
    await feedback.populate(BLOOD_BANK_POPULATE)

    return sendSuccess(res, STATUS.CREATED, "Review submitted. It will show after admin approval.", {
      feedback: toFeedbackData(feedback),
    })
  }

  // ================= CREATE (hospital that delivered blood) =================
  // CHANGED: new - same as createBloodBankFeedback, but for a hospital
  createHospitalBloodFeedback = async (req, res) => {
    const { bloodRequestId, rating, comment } = req.body

    // 1. delivered row of this patient's request, from a hospital
    const target = await PatientBloodTarget.findOne({
      requestId: bloodRequestId,
      patientUserId: req.user._id,
      targetType: BLOOD_TARGET_TYPES.HOSPITAL,
      status: BLOOD_TARGET_STATUS.DELIVERED,
    })
    if (!target) {
      return sendError(res, STATUS.BAD_REQUEST, "You can review a hospital only after it delivered your blood.")
    }

    // 2. one review per blood request
    const exists = await Feedback.findOne({ bloodRequestId: bloodRequestId, targetType: REVIEW_TARGETS.HOSPITAL })
    if (exists) {
      return sendError(res, STATUS.CONFLICT, "You already reviewed this hospital for this request.")
    }

    // 3. save as pending (admin approves later)
    const feedback = await Feedback.create({
      patientId: req.user._id,
      targetType: REVIEW_TARGETS.HOSPITAL,
      hospitalId: target.targetId, // Hospital _id
      bloodRequestId: bloodRequestId,
      rating: rating,
      comment: comment,
    })
    await feedback.populate(HOSPITAL_POPULATE)

    return sendSuccess(res, STATUS.CREATED, "Review submitted. It will show after admin approval.", {
      feedback: toFeedbackData(feedback),
    })
  }

  // ================= CREATE =================
  createFeedback = async (req, res) => {
    // CHANGED: blood bank reviews have their own checks
    if (req.body.targetType === REVIEW_TARGETS.BLOOD_BANK) {
      return this.createBloodBankFeedback(req, res)
    }
    if (req.body.targetType === REVIEW_TARGETS.DONOR) {
      return this.createDonorFeedback(req, res)
    }
    // CHANGED: hospital review that came from a blood request
    if (req.body.targetType === REVIEW_TARGETS.HOSPITAL && req.body.bloodRequestId) {
      return this.createHospitalBloodFeedback(req, res)
    }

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

  createDonorFeedback = async (req, res) => {
    const { donorBloodTargetId, rating, comment } = req.body
    const target = await PatientBloodTarget.findOne({
      _id: donorBloodTargetId,
      patientUserId: req.user._id,
      targetType: BLOOD_TARGET_TYPES.DONOR,
      status: BLOOD_TARGET_STATUS.DONATED,
    })
    if (!target) {
      return sendError(res, STATUS.BAD_REQUEST, "You can review only a donor who donated for your request.")
    }

    const donor = await Donor.findOne({ userId: target.targetUserId })
    if (!donor) return sendError(res, STATUS.NOT_FOUND, "Donor profile not found.")

    const exists = await Feedback.findOne({ donorBloodTargetId: target._id })
    if (exists) return sendError(res, STATUS.CONFLICT, "You already reviewed this donation.")

    const feedback = await Feedback.create({
      patientId: req.user._id,
      reviewerRole: REVIEWER_ROLES.PATIENT,
      targetType: REVIEW_TARGETS.DONOR,
      donorId: donor._id,
      donorBloodTargetId: target._id,
      rating,
      comment,
    })
    await feedback.populate("donorId", "fullName")

    return sendSuccess(res, STATUS.CREATED, "Review submitted. It will show after admin approval.", {
      feedback: toFeedbackData(feedback),
    })
  }

  // ================= MY REVIEWS (My Reviews tab) =================
  getMyFeedbacks = async (req, res) => {
    const feedbacks = await Feedback.find({ patientId: req.user._id })
      .populate(DOCTOR_POPULATE)
      .populate(HOSPITAL_POPULATE) // CHANGED
      .populate(BLOOD_BANK_POPULATE) // CHANGED
      .populate("donorId", "fullName")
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
