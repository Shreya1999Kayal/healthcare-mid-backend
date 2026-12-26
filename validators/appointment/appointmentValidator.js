const Joi = require("joi")
const { APPOINTMENT_STATUS, APPOINTMENT_REASON_MAX } = require("../../utils/constants.utils.js")

const objectId = (label) =>
  Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required().messages({
    "string.empty": `${label} is required`,
    "string.pattern.base": `${label} is not valid`,
    "any.required": `${label} is required`,
  })

const bookAppointmentSchema = Joi.object({
  doctorId: objectId("Doctor"),
  chamberId: objectId("Chamber"),
  date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    "string.empty": "Date is required",
    "string.pattern.base": "Date must be yyyy-mm-dd",
    "any.required": "Date is required",
  }),
  time: Joi.string().trim().pattern(/^\d{1,2}:\d{2} (AM|PM)$/).required().messages({
    "string.empty": "Slot is required",
    "string.pattern.base": "Please pick a valid slot",
    "any.required": "Slot is required",
  }),
  reason: Joi.string().trim().max(APPOINTMENT_REASON_MAX).allow("").default("").messages({
    "string.max": `Reason cannot exceed ${APPOINTMENT_REASON_MAX} characters`,
  }),
})

const cancelAppointmentSchema = Joi.object({
  cancelReason: Joi.string().trim().max(200).allow("").default(""),
})

const appointmentStatusSchema = Joi.object({
  status: Joi.string()
    .valid(
      APPOINTMENT_STATUS.CONFIRMED,
      APPOINTMENT_STATUS.COMPLETED,
      APPOINTMENT_STATUS.CANCELLED,
      APPOINTMENT_STATUS.NO_SHOW, // CHANGED
    )
    .required()
    .messages({
      "any.only": "Please select a valid status",
      "any.required": "Status is required",
    }),
  cancelReason: Joi.string().trim().max(200).allow("").default(""),
})

// CHANGED: reschedule -> new date + time, chamber optional (same doctor checked in controller)
const rescheduleAppointmentSchema = Joi.object({
  chamberId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).messages({
    "string.pattern.base": "Chamber is not valid",
  }),
  date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    "string.empty": "Date is required",
    "string.pattern.base": "Date must be yyyy-mm-dd",
    "any.required": "Date is required",
  }),
  time: Joi.string().trim().pattern(/^\d{1,2}:\d{2} (AM|PM)$/).required().messages({
    "string.empty": "Slot is required",
    "string.pattern.base": "Please pick a valid slot",
    "any.required": "Slot is required",
  }),
})

module.exports = {
  bookAppointmentSchema,
  cancelAppointmentSchema,
  rescheduleAppointmentSchema, // CHANGED
  appointmentStatusSchema,
}
