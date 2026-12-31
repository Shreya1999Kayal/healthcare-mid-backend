const Joi = require("joi")
const { BED_CATEGORIES, WARD_FACILITIES } = require("../../utils/constants.utils.js") // CHANGED

// CHANGED: add and edit use the same rules
const wardSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required().messages({
    "string.empty": "Ward name is required",
    "any.required": "Ward name is required",
  }),
  category: Joi.string()
    .valid(...BED_CATEGORIES)
    .required()
    .messages({
      "any.only": "Pick a bed type",
      "any.required": "Bed type is required",
    }),
  floor: Joi.string().trim().max(100).required().messages({
    "string.empty": "Floor is required",
    "any.required": "Floor is required",
  }),
  total: Joi.number().integer().min(1).required().messages({
    "number.min": "Add at least 1 bed",
    "number.integer": "Total beds must be a whole number",
    "any.required": "Total beds is required",
  }),
  // can't be more than total
  occupied: Joi.number().integer().min(0).max(Joi.ref("total")).default(0).messages({
    "number.min": "Occupied beds can't be negative",
    "number.max": "Occupied can't be more than total beds",
  }),
  pricePerDay: Joi.number().min(0).required().messages({
    "number.min": "Price can't be negative",
    "any.required": "Price per day is required",
  }),
  // CHANGED: can't be more than total beds (Ward B had 150 beds but 159 ventilators)
  ventilators: Joi.number().integer().min(0).max(Joi.ref("total")).default(0).messages({
    "number.min": "Ventilators can't be negative",
    "number.max": "Ventilators can't be more than total beds",
  }),
  // CHANGED: only names from the list, each one once
  facilities: Joi.array()
    .items(Joi.string().valid(...WARD_FACILITIES))
    .unique()
    .messages({
      "any.only": "Pick facilities from the list",
      "array.unique": "Same facility is added twice",
    }),
})

// CHANGED: 1 = admit, -1 = discharge
const wardOccupiedSchema = Joi.object({
  change: Joi.number().valid(1, -1).required().messages({
    "any.only": "Change must be 1 (admit) or -1 (discharge)",
    "any.required": "Change is required",
  }),
})

module.exports = { wardSchema, wardOccupiedSchema }
