const Joi = require("joi")
const {
  APPROVAL_STATUS,
  REVIEW_RATING_MIN,
  REVIEW_RATING_MAX,
  REVIEW_COMMENT_MIN,
  REVIEW_COMMENT_MAX,
  REVIEW_TARGETS, // CHANGED
} = require("../../utils/constants.utils.js")

// CHANGED: an id that can also be empty
const optionalId = (message) =>
  Joi.string().pattern(/^[0-9a-fA-F]{24}$/).allow("").messages({ "string.pattern.base": message })

// CHANGED: patient writes a review
const createFeedbackSchema = Joi.object({
  // CHANGED: targetType first, the two ids below depend on it
  targetType: Joi.string()
    .valid(...Object.values(REVIEW_TARGETS))
    .default(REVIEW_TARGETS.DOCTOR)
    .messages({
      "any.only": "Pick a valid review target.",
    }),

  // CHANGED: needed for doctor / hospital, not for blood bank
  appointmentId: Joi.when("targetType", {
    switch: [
      { is: Joi.valid(REVIEW_TARGETS.BLOOD_BANK, REVIEW_TARGETS.DONOR), then: Joi.string().allow("").strip() },
      // CHANGED: hospital can come without an appointment (blood), checked at the end of this schema
      { is: REVIEW_TARGETS.HOSPITAL, then: optionalId("Appointment is not valid") },
    ],
    otherwise: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required().messages({
      "string.empty": "Appointment is required",
      "string.pattern.base": "Appointment is not valid",
      "any.required": "Appointment is required",
    }),
  }),

  // CHANGED: needed only for blood bank
  bloodRequestId: Joi.when("targetType", {
    switch: [
      {
        is: REVIEW_TARGETS.BLOOD_BANK,
        then: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required().messages({
          "string.empty": "Blood request is required",
          "string.pattern.base": "Blood request is not valid",
          "any.required": "Blood request is required",
        }),
      },
      { is: REVIEW_TARGETS.HOSPITAL, then: optionalId("Blood request is not valid") }, // CHANGED
    ],
    otherwise: Joi.string().allow("").strip(),
  }),

  donorBloodTargetId: Joi.when("targetType", {
    is: REVIEW_TARGETS.DONOR,
    then: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required().messages({
      "string.empty": "Donation is required",
      "string.pattern.base": "Donation is not valid",
      "any.required": "Donation is required",
    }),
    otherwise: Joi.string().allow("").strip(),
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
}).custom((value, helpers) => {
  // CHANGED: hospital review = one visit OR one blood request (not both, not none)
  const hasVisit = Boolean(value.appointmentId)
  const hasBlood = Boolean(value.bloodRequestId)
  if (value.targetType === REVIEW_TARGETS.HOSPITAL && hasVisit === hasBlood) {
    return helpers.message("Pick one visit or one blood request to review.")
  }
  return value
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

// CHANGED: camp review rules (same limits as patient reviews)
const campRating = Joi.number().integer().min(REVIEW_RATING_MIN).max(REVIEW_RATING_MAX).required().messages({
  "number.base": "Rating is required",
  "number.min": `Rating must be at least ${REVIEW_RATING_MIN}`,
  "number.max": `Rating cannot be more than ${REVIEW_RATING_MAX}`,
  "any.required": "Rating is required",
})
const campComment = Joi.string().trim().min(REVIEW_COMMENT_MIN).max(REVIEW_COMMENT_MAX).required().messages({
  "string.empty": "Comment is required",
  "string.min": `Comment must be at least ${REVIEW_COMMENT_MIN} characters`,
  "string.max": `Comment cannot exceed ${REVIEW_COMMENT_MAX} characters`,
  "any.required": "Comment is required",
})

// CHANGED: donor reviews a camp (proof = camp registration)
const donorCampReviewSchema = Joi.object({
  campRegistrationId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required().messages({
    "string.empty": "Camp donation is required",
    "string.pattern.base": "Camp donation is not valid",
    "any.required": "Camp donation is required",
  }),
  rating: campRating,
  comment: campComment,
})

// CHANGED: blood bank reviews a camp (proof = camp collection)
const bankCampReviewSchema = Joi.object({
  campCollectionId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required().messages({
    "string.empty": "Camp handover is required",
    "string.pattern.base": "Camp handover is not valid",
    "any.required": "Camp handover is required",
  }),
  rating: campRating,
  comment: campComment,
})

module.exports = {
  createFeedbackSchema,
  moderateFeedbackSchema,
  donorCampReviewSchema, // CHANGED
  bankCampReviewSchema, // CHANGED
}
