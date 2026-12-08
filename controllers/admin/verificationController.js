const User = require("../../models/user/User")
const verificationService = require("../../services/admin/verificationService")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, APPROVAL_STATUS, REVIEW_ROLES, ROLES, NOTIFICATION_TYPES } = require("../../utils/constants.utils.js") // CHANGED: + ROLES, NOTIFICATION_TYPES
const { createNotification } = require("../../services/common/notificationService") // CHANGED

// Same checks for approve and reject. Returns { status, message } or null when OK
const getReviewError = async (user) => {
  if (!user || user.isDeleted || !REVIEW_ROLES.includes(user.role)) {
    return { status: STATUS.NOT_FOUND, message: "Application not found." }
  }
  if (user.approvalStatus !== APPROVAL_STATUS.PENDING) {
    return { status: STATUS.BAD_REQUEST, message: "Only pending applications can be reviewed." }
  }
  const submitted = await verificationService.hasSubmitted(user)
  if (!submitted) {
    return { status: STATUS.BAD_REQUEST, message: "This account has not sent the verification form yet." }
  }
  return null
}

class VerificationController {
  // ================= LIST =================
  getApplications = async (req, res) => {
    const applications = await verificationService.getAllApplications() // CHANGED: hospitals + doctors
    return sendSuccess(res, STATUS.OK, "Applications fetched successfully.", { applications })
  }

  // ================= APPROVE =================
  approveApplication = async (req, res) => {
    const user = await User.findById(req.params.userId)
    const error = await getReviewError(user)
    if (error) return sendError(res, error.status, error.message)

    // findByIdAndUpdate, because the password is not selected and .save() could fail
    await User.findByIdAndUpdate(user._id, { approvalStatus: APPROVAL_STATUS.APPROVED, rejectionReason: "" })
    const reviewedOn = await verificationService.markReviewed(user)

    // CHANGED: hospital approved -> notify (doctor role later)
    if (user.role === ROLES.HOSPITAL) {
      await createNotification({
        userId: user._id,
        role: ROLES.HOSPITAL,
        type: NOTIFICATION_TYPES.SYSTEM,
        message: "Your hospital is verified. All sections are open now.",
        link: "dashboard",
      })
    }
        // CHANGED: doctor approved -> notify
    if (user.role === ROLES.DOCTOR) {
      await createNotification({
        userId: user._id,
        role: ROLES.DOCTOR,
        type: NOTIFICATION_TYPES.SYSTEM,
        message: "Your application is approved. All sections are open now.",
        link: "dashboard",
      })
    }

    return sendSuccess(res, STATUS.OK, "Application approved.", {
      applicantId: user._id,
      status: APPROVAL_STATUS.APPROVED,
      reviewedOn,
      adminRemarks: "",
    })
  }

  // ================= REJECT =================
  rejectApplication = async (req, res) => {
    const { reason } = req.body

    const user = await User.findById(req.params.userId)
    const error = await getReviewError(user)
    if (error) return sendError(res, error.status, error.message)

    await User.findByIdAndUpdate(user._id, { approvalStatus: APPROVAL_STATUS.REJECTED, rejectionReason: reason })
    const reviewedOn = await verificationService.markReviewed(user)

    // CHANGED: hospital rejected -> notify with reason
    if (user.role === ROLES.HOSPITAL) {
      await createNotification({
        userId: user._id,
        role: ROLES.HOSPITAL,
        type: NOTIFICATION_TYPES.SYSTEM,
        message: `Your verification was rejected. Reason: ${reason}`,
        link: "verification",
      })
    }

        // CHANGED: doctor rejected -> notify with reason
    if (user.role === ROLES.DOCTOR) {
      await createNotification({
        userId: user._id,
        role: ROLES.DOCTOR,
        type: NOTIFICATION_TYPES.SYSTEM,
        message: `Your application was rejected. Reason: ${reason}`,
        link: "application",
      })
    }

    return sendSuccess(res, STATUS.OK, "Application rejected.", {
      applicantId: user._id,
      status: APPROVAL_STATUS.REJECTED,
      reviewedOn,
      adminRemarks: reason,
    })
  }
}

module.exports = new VerificationController()
