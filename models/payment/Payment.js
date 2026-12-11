const mongoose = require("mongoose")
const { PAYMENT_STATUS, PAYMENT_TYPES } = require("../../utils/constants.utils.js") // CHANGED: + PAYMENT_TYPES

// CHANGED: one ₹25 refund inside a blood payment
const refundSchema = new mongoose.Schema(
  {
    refundId: { type: String, default: "" },
    targetId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientBloodTarget", default: null },
    amount: { type: Number, default: 0 }, // ₹
    status: { type: String, default: "" }, // Razorpay refund status
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
)

// one Razorpay order = one payment
const paymentSchema = new mongoose.Schema(
  {
    // CHANGED: old documents have no type -> appointment
    type: { type: String, enum: Object.values(PAYMENT_TYPES), default: PAYMENT_TYPES.APPOINTMENT, index: true },

    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

    // CHANGED: required only for appointment payments
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      default: null,
      index: true,
      required: function () {
        return this.type === PAYMENT_TYPES.APPOINTMENT
      },
    },
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
      required: function () {
        return this.type === PAYMENT_TYPES.APPOINTMENT
      },
    },

    // CHANGED: blood request payment
    bloodRequestId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientBloodRequest", default: null },

    amount: { type: Number, required: true, min: 1 }, // ₹ (not paise)
    adminCommission: { type: Number, required: true, min: 0 }, // blood: whole amount
    doctorShare: { type: Number, required: true, min: 0 }, // blood: 0

    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: { type: String, default: "" },
    razorpaySignature: { type: String, default: "" },

    status: { type: String, enum: Object.values(PAYMENT_STATUS), default: PAYMENT_STATUS.CREATED },

    // CHANGED: blood payments are refunded ₹25 at a time, status stays "paid"
    refundedAmount: { type: Number, default: 0 }, // ₹
    refunds: { type: [refundSchema], default: [] },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

module.exports = mongoose.model("Payment", paymentSchema)
