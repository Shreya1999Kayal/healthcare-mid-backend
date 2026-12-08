const Joi = require("joi")
const { DEPARTMENT_STATUS } = require("../../utils/constants.utils.js")

// Add and edit use the same rules
const departmentSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required().messages({
    "string.empty": "Department is required",
    "any.required": "Department is required",
  }),
  head: Joi.string().trim().min(2).max(50).required().messages({
    "string.empty": "Head doctor is required",
    "any.required": "Head doctor is required",
  }),
  doctors: Joi.number().integer().min(1).required().messages({
    "number.min": "Add at least 1 doctor",
    "number.integer": "Number of doctors must be a whole number",
    "any.required": "Number of doctors is required",
  }),
  floor: Joi.string().trim().max(100).required().messages({
    "string.empty": "Floor is required",
    "any.required": "Floor is required",
  }),
  phone: Joi.string().trim().allow("").pattern(/^[0-9]{10}$/).messages({
    "string.pattern.base": "Phone number must be exactly 10 digits",
  }),
  opdTimings: Joi.string().trim().max(100).required().messages({
    "string.empty": "OPD timings are required",
    "any.required": "OPD timings are required",
  }),
  services: Joi.array().items(Joi.string().trim()).default([]),
})

const departmentStatusSchema = Joi.object({
  status: Joi.string()
    .valid(...Object.values(DEPARTMENT_STATUS))
    .required()
    .messages({
      "any.only": "Status must be open or closed",
      "any.required": "Status is required",
    }),
})

module.exports = { departmentSchema, departmentStatusSchema }
