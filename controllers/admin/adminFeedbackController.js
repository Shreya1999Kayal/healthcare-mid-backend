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

// CHANGED: new file, admin moderates patient reviews
class AdminFeedbackController {
  // ================= LIST (?status=pending &targetType=hospital) =================
  getFeedbacks = async (req, res) => {
    const filter = {}
    if (req.query.status) {
      filter.status = req.query.status
    }
    // CHANGED: filter by doctor / hospital
    if (req.query.targetType === REVIEW_TARGETS.HOSPITAL) {
      filter.targetType = REVIEW_TARGETS.HOSPITAL
    } else if (req.query.targetType === REVIEW_TARGETS.DOCTOR) {
      filter.targetType = { $ne: REVIEW_TARGETS.HOSPITAL }
    }

    const feedbacks = await Feedback.find(filter)
      .populate("patientId", "name email")
      .populate({ path: "doctorId", select: "specialisation userId", populate: { path: "userId", select: "name" } })
      .populate("hospitalId", "hospitalName") // CHANGED
      .sort({ createdAt: -1 })

    const list = feedbacks.map((item) => ({
      _id: item._id,
      targetType: item.targetType === REVIEW_TARGETS.HOSPITAL ? REVIEW_TARGETS.HOSPITAL : REVIEW_TARGETS.DOCTOR, // CHANGED
      patientName: item.patientId ? item.patientId.name : "",
      patientEmail: item.patientId ? item.patientId.email : "",
      doctorName: item.doctorId && item.doctorId.userId ? item.doctorId.userId.name : "",
      specialisation: item.doctorId ? item.doctorId.specialisation : "",
      hospitalName: item.hospitalId ? item.hospitalId.hospitalName : "", // CHANGED
      rating: item.rating,
      comment: item.comment,
      status: item.status,
      adminNote: item.adminNote,
      createdAt: item.createdAt,
    }))

    return sendSuccess(res, STATUS.OK, "Reviews fetched successfully.", { feedbacks: list })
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
