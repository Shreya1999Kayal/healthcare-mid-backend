const Joi = require("joi")
const { BLOOD_GROUPS, DONOR_GENDERS, DONOR_RULES } = require("../../utils/constants.utils.js")

const requiredText = (label, max) =>
  Joi.string().trim().max(max).required().messages({
    "string.empty": `${label} is required`,
    "string.max": `${label} cannot exceed ${max} characters`,
    "any.required": `${label} is required`,
  })

const verificationSchema = Joi.object({
  fullName: requiredText("Full name", 50),
  dateOfBirth: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    "string.pattern.base": "Date of birth must use yyyy-mm-dd format",
    "any.required": "Date of birth is required",
  }),
  gender: Joi.string().valid(...DONOR_GENDERS).required(),
  bloodGroup: Joi.string().valid(...BLOOD_GROUPS).required(),
  weight: Joi.number().min(DONOR_RULES.MIN_WEIGHT).required().messages({
    "number.min": `Donors must weigh at least ${DONOR_RULES.MIN_WEIGHT} kg`,
    "any.required": "Weight is required",
  }),
  phone: Joi.string().trim().pattern(/^[0-9]{10}$/).required().messages({
    "string.pattern.base": "Phone number must be exactly 10 digits",
    "any.required": "Phone number is required",
  }),
  email: Joi.string().trim().lowercase().email().required(),
  city: requiredText("City", 100),
  pincode: Joi.string().trim().pattern(/^[0-9]{6}$/).required().messages({
    "string.pattern.base": "Pincode must be exactly 6 digits",
    "any.required": "Pincode is required",
  }),
  address: requiredText("Address", 300),
})

const donorProfileSchema = Joi.object({
  fullName: requiredText("Full name", 50),
  // CHANGED: bloodGroup removed - only the verified report can set it
  phone: Joi.string().trim().pattern(/^[0-9]{10}$/).required().messages({
    "string.pattern.base": "Phone number must be exactly 10 digits",
  }),
  city: requiredText("City", 100),
  bio: Joi.string().trim().max(500).allow("").required(),
  available: Joi.boolean().required(),
})

module.exports = { verificationSchema, donorProfileSchema }
