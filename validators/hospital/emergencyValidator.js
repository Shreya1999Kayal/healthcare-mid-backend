const Joi = require("joi")
const {
  EMERGENCY_PRIORITIES,
  EMERGENCY_CASE_TYPES,
  ARRIVAL_MODES,
  EMERGENCY_STATUS,
} = require("../../utils/constants.utils.js")

// CHANGED: id from a select ("" = not picked)
const idField = Joi.string().hex().length(24).messages({
  "string.hex": "Pick a valid option",
  "string.length": "Pick a valid option",
})
const optionalId = idField.allow("")

// CHANGED: fields that Register and Edit both have
const caseDetails = {
  patient: Joi.string().trim().max(100).allow("").default(""),
  age: Joi.number().integer().min(0).max(120).allow(null).default(null).messages({
    "number.min": "Enter an age between 0 and 120",
    "number.max": "Enter an age between 0 and 120",
  }),
  gender: Joi.string().trim().max(20).default("Not known"),
  caseType: Joi.string()
    .valid(...EMERGENCY_CASE_TYPES)
    .required()
    .messages({ "any.only": "Pick the case type", "any.required": "Case type is required" }),
  priority: Joi.string()
    .valid(...EMERGENCY_PRIORITIES)
    .required()
    .messages({ "any.only": "Pick the priority", "any.required": "Priority is required" }),
  complaint: Joi.string().trim().min(2).max(300).required().messages({
    "string.empty": "Write what happened",
    "any.required": "Write what happened",
  }),
  branchId: idField.required().messages({ "string.empty": "Pick the branch", "any.required": "Pick the branch" }),
  departmentId: optionalId.default(""),
}

// CHANGED: Register case
const emergencyCaseSchema = Joi.object({
  ...caseDetails,
  arrivalMode: Joi.string()
    .valid(...Object.values(ARRIVAL_MODES))
    .required()
    .messages({ "any.only": "Pick how the patient is coming", "any.required": "Pick how the patient is coming" }),
  ambulanceId: optionalId.default(""), // our ambulance
  ambulanceNo: Joi.string().trim().uppercase().max(20).allow("").default(""), // outside ambulance
  pickup: Joi.string().trim().max(200).allow("").default(""), // needed for our ambulance
})

// CHANGED: Edit (how the patient came can't change)
const emergencyEditSchema = Joi.object(caseDetails)

// CHANGED: department + doctor on the card
const emergencyAssignSchema = Joi.object({
  departmentId: optionalId.required(),
  assignedDoctor: Joi.string().trim().max(100).allow("").required(),
})

// CHANGED: Mark arrived / Start treatment / Admit / Discharge / Transfer
const emergencyStatusSchema = Joi.object({
  status: Joi.string()
    .valid(...Object.values(EMERGENCY_STATUS))
    .required()
    .messages({ "any.only": "Unknown status", "any.required": "Status is required" }),
  wardId: optionalId.default(""), // Admit
  departmentId: optionalId.default(""), // Admit
  transferTo: Joi.string().trim().max(150).allow("").default(""), // Transfer
  note: Joi.string().trim().max(200).allow("").default(""),
})

// CHANGED: ER accepting / diverting for one branch
const erStatusSchema = Joi.object({
  accepting: Joi.boolean().required().messages({ "any.required": "accepting is required" }),
})

module.exports = {
  emergencyCaseSchema,
  emergencyEditSchema,
  emergencyAssignSchema,
  emergencyStatusSchema,
  erStatusSchema,
}
