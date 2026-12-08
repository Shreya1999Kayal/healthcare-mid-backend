const Joi = require("joi")
const { BLOOD_GROUPS, PATIENT_GENDERS, PATIENT_AGE_MIN, PATIENT_AGE_MAX, APP_LANGUAGES } = require("../../utils/constants.utils.js") // CHANGED: added APP_LANGUAGES

// Same helper as doctorValidator: required text with simple messages
const requiredText = (label, max) =>
  Joi.string().trim().max(max).required().messages({
    "string.empty": `${label} is required`,
    "string.max": `${label} cannot exceed ${max} characters`,
    "any.required": `${label} is required`,
  })

// Used by both POST (add) and PUT (edit): React always sends the whole form
// name / email / phone are removed by stripUnknown (they belong to User)
const patientProfileSchema = Joi.object({
  age: Joi.number().integer().min(PATIENT_AGE_MIN).max(PATIENT_AGE_MAX).required().messages({
    "number.base": "Age must be a number",
    "number.min": `Age must be between ${PATIENT_AGE_MIN} and ${PATIENT_AGE_MAX}`,
    "number.max": `Age must be between ${PATIENT_AGE_MIN} and ${PATIENT_AGE_MAX}`,
    "any.required": "Age is required",
  }),
  gender: Joi.string().valid(...PATIENT_GENDERS).required().messages({
    "any.only": "Please select a valid gender",
    "any.required": "Gender is required",
  }),
  bloodGroup: Joi.string().valid(...BLOOD_GROUPS).required().messages({
    "any.only": "Please select a valid blood group",
    "any.required": "Blood group is required",
  }),
  address: requiredText("Address", 300),
  emergencyName: requiredText("Emergency contact name", 50),
  emergencyPhone: Joi.string()
    .trim()
    .pattern(/^[0-9]{10}$/)
    .required()
    .messages({
      "string.empty": "Emergency phone number is required",
      "string.pattern.base": "Emergency phone number must be exactly 10 digits",
      "any.required": "Emergency phone number is required",
    }),
})

// CHANGED: settings update - all fields optional, send only what changed (same as doctor settingsSchema)
const patientSettingsSchema = Joi.object({
  language: Joi.string().valid(...APP_LANGUAGES).messages({
    "any.only": "Please select a valid language",
  }),
  shareRecordsWithDoctor: Joi.boolean(),
})
  .min(1) // empty body is not allowed
  .messages({ "object.min": "Please change at least one setting" })

module.exports = { patientProfileSchema, patientSettingsSchema } // CHANGED: added patientSettingsSchema
