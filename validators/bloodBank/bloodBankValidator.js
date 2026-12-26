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

// CHANGED: camp Profile form - organiser details + partner blood bank (licence no is not editable here)
const campProfileSchema = Joi.object({
  bankName: Joi.string().trim().min(2).max(100).required().messages({
    "string.empty": "Camp name is required",
    "any.required": "Camp name is required",
  }),
  bankType: Joi.string().trim().required().messages({ "string.empty": "Camp type is required" }),
  linkedHospital: Joi.string().trim().allow("").default(""),
  medicalOfficer: Joi.string().trim().min(2).max(50).required().messages({
    "string.empty": "Organiser name is required",
    "any.required": "Organiser name is required",
  }),
  officerRegNo: Joi.string().trim().max(50).required().messages({
    "string.empty": "Organiser registration number is required",
    "any.required": "Organiser registration number is required",
  }),
  phone: Joi.string().trim().pattern(/^[0-9]{10}$/).required().messages({
    "string.empty": "Phone number is required",
    "string.pattern.base": "Phone number must be exactly 10 digits",
  }),
  email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).required().messages({
    "string.empty": "Email is required",
    "string.email": "Please enter a valid email address",
  }),
  city: Joi.string().trim().required().messages({ "string.empty": "City is required" }),
  address: Joi.string().trim().max(300).required().messages({ "string.empty": "Address is required" }),
  about: Joi.string().trim().max(1000).allow("").default(""),
  // "" = no partner yet; otherwise a Mongo id (24 hex characters)
  partnerBankId: Joi.string().trim().hex().length(24).allow("").default("").messages({
    "string.length": "Choose a valid blood bank",
    "string.hex": "Choose a valid blood bank",
  }),
})

// CHANGED: Donation camps - create / edit form
const bloodCampSchema = Joi.object({
  title: Joi.string().trim().min(2).max(100).required().messages({
    "string.empty": "Camp title is required",
    "any.required": "Camp title is required",
  }),
  date: Joi.string().trim().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    "string.empty": "Date is required",
    "string.pattern.base": "Date must be yyyy-mm-dd",
  }),
  startTime: Joi.string().trim().pattern(/^\d{2}:\d{2}$/).required().messages({
    "string.empty": "Start time is required",
    "string.pattern.base": "Start time must be HH:mm",
  }),
  endTime: Joi.string().trim().pattern(/^\d{2}:\d{2}$/).required().messages({
    "string.empty": "End time is required",
    "string.pattern.base": "End time must be HH:mm",
  }),
  venue: Joi.string().trim().max(150).required().messages({ "string.empty": "Venue is required" }),
  city: Joi.string().trim().required().messages({ "string.empty": "City is required" }),
  address: Joi.string().trim().max(300).allow("").default(""),
  note: Joi.string().trim().max(500).allow("").default(""),
  targetUnits: Joi.number().integer().min(1).max(1000).required().messages({
    "number.base": "Target units must be a number",
    "number.min": "Target units must be at least 1",
    "any.required": "Target units are required",
  }),
  // "" = use the partner bank from the camp Profile
  partnerBankId: Joi.string().trim().hex().length(24).allow("").default("").messages({
    "string.length": "Choose a valid blood bank",
    "string.hex": "Choose a valid blood bank",
  }),
})

// CHANGED: cancel a camp
const cancelCampSchema = Joi.object({
  reason: Joi.string().trim().min(5).max(300).required().messages({
    "string.empty": "Reason is required",
    "string.min": "Reason must be at least 5 characters",
  }),
})

module.exports = {
  bloodBankVerificationSchema,
  bloodBankProfileSchema,
  campProfileSchema,
  bloodCampSchema, // CHANGED
  cancelCampSchema, // CHANGED
}
