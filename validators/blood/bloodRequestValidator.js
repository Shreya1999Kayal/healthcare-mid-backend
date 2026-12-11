const Joi = require("joi")
const {
  BLOOD_GROUPS,
  BLOOD_COMPONENTS,
  BLOOD_REQUEST_URGENCY,
  BLOOD_REQUEST_UNITS_MAX,
  BLOOD_REQUEST_NOTE_MAX,
} = require("../../utils/constants.utils.js")

// CHANGED: POST /api/hospital/blood-requests (same rules as React validateBloodRequest)
const createBloodRequestSchema = Joi.object({
  bloodBankId: Joi.string().hex().length(24).required().messages({
    "string.hex": "Pick a blood bank",
    "string.length": "Pick a blood bank",
    "any.required": "Pick a blood bank",
  }),
  patient: Joi.string().trim().max(100).required().messages({
    "string.empty": "Patient name is required",
    "any.required": "Patient name is required",
  }),
  group: Joi.string().valid(...BLOOD_GROUPS).required().messages({
    "any.only": "Pick a blood group",
    "any.required": "Pick a blood group",
  }),
  component: Joi.string().valid(...BLOOD_COMPONENTS).required().messages({
    "any.only": "Pick a component",
    "any.required": "Pick a component",
  }),
  units: Joi.number().integer().min(1).max(BLOOD_REQUEST_UNITS_MAX).required().messages({
    "number.base": `Enter 1 to ${BLOOD_REQUEST_UNITS_MAX} units`,
    "number.min": `Enter 1 to ${BLOOD_REQUEST_UNITS_MAX} units`,
    "number.max": `Enter 1 to ${BLOOD_REQUEST_UNITS_MAX} units`,
    "any.required": "Units are required",
  }),
  urgency: Joi.string().valid(...BLOOD_REQUEST_URGENCY).default("normal"),
  // "yyyy-mm-dd" (past date checked in the controller)
  requiredBy: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    "string.pattern.base": "Pick the date it is needed by",
    "any.required": "Pick the date it is needed by",
  }),
  note: Joi.string().trim().max(BLOOD_REQUEST_NOTE_MAX).allow("").default(""),
})

// CHANGED: PATCH /api/blood-bank/requests/:id/reject
const rejectBloodRequestSchema = Joi.object({
  reason: Joi.string().trim().min(3).max(BLOOD_REQUEST_NOTE_MAX).required().messages({
    "string.empty": "Please write a reason",
    "string.min": "Reason must be at least 3 characters",
    "any.required": "Please write a reason",
  }),
})

module.exports = { createBloodRequestSchema, rejectBloodRequestSchema }
