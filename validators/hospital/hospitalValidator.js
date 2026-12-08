const Joi = require("joi")
const { APP_LANGUAGES, HOSPITAL_SLOT_MINUTES } = require("../../utils/constants.utils.js") // CHANGED: for hospitalSettingsSchema

// Reusable 10 digit phone rule
const phoneRule = Joi.string()
    .trim()
    .pattern(/^[0-9]{10}$/)
    .required()
    .messages({
        "string.empty": "Phone number is required",
        "string.pattern.base": "Phone number must be exactly 10 digits",
        "any.required": "Phone number is required",
    })

// Same fields as the React verification form
const verificationSchema = Joi.object({
    hospitalName: Joi.string().trim().min(2).max(100).required().messages({
        "string.empty": "Hospital name is required",
        "string.min": "Hospital name must be at least 2 characters",
        "string.max": "Hospital name cannot exceed 100 characters",
        "any.required": "Hospital name is required",
    }),
    registrationNo: Joi.string().trim().max(50).required().messages({
        "string.empty": "Registration number is required",
        "string.max": "Registration number cannot exceed 50 characters",
        "any.required": "Registration number is required",
    }),
    hospitalType: Joi.string().trim().required().messages({
        "string.empty": "Hospital type is required",
        "any.required": "Hospital type is required",
    }),
    ownership: Joi.string().trim().required().messages({
        "string.empty": "Ownership is required",
        "any.required": "Ownership is required",
    }),
    establishedYear: Joi.number().integer().min(1800).max(new Date().getFullYear()).required().messages({ "any.required": "Established year is required", }),
    totalBeds: Joi.number().integer().min(1).required().messages({
        "number.min": "Total beds must be at least 1",
        "any.required": "Total beds is required",
    }),
    contactPerson: Joi.string().trim().min(2).max(50).required().messages({
        "string.empty": "Contact person is required",
        "string.min": "Contact person must be at least 2 characters",
        "string.max": "Contact person cannot exceed 50 characters",
        "any.required": "Contact person is required",
    }),
    email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).required().messages({
        "string.empty": "Email is required",
        "string.email": "Please enter a valid email address",
        "any.required": "Email is required",
    }),
    phone: phoneRule,
    emergencyPhone: phoneRule,
    city: Joi.string().trim().required().messages({
        "string.empty": "City is required",
        "any.required": "City is required",
    }),
    pincode: Joi.string()
        .trim()
        .pattern(/^[0-9]{6}$/)
        .required()
        .messages({
            "string.empty": "Pincode is required",
            "string.pattern.base": "Pincode must be exactly 6 digits",
            "any.required": "Pincode is required",
        }),
    address: Joi.string().trim().max(300).required().messages({
        "string.empty": "Address is required",
        "string.max": "Address cannot exceed 300 characters",
        "any.required": "Address is required",
    }),
})

// CHANGED: list of short texts, e.g. ["Cardiology", "ICU"]
const listRule = Joi.array().items(Joi.string().trim().max(100)).max(30)

// CHANGED: Profile update - hospitalName and registrationNo are NOT here,
// so stripUnknown removes them (admin verified those two)
const profileSchema = Joi.object({
  tagline: Joi.string().trim().max(100).allow(""),
  hospitalType: Joi.string().trim().required().messages({
    "string.empty": "Hospital type is required",
    "any.required": "Hospital type is required",
  }),
  ownership: Joi.string().trim().required().messages({
    "string.empty": "Ownership is required",
    "any.required": "Ownership is required",
  }),
  establishedYear: Joi.number().integer().min(1800).max(new Date().getFullYear()).required().messages({
    "any.required": "Established year is required",
  }),
  totalBeds: Joi.number().integer().min(1).required().messages({
    "number.min": "Total beds must be at least 1",
    "any.required": "Total beds is required",
  }),
  email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).required().messages({
    "string.empty": "Email is required",
    "string.email": "Please enter a valid email address",
    "any.required": "Email is required",
  }),
  phone: phoneRule,
  emergencyPhone: phoneRule,
  website: Joi.string().trim().max(200).allow(""),
  address: Joi.string().trim().max(300).required().messages({
    "string.empty": "Address is required",
    "any.required": "Address is required",
  }),
  city: Joi.string().trim().required().messages({
    "string.empty": "City is required",
    "any.required": "City is required",
  }),
  pincode: Joi.string().trim().pattern(/^[0-9]{6}$/).required().messages({
    "string.empty": "Pincode is required",
    "string.pattern.base": "Pincode must be exactly 6 digits",
    "any.required": "Pincode is required",
  }),
  about: Joi.string().trim().max(1000).allow(""),
  openingHours: Joi.string().trim().max(150).allow(""),
  emergency24x7: Joi.boolean(),
  specialities: listRule,
  facilities: listRule,
  insurance: listRule,
  accreditations: listRule,
})

// CHANGED: settings update - all fields optional, send only what changed (same as patientSettingsSchema)
const hospitalSettingsSchema = Joi.object({
  slotMinutes: Joi.number().valid(...HOSPITAL_SLOT_MINUTES).messages({
    "any.only": "Please select a valid slot length",
    "number.base": "Slot length must be a number",
  }),
  maxAppointmentsPerDay: Joi.number().integer().min(1).max(1000).messages({
    "number.base": "Max appointments per day must be a number",
    "number.integer": "Max appointments per day must be a whole number",
    "number.min": "Max appointments per day must be at least 1",
    "number.max": "Max appointments per day cannot be more than 1000",
  }),
  onlineBooking: Joi.boolean(),
  autoConfirm: Joi.boolean(),
  language: Joi.string().valid(...APP_LANGUAGES).messages({
    "any.only": "Please select a valid language",
  }),
})
  .min(1) // empty body is not allowed
  .messages({ "object.min": "Please change at least one setting" })

module.exports = { verificationSchema, profileSchema, hospitalSettingsSchema } // CHANGED: added hospitalSettingsSchema