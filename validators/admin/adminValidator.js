const Joi = require("joi")

// Reject needs a reason (same 10 characters as the React reject modal)
const rejectSchema = Joi.object({
  reason: Joi.string().trim().min(10).max(500).required().messages({
    "string.empty": "Reason is required",
    "string.min": "Write at least 10 characters",
    "string.max": "Reason cannot exceed 500 characters",
    "any.required": "Reason is required",
  }),
})

// CHANGED: admin Profile - only name can change (email / phone are read-only). Same rule as the User model
const adminProfileSchema = Joi.object({
  name: Joi.string().trim().min(2).max(50).required().messages({
    "string.empty": "Name is required",
    "string.min": "Name must be at least 2 characters",
    "string.max": "Name cannot exceed 50 characters",
    "any.required": "Name is required",
  }),
})

// CHANGED: hospitalStatusSchema removed (active / inactive is a toggle, no body)
module.exports = { rejectSchema, adminProfileSchema } // CHANGED: + adminProfileSchema
