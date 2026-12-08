const Joi = require("joi")
const { APPOINTMENT_REASON_MAX } = require("../../utils/constants.utils.js")

// CHANGED: new file, same rules as appointmentValidator

const objectId = (label) =>
  Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required().messages({
    "string.empty": `${label} is required`,
    "string.pattern.base": `${label} is not valid`,
    "any.required": `${label} is required`,
  })

const requiredText = (label) =>
  Joi.string().trim().required().messages({
    "string.empty": `${label} is required`,
    "any.required": `${label} is required`,
  })

// Same body as old book appointment
const createOrderSchema = Joi.object({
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

// Names are exactly what Razorpay Checkout gives React
const verifyPaymentSchema = Joi.object({
  razorpay_order_id: requiredText("Order id"),
  razorpay_payment_id: requiredText("Payment id"),
  razorpay_signature: requiredText("Signature"),
})

const paymentFailedSchema = Joi.object({
  razorpay_order_id: requiredText("Order id"),
})

module.exports = {
  createOrderSchema,
  verifyPaymentSchema,
  paymentFailedSchema,
}
