const Joi = require("joi")
const { BLOOD_GROUPS, DONOR_GENDERS, DONOR_RULES, CAMP_MARK_STATUS } = require("../../utils/constants.utils.js")

// CHANGED: camp Donors
const objectId = Joi.string().hex().length(24).messages({
  "string.hex": "Choose a valid id",
  "string.length": "Choose a valid id",
})

const campOutsiderSchema = Joi.object({
  bloodCampId: objectId.required().messages({ "any.required": "Choose a camp" }),
  name: Joi.string().trim().min(2).max(50).required().messages({
    "string.empty": "Name is required",
    "string.min": "Name must be at least 2 characters",
  }),
  phone: Joi.string().trim().pattern(/^[0-9]{10}$/).required().messages({
    "string.empty": "Phone is required",
    "string.pattern.base": "Phone number must be exactly 10 digits",
  }),
  bloodGroup: Joi.string().valid(...BLOOD_GROUPS).required().messages({ "any.only": "Choose a valid blood group" }),
  age: Joi.number().integer().min(DONOR_RULES.MIN_AGE).max(DONOR_RULES.MAX_AGE).required().messages({
    "number.base": "Age must be a number",
    "number.min": `Age must be at least ${DONOR_RULES.MIN_AGE}`,
    "number.max": `Age must be at most ${DONOR_RULES.MAX_AGE}`,
  }),
  gender: Joi.string().valid(...DONOR_GENDERS).required().messages({ "any.only": "Choose a gender" }),
})

const campInviteSchema = Joi.object({
  bloodCampId: objectId.required().messages({ "any.required": "Choose a camp" }),
  donorIds: Joi.array().items(objectId).min(1).max(50).required().messages({
    "array.min": "Pick at least one donor",
    "array.max": "You can invite up to 50 donors at once",
  }),
})

// units only for "donated", reason only for "deferred" (other values are dropped)
const campDonorStatusSchema = Joi.object({
  status: Joi.string().valid(...CAMP_MARK_STATUS).required().messages({ "any.only": "Choose a valid status" }),
  unitsDonated: Joi.when("status", {
    is: "donated",
    then: Joi.number().integer().min(1).max(2).required().messages({
      "any.required": "Units are required",
      "number.min": "Units must be at least 1",
      "number.max": "Units can be at most 2",
    }),
    otherwise: Joi.strip(),
  }),
  deferReason: Joi.when("status", {
    is: "deferred",
    then: Joi.string().trim().min(3).max(200).required().messages({
      "string.empty": "Reason is required",
      "string.min": "Reason must be at least 3 characters",
    }),
    otherwise: Joi.strip(),
  }),
})

// CHANGED: correct the units of a donated donor
const campDonorUnitsSchema = Joi.object({
  unitsDonated: Joi.number().integer().min(1).max(2).required().messages({
    "any.required": "Units are required",
    "number.min": "Units must be at least 1",
    "number.max": "Units can be at most 2",
  }),
})

const campRespondSchema = Joi.object({
  accept: Joi.boolean().required().messages({ "any.required": "Accept or decline is required" }),
})

module.exports = { campOutsiderSchema, campInviteSchema, campDonorStatusSchema, campDonorUnitsSchema, campRespondSchema } // CHANGED
