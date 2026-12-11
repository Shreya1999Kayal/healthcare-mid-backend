const mongoose = require("mongoose")
const Feedback = require("../../models/patient/Feedback")
const Hospital = require("../../models/hospital/Hospital") // CHANGED: hospital user for the notification
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const {
  STATUS,
  APPROVAL_STATUS,
  ROLES, // CHANGED: notification role
  NOTIFICATION_TYPES, // CHANGED
  REVIEW_TARGETS, // CHANGED
} = require("../../utils/constants.utils.js")
const { createNotification } = require("../../services/common/notificationService") // CHANGED: in-app notifications
const { updateDoctorRating } = require("../../services/doctor/ratingService")
// CHANGED: at the top, with the other requires (search by patient / doctor name)
const User = require("../../models/user/User")
const Doctor = require("../../models/doctor/Doctor")

// CHANGED: new file, admin moderates patient reviews
class AdminFeedbackController {
  // ================= LIST (?status=pending &targetType=hospital &search=kind) =================
  // CHANGED: search added, stats added, rows sent in the frontend AdminFeedback shape
  getFeedbacks = async (req, res) => {
    const { status, targetType, search } = req.query
    const filter = {}

    if (Object.values(APPROVAL_STATUS).includes(status)) {
      filter.status = status
    }

    // filter by doctor / hospital (old reviews have no targetType = doctor)
    if (targetType === REVIEW_TARGETS.HOSPITAL) {
      filter.targetType = REVIEW_TARGETS.HOSPITAL
    } else if (targetType === REVIEW_TARGETS.DOCTOR) {
      filter.targetType = { $ne: REVIEW_TARGETS.HOSPITAL }
    }

    // CHANGED: the text matches the comment, the patient name, the doctor name or the hospital name
    if (search && search.trim()) {
      const text = search.trim()
      const users = await User.find({ name: { $regex: text, $options: "i" } }).select("_id")
      const userIds = users.map((user) => user._id)
      const doctors = await Doctor.find({ userId: { $in: userIds } }).select("_id")
      const hospitals = await Hospital.find({ hospitalName: { $regex: text, $options: "i" } }).select("_id")

      filter.$or = [
        { comment: { $regex: text, $options: "i" } },
        { patientId: { $in: userIds } },
        // doctor name only for doctor reviews (a hospital review also stores the doctor seen)
        { targetType: { $ne: REVIEW_TARGETS.HOSPITAL }, doctorId: { $in: doctors.map((doctor) => doctor._id) } },
        { hospitalId: { $in: hospitals.map((hospital) => hospital._id) } },
      ]
    }

    const feedbacks = await Feedback.find(filter)
      .populate("patientId", "name")
      .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "name" } })
      .populate("hospitalId", "hospitalName")
      .sort({ createdAt: -1 }) // newest first

    // CHANGED: "2026-11-25T10:00:00Z" -> "2026-11-25" (formatAdminDate on the frontend reads this)
    const toDay = (date) => (date ? date.toISOString().slice(0, 10) : "")

    // CHANGED: same fields as the frontend AdminFeedback type
    const list = feedbacks.map((item) => {
      const isHospital = item.targetType === REVIEW_TARGETS.HOSPITAL
      let targetName = "Removed"
      if (isHospital && item.hospitalId) targetName = item.hospitalId.hospitalName
      if (!isHospital && item.doctorId && item.doctorId.userId) targetName = "Dr. " + item.doctorId.userId.name

      return {
        id: item._id.toString(),
        author: item.patientId ? item.patientId.name : "Deleted user",
        target: isHospital ? REVIEW_TARGETS.HOSPITAL : REVIEW_TARGETS.DOCTOR,
        targetId: isHospital ? (item.hospitalId ? item.hospitalId._id.toString() : "") : (item.doctorId ? item.doctorId._id.toString() : ""),
        targetName,
        rating: item.rating,
        comment: item.comment,
        postedOn: toDay(item.createdAt),
        status: item.status,
        reviewedOn: toDay(item.reviewedOn),
        adminRemarks: item.adminNote,
      }
    })

    // CHANGED: cards + tab counts count ALL reviews (not only the filtered list)
    const countOf = (value) => Feedback.countDocuments({ status: value })
    const stats = {
      pending: await countOf(APPROVAL_STATUS.PENDING),
      approved: await countOf(APPROVAL_STATUS.APPROVED),
      rejected: await countOf(APPROVAL_STATUS.REJECTED),
    }

    return sendSuccess(res, STATUS.OK, "Reviews fetched successfully.", { feedbacks: list, stats })
  }

  // ================= APPROVE / REJECT =================
  moderateFeedback = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, STATUS.NOT_FOUND, "Review not found.")
    }

    const feedback = await Feedback.findById(req.params.id)
    if (!feedback) {
      return sendError(res, STATUS.NOT_FOUND, "Review not found.")
    }

    // only pending can be moderated (admin can't edit text)
    if (feedback.status !== APPROVAL_STATUS.PENDING) {
      return sendError(res, STATUS.BAD_REQUEST, "This review is already " + feedback.status + ".")
    }

    feedback.status = req.body.status
    feedback.adminNote = req.body.adminNote
    feedback.reviewedOn = new Date()
    await feedback.save()

    // CHANGED: only doctor reviews change the doctor's rating
    if (feedback.targetType !== REVIEW_TARGETS.HOSPITAL) {
      await updateDoctorRating(feedback.doctorId)
    }

    // CHANGED: review approved / rejected -> notify the patient who wrote it
    const noteText =
      feedback.status === APPROVAL_STATUS.REJECTED && feedback.adminNote ? ` Reason: ${feedback.adminNote}` : ""
    await createNotification({
      userId: feedback.patientId,
      role: ROLES.PATIENT,
      type: NOTIFICATION_TYPES.REVIEW,
      message: `Your review was ${feedback.status} by admin.${noteText}`,
      link: "reviews",
    })

    // CHANGED: approved hospital review -> notify the hospital (rejected ones are never shown to it)
    if (feedback.targetType === REVIEW_TARGETS.HOSPITAL && feedback.status === APPROVAL_STATUS.APPROVED) {
      const hospital = await Hospital.findById(feedback.hospitalId)
      if (hospital) {
        await createNotification({
          userId: hospital.userId,
          role: ROLES.HOSPITAL,
          type: NOTIFICATION_TYPES.REVIEW,
          message: `New ${feedback.rating}-star review published on your hospital.`,
          link: "reviews",
        })
      }
    }

    return sendSuccess(res, STATUS.OK, "Review " + feedback.status + " successfully.", {
      feedback: { _id: feedback._id, status: feedback.status, adminNote: feedback.adminNote },
    })
  }
}

module.exports = new AdminFeedbackController()
