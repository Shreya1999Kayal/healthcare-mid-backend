const Joi = require("joi")
const {
  PRESCRIPTION_DIAGNOSIS_MAX,
  PRESCRIPTION_ADVICE_MAX,
  PRESCRIPTION_MEDICINES_MAX,
} = require("../../utils/constants.utils.js")

// CHANGED: one medicine row, every field required
const medicineSchema = Joi.object({
  name: Joi.string().trim().max(100).required().messages({
    "string.empty": "Medicine name is required",
    "any.required": "Medicine name is required",
  }),
  dose: Joi.string().trim().max(50).required().messages({
    "string.empty": "Dose is required",
    "any.required": "Dose is required",
  }),
  timing: Joi.string().trim().max(100).required().messages({
    "string.empty": "Timing is required",
    "any.required": "Timing is required",
  }),
  days: Joi.number().integer().min(1).max(365).required().messages({
    "number.base": "Days must be a number",
    "number.min": "Days must be at least 1",
    "any.required": "Days is required",
  }),
})

// CHANGED: shared fields for create + update
const prescriptionFields = {
  diagnosis: Joi.string().trim().max(PRESCRIPTION_DIAGNOSIS_MAX).required().messages({
    "string.empty": "Diagnosis is required",
    "string.max": `Diagnosis cannot exceed ${PRESCRIPTION_DIAGNOSIS_MAX} characters`,
    "any.required": "Diagnosis is required",
  }),
  medicines: Joi.array().items(medicineSchema).min(1).max(PRESCRIPTION_MEDICINES_MAX).required().messages({
    "array.min": "Add at least 1 medicine",
    "array.max": `Max ${PRESCRIPTION_MEDICINES_MAX} medicines`,
    "any.required": "Add at least 1 medicine",
  }),
  advice: Joi.string().trim().max(PRESCRIPTION_ADVICE_MAX).allow("").default("").messages({
    "string.max": `Advice cannot exceed ${PRESCRIPTION_ADVICE_MAX} characters`,
  }),
  followUpDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).allow("").default("").messages({
    "string.pattern.base": "Follow-up date must be yyyy-mm-dd",
  }),
}

// CHANGED: create needs the appointment
const createPrescriptionSchema = Joi.object({
  appointmentId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required().messages({
    "string.empty": "Appointment is required",
    "string.pattern.base": "Appointment is not valid",
    "any.required": "Appointment is required",
  }),
  ...prescriptionFields,
})

// CHANGED: update can't move it to another appointment
const updatePrescriptionSchema = Joi.object(prescriptionFields)

module.exports = {
  createPrescriptionSchema,
  updatePrescriptionSchema,
}
