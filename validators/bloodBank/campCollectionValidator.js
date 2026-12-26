const Joi = require("joi")

// CHANGED: blood bank rejects a camp handover
const rejectHandoverSchema = Joi.object({
  reason: Joi.string().trim().min(3).max(200).required().messages({
    "string.empty": "Reason is required",
    "any.required": "Reason is required",
    "string.min": "Reason must be at least 3 characters",
    "string.max": "Reason can be at most 200 characters",
  }),
})

module.exports = { rejectHandoverSchema }
