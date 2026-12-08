const Joi = require("joi")
const {
  APPROVAL_STATUS,
  REVIEW_RATING_MIN,
  REVIEW_RATING_MAX,
  REVIEW_COMMENT_MIN,
  REVIEW_COMMENT_MAX,
  REVIEW_TARGETS, // CHANGED
} = require("../../utils/constants.utils.js")

// CHANGED: patient writes a review
const createFeedbackSchema = Joi.object({
  appointmentId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required().messages({
    "string.empty": "Appointment is required",
    "string.pattern.base": "Appointment is not valid",
    "any.required": "Appointment is required",
  }),
  // CHANGED: doctor (default) or hospital
  targetType: Joi.string()
    .valid(...Object.values(REVIEW_TARGETS))
    .default(REVIEW_TARGETS.DOCTOR)
    .messages({
      "any.only": "Review must be for a doctor or a hospital",
    }),
  rating: Joi.number().integer().min(REVIEW_RATING_MIN).max(REVIEW_RATING_MAX).required().messages({
    "number.base": "Rating is required",
    "number.min": `Rating must be at least ${REVIEW_RATING_MIN}`,
    "number.max": `Rating cannot be more than ${REVIEW_RATING_MAX}`,
    "any.required": "Rating is required",
  }),
  comment: Joi.string().trim().min(REVIEW_COMMENT_MIN).max(REVIEW_COMMENT_MAX).required().messages({
    "string.empty": "Comment is required",
    "string.min": `Comment must be at least ${REVIEW_COMMENT_MIN} characters`,
    "string.max": `Comment cannot exceed ${REVIEW_COMMENT_MAX} characters`,
    "any.required": "Comment is required",
  }),
})

// CHANGED: admin approves / rejects (reason needed only for reject)
const moderateFeedbackSchema = Joi.object({
  status: Joi.string().valid(APPROVAL_STATUS.APPROVED, APPROVAL_STATUS.REJECTED).required().messages({
    "any.only": "Status must be approved or rejected",
    "any.required": "Status is required",
  }),
  adminNote: Joi.when("status", {
    is: APPROVAL_STATUS.REJECTED,
    then: Joi.string().trim().max(200).required().messages({
      "string.empty": "Reason is required to reject",
      "any.required": "Reason is required to reject",
    }),
    otherwise: Joi.string().trim().max(200).allow("").default(""),
  }),
})

module.exports = {
  createFeedbackSchema,
  moderateFeedbackSchema,
}
