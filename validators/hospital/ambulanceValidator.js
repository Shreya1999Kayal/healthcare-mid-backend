const Joi = require("joi")
const { AMBULANCE_TYPES, AMBULANCE_STATUS, AMBULANCE_EQUIPMENT } = require("../../utils/constants.utils.js")

// CHANGED: add and edit use the same rules (status and trip are NOT sent here)
const ambulanceSchema = Joi.object({
  vehicleNo: Joi.string().trim().uppercase().min(4).max(20).required().messages({
    "string.empty": "Vehicle number is required",
    "any.required": "Vehicle number is required",
  }),
  type: Joi.string()
    .valid(...AMBULANCE_TYPES)
    .required()
    .messages({
      "any.only": "Pick an ambulance type",
      "any.required": "Ambulance type is required",
    }),
  driver: Joi.string().trim().min(2).max(100).required().messages({
    "string.empty": "Driver name is required",
    "any.required": "Driver name is required",
  }),
  driverPhone: Joi.string()
    .trim()
    .pattern(/^[0-9]{10}$/)
    .required()
    .messages({
      "string.pattern.base": "Phone number must be exactly 10 digits",
      "any.required": "Driver phone is required",
    }),
  lastServiced: Joi.date().required().messages({
    "date.base": "Pick the last service date",
    "any.required": "Last service date is required",
  }),
  equipment: Joi.array()
    .items(Joi.string().valid(...AMBULANCE_EQUIPMENT))
    .default([])
    .messages({ "any.only": "Unknown equipment item" }),
})

// CHANGED: body for Dispatch
const ambulanceTripSchema = Joi.object({
  patient: Joi.string().trim().min(2).max(100).required().messages({
    "string.empty": "Patient name is required",
    "any.required": "Patient name is required",
  }),
  pickup: Joi.string().trim().min(2).max(200).required().messages({
    "string.empty": "Pickup place is required",
    "any.required": "Pickup place is required",
  }),
})

// CHANGED: Send to maintenance / Back in service ("on-duty" only comes from Dispatch)
const ambulanceStatusSchema = Joi.object({
  status: Joi.string()
    .valid(AMBULANCE_STATUS.AVAILABLE, AMBULANCE_STATUS.MAINTENANCE)
    .required()
    .messages({
      "any.only": "Status must be available or maintenance",
      "any.required": "Status is required",
    }),
})

module.exports = { ambulanceSchema, ambulanceTripSchema, ambulanceStatusSchema }
