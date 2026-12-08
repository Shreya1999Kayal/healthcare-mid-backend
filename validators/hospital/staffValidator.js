const Joi = require("joi")
const { STAFF_STATUS, STAFF_SHIFTS, STAFF_PERMISSIONS } = require("../../utils/constants.utils.js")

// CHANGED: new file, add and edit use the same rules (like departmentSchema)
const staffSchema = Joi.object({
  name: Joi.string().trim().min(2).max(50).required().messages({
    "string.empty": "Name is required",
    "any.required": "Name is required",
  }),
  email: Joi.string().trim().email().required().messages({
    "string.empty": "Email is required",
    "string.email": "Enter a valid email",
    "any.required": "Email is required",
  }),
  phone: Joi.string().trim().pattern(/^[0-9]{10}$/).required().messages({
    "string.empty": "Phone number is required",
    "string.pattern.base": "Phone number must be exactly 10 digits",
    "any.required": "Phone number is required",
  }),
  designation: Joi.string().trim().min(2).max(50).required().messages({
    "string.empty": "Designation is required",
    "any.required": "Designation is required",
  }),
  department: Joi.string().trim().allow("").max(100),
  shift: Joi.string().valid(...STAFF_SHIFTS).messages({
    "any.only": "Shift must be morning, evening or night",
  }),
  permissions: Joi.array().items(Joi.string().valid(...STAFF_PERMISSIONS)).default([]).messages({
    "any.only": "Invalid permission",
  }),
  status: Joi.string().valid(...Object.values(STAFF_STATUS)).messages({
    "any.only": "Status must be active or inactive",
  }),
})

module.exports = { staffSchema }
