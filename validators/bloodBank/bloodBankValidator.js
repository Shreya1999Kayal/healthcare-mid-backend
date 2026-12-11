const Joi = require("joi")

// CHANGED: same fields as the React blood bank verification form
const bloodBankVerificationSchema = Joi.object({
  bankName: Joi.string().trim().min(2).max(100).required().messages({
    "string.empty": "Blood bank name is required",
    "any.required": "Blood bank name is required",
  }),
  licenceNo: Joi.string().trim().max(50).required().messages({
    "string.empty": "Licence number is required",
    "any.required": "Licence number is required",
  }),
  bankType: Joi.string().trim().required().messages({
    "string.empty": "Blood bank type is required",
    "any.required": "Blood bank type is required",
  }),
  linkedHospital: Joi.string().trim().allow("").default(""),
  establishedYear: Joi.number().integer().min(1900).max(new Date().getFullYear()).required().messages({
    "any.required": "Established year is required",
  }),
  medicalOfficer: Joi.string().trim().min(2).max(50).required().messages({
    "string.empty": "Medical officer is required",
    "any.required": "Medical officer is required",
  }),
  officerRegNo: Joi.string().trim().max(50).required().messages({
    "string.empty": "Officer registration number is required",
    "any.required": "Officer registration number is required",
  }),
  email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).required().messages({
    "string.empty": "Email is required",
    "string.email": "Please enter a valid email address",
  }),
  phone: Joi.string().trim().pattern(/^[0-9]{10}$/).required().messages({
    "string.empty": "Phone number is required",
    "string.pattern.base": "Phone number must be exactly 10 digits",
  }),
  city: Joi.string().trim().required().messages({ "string.empty": "City is required" }),
  pincode: Joi.string().trim().pattern(/^[0-9]{6}$/).required().messages({
    "string.empty": "Pincode is required",
    "string.pattern.base": "Pincode must be exactly 6 digits",
  }),
  address: Joi.string().trim().max(300).required().messages({ "string.empty": "Address is required" }),
})

// CHANGED: Profile form (licence no is not editable here)
const bloodBankProfileSchema = Joi.object({
  bankName: Joi.string().trim().min(2).max(100).required().messages({
    "string.empty": "Blood bank name is required",
    "any.required": "Blood bank name is required",
  }),
  bankType: Joi.string().trim().required().messages({ "string.empty": "Blood bank type is required" }),
  linkedHospital: Joi.string().trim().allow("").default(""),
  phone: Joi.string().trim().pattern(/^[0-9]{10}$/).required().messages({
    "string.empty": "Phone number is required",
    "string.pattern.base": "Phone number must be exactly 10 digits",
  }),
  email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).required().messages({
    "string.empty": "Email is required",
    "string.email": "Please enter a valid email address",
  }),
  timings: Joi.string().trim().max(100).required().messages({ "string.empty": "Timings are required" }),
  city: Joi.string().trim().required().messages({ "string.empty": "City is required" }),
  address: Joi.string().trim().max(300).required().messages({ "string.empty": "Address is required" }),
  about: Joi.string().trim().max(1000).allow("").default(""),
})

module.exports = { bloodBankVerificationSchema, bloodBankProfileSchema } // CHANGED: + bloodBankProfileSchema
