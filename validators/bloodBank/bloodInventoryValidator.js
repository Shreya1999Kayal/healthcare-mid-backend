const Joi = require("joi")
const { BLOOD_GROUPS } = require("../../utils/constants.utils.js")

// CHANGED: PATCH /api/blood-bank/inventory/units
const updateBloodUnitsSchema = Joi.object({
  group: Joi.string()
    .valid(...BLOOD_GROUPS)
    .required()
    .messages({
      "any.only": "Invalid blood group",
      "any.required": "Blood group is required",
    }),
  totalUnits: Joi.number().integer().min(0).required().messages({
    "number.base": "Units must be a number",
    "number.integer": "Units must be a whole number",
    "number.min": "Units can't be less than 0",
    "any.required": "Units are required",
  }),
})

// CHANGED: PATCH /api/blood-bank/inventory/low-limit (same 1 to 50 rule as React Settings)
const updateLowStockLimitSchema = Joi.object({
  lowStockLimit: Joi.number().integer().min(1).max(50).required().messages({
    "number.base": "Enter a whole number from 1 to 50",
    "number.integer": "Enter a whole number from 1 to 50",
    "number.min": "Enter a whole number from 1 to 50",
    "number.max": "Enter a whole number from 1 to 50",
    "any.required": "Low stock limit is required",
  }),
})

module.exports = { updateBloodUnitsSchema, updateLowStockLimitSchema }
