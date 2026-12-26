const Joi = require("joi")
const {
  BLOOD_GROUPS,
  BLOOD_COMPONENTS,
  BLOOD_REQUEST_URGENCY,
  BLOOD_REQUEST_UNITS_MAX,
  BLOOD_REQUEST_NOTE_MAX,
} = require("../../utils/constants.utils.js")

// CHANGED: POST /api/patient/blood-requests (form-data, so numbers come as text -> convert: true)
const createPatientBloodRequestSchema = Joi.object({
  // CHANGED: replaces bloodBankId. Text like '[{"targetType":"hospital","targetId":"..."}]'
  targets: Joi.string().required().messages({
    "string.empty": "Pick at least one hospital, blood bank or donor",
    "any.required": "Pick at least one hospital, blood bank or donor",
  }),
  patient: Joi.string().trim().max(100).required().messages({
    "string.empty": "Patient name is required",
    "any.required": "Patient name is required",
  }),
  hospitalName: Joi.string().trim().max(150).required().messages({
    "string.empty": "Hospital name is required",
    "any.required": "Hospital name is required",
  }),
  hospitalCity: Joi.string().trim().max(100).required().messages({
    "string.empty": "Hospital city is required",
    "any.required": "Hospital city is required",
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
  requiredBy: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    "string.pattern.base": "Pick the date it is needed by",
    "any.required": "Pick the date it is needed by",
  }),
  note: Joi.string().trim().max(BLOOD_REQUEST_NOTE_MAX).allow("").default(""),
})

module.exports = { createPatientBloodRequestSchema }
