const Joi = require("joi")
const {
  EMERGENCY_REQUEST_TYPES,
  EMERGENCY_REQUEST_STATUS,
  BED_CATEGORIES,
  EMERGENCY_REQUEST_NOTE_MAX,
  EMERGENCY_ETA_MAX,
} = require("../../utils/constants.utils.js")

// CHANGED: new file
const idField = Joi.string().hex().length(24).messages({
  "string.hex": "Pick a valid option",
  "string.length": "Pick a valid option",
})

const latField = Joi.number().min(-90).max(90).messages({ "number.base": "Location is not valid" })
const lngField = Joi.number().min(-180).max(180).messages({ "number.base": "Location is not valid" })

// Patient: Request ambulance / I'm coming / Book bed
const createEmergencyRequestSchema = Joi.object({
  hospitalId: idField.required().messages({ "any.required": "Hospital is required" }),
  branchId: idField.required().messages({ "any.required": "Pick the ER branch" }),
  type: Joi.string()
    .valid(...Object.values(EMERGENCY_REQUEST_TYPES))
    .required()
    .messages({ "any.only": "Unknown request type", "any.required": "Request type is required" }),
  // only Book bed needs it, other types drop it
  bedCategory: Joi.string()
    .valid(...BED_CATEGORIES)
    .when("type", { is: EMERGENCY_REQUEST_TYPES.BED, then: Joi.required(), otherwise: Joi.strip() })
    .messages({ "any.only": "Pick a bed type", "any.required": "Pick a bed type" }),
  etaMinutes: Joi.number().integer().min(0).max(EMERGENCY_ETA_MAX).allow(null).default(null).messages({
    "number.max": `ETA can be at most ${EMERGENCY_ETA_MAX} minutes`,
  }),
  note: Joi.string().trim().max(EMERGENCY_REQUEST_NOTE_MAX).allow("").default(""),
  lat: latField.allow(null).default(null),
  lng: lngField.allow(null).default(null),
})

// Patient: live location update
const requestLocationSchema = Joi.object({
  lat: latField.required().messages({ "any.required": "Location is required" }),
  lng: lngField.required().messages({ "any.required": "Location is required" }),
})

// Hospital: Accept / Reject / Complete
const requestStatusSchema = Joi.object({
  status: Joi.string()
    .valid(EMERGENCY_REQUEST_STATUS.ACCEPTED, EMERGENCY_REQUEST_STATUS.REJECTED, EMERGENCY_REQUEST_STATUS.COMPLETED)
    .required()
    .messages({ "any.only": "Unknown status", "any.required": "Status is required" }),
  ambulanceId: idField.allow("").default(""), // accept ambulance request
  wardId: idField.allow("").default(""), // accept bed request
  hospitalNote: Joi.string().trim().max(EMERGENCY_REQUEST_NOTE_MAX).allow("").default(""),
})

// Driver's phone sends its location
const trackLocationSchema = Joi.object({
  lat: latField.required().messages({ "any.required": "Location is required" }),
  lng: lngField.required().messages({ "any.required": "Location is required" }),
})

module.exports = {
  createEmergencyRequestSchema,
  requestLocationSchema,
  requestStatusSchema,
  trackLocationSchema,
}
