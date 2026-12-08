const Joi = require("joi")
const {
  MEDICAL_RECORD_TYPES,
  MEDICAL_RECORD_TITLE_MAX,
  MEDICAL_RECORD_NOTES_MAX,
} = require("../../utils/constants.utils.js")

// CHANGED: new file. Body comes from multipart form-data (all strings), Joi converts them

// CHANGED: shared optional fields for create + update
const optionalFields = {
  doctorName: Joi.string().trim().max(100).allow("").messages({
    "string.max": "Doctor name cannot exceed 100 characters",
  }),
  hospitalName: Joi.string().trim().max(150).allow("").messages({
    "string.max": "Hospital / lab name cannot exceed 150 characters",
  }),
  notes: Joi.string().trim().max(MEDICAL_RECORD_NOTES_MAX).allow("").messages({
    "string.max": `Notes cannot exceed ${MEDICAL_RECORD_NOTES_MAX} characters`,
  }),
}

// CHANGED: create -> title, type, date required (file is checked in the controller)
const createMedicalRecordSchema = Joi.object({
  title: Joi.string().trim().max(MEDICAL_RECORD_TITLE_MAX).required().messages({
    "string.empty": "Title is required",
    "string.max": `Title cannot exceed ${MEDICAL_RECORD_TITLE_MAX} characters`,
    "any.required": "Title is required",
  }),
  recordType: Joi.string().valid(...MEDICAL_RECORD_TYPES).required().messages({
    "any.only": "Please choose a valid record type",
    "string.empty": "Record type is required",
    "any.required": "Record type is required",
  }),
  recordDate: Joi.date().max("now").required().messages({
    "date.base": "Record date is not valid",
    "date.max": "Record date cannot be in the future",
    "any.required": "Record date is required",
  }),
  ...optionalFields,
})

// update -> send only what changed; file is optional
const updateMedicalRecordSchema = Joi.object({
  title: Joi.string().trim().max(MEDICAL_RECORD_TITLE_MAX).messages({
    "string.empty": "Title cannot be empty",
    "string.max": `Title cannot exceed ${MEDICAL_RECORD_TITLE_MAX} characters`,
  }),
  recordType: Joi.string().valid(...MEDICAL_RECORD_TYPES).messages({
    "any.only": "Please choose a valid record type",
  }),
  recordDate: Joi.date().max("now").messages({
    "date.base": "Record date is not valid",
    "date.max": "Record date cannot be in the future",
  }),
  doctorName: optionalFields.doctorName,
  hospitalName: optionalFields.hospitalName,
  notes: optionalFields.notes,
})

module.exports = {
  createMedicalRecordSchema,
  updateMedicalRecordSchema,
}
