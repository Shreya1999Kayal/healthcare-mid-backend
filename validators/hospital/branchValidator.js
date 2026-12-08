const Joi = require("joi")
const { BRANCH_STATUS } = require("../../utils/constants.utils.js")

// Add and edit use the same rules
const branchSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required().messages({
    "string.empty": "Branch name is required",
    "string.min": "Branch name must be at least 2 characters",
    "any.required": "Branch name is required",
  }),
  manager: Joi.string().trim().min(2).max(50).required().messages({
    "string.empty": "Manager name is required",
    "any.required": "Manager name is required",
  }),
  city: Joi.string().trim().required().messages({
    "string.empty": "City is required",
    "any.required": "City is required",
  }),
  address: Joi.string().trim().max(300).required().messages({
    "string.empty": "Address is required",
    "any.required": "Address is required",
  }),
  pincode: Joi.string().trim().pattern(/^[0-9]{6}$/).required().messages({
    "string.pattern.base": "Pincode must be exactly 6 digits",
    "any.required": "Pincode is required",
  }),
  phone: Joi.string().trim().pattern(/^[0-9]{10}$/).required().messages({
    "string.pattern.base": "Phone number must be exactly 10 digits",
    "any.required": "Phone number is required",
  }),
  beds: Joi.number().integer().min(1).required().messages({
    "number.min": "Total beds must be at least 1",
    "number.integer": "Total beds must be a whole number",
    "any.required": "Total beds is required",
  }),
  emergency24x7: Joi.boolean().default(false),
  // CHANGED: picked on the map; no default, so editing without a pin keeps the old one
  lat: Joi.number().min(-90).max(90).allow(null).messages({ "number.base": "Pick the location on the map" }),
  lng: Joi.number().min(-180).max(180).allow(null).messages({ "number.base": "Pick the location on the map" }),
})

const branchStatusSchema = Joi.object({
  status: Joi.string()
    .valid(...Object.values(BRANCH_STATUS))
    .required()
    .messages({
      "any.only": "Status must be active or inactive",
      "any.required": "Status is required",
    }),
})

module.exports = { branchSchema, branchStatusSchema }
