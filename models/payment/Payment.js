const mongoose = require("mongoose")
const { PAYMENT_STATUS } = require("../../utils/constants.utils.js")

// CHANGED: new file, one Razorpay order = one payment
const paymentSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true, index: true },
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: true },

    amount: { type: Number, required: true, min: 1 }, // ₹ (not paise)
    adminCommission: { type: Number, required: true, min: 0 },
    doctorShare: { type: Number, required: true, min: 0 },

    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: { type: String, default: "" },
    razorpaySignature: { type: String, default: "" },

    status: { type: String, enum: Object.values(PAYMENT_STATUS), default: PAYMENT_STATUS.CREATED },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

module.exports = mongoose.model("Payment", paymentSchema)
