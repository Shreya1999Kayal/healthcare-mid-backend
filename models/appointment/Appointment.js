const mongoose = require("mongoose")

const {
  APPOINTMENT_STATUS,
  APPOINTMENT_REASON_MAX,
  APPOINTMENT_PAYMENT_STATUS, // CHANGED: for paymentStatus
  QUEUE_STATUS, // CHANGED: doctor Queue
  FOLLOW_UP_STATUS, // CHANGED
} = require("../../utils/constants.utils.js")

// CHANGED: doctor's notes for one visit (Consultations page), saved on the same booking
const consultationSchema = new mongoose.Schema(
  {
    symptoms: { type: String, trim: true, maxlength: 1000, default: "" },
    observations: { type: String, trim: true, maxlength: 1000, default: "" },
    notes: { type: String, trim: true, maxlength: 1000, default: "" },
    diagnosis: { type: String, trim: true, maxlength: 300, default: "" },
    testsAdvised: { type: [String], default: [] },
    followUpDate: { type: String, default: "" }, // "2026-12-20" or "" (same format as date)
    // CHANGED: used when the visit has a follow-up date but no prescription
    followUpStatus: { type: String, enum: Object.values(FOLLOW_UP_STATUS), default: FOLLOW_UP_STATUS.DUE },
  },
  { _id: false },
)

// CHANGED: one booked slot (one patient per slot)
const appointmentSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true, index: true },
    chamberId: { type: mongoose.Schema.Types.ObjectId, ref: "Chamber", required: true },

    date: { type: String, required: true }, // "2026-12-10"
    time: { type: String, required: true }, // "9:30 AM" (same text slotService gives)
    startMinutes: { type: Number, required: true }, // 570, only for sorting

    reason: { type: String, trim: true, maxlength: APPOINTMENT_REASON_MAX, default: "" },
    fee: { type: Number, required: true, min: 0 }, // copied from chamber

    status: { type: String, enum: Object.values(APPOINTMENT_STATUS), default: APPOINTMENT_STATUS.PENDING },
    isActive: { type: Boolean, default: true }, // false after cancel = slot free again
    cancelReason: { type: String, trim: true, maxlength: 200, default: "" },
    // CHANGED: + "system" (booking cancelled automatically)
    cancelledBy: { type: String, enum: ["patient", "doctor", "system", ""], default: "" },

    // CHANGED: payment link (old bookings stay "unpaid")
    paymentStatus: {
      type: String,
      enum: Object.values(APPOINTMENT_PAYMENT_STATUS),
      default: APPOINTMENT_PAYMENT_STATUS.UNPAID,
    },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: "Payment", default: null },
        // CHANGED: today's queue (doctor Queue page)
    queueStatus: { type: String, enum: Object.values(QUEUE_STATUS), default: QUEUE_STATUS.WAITING },
    queueOrder: { type: Number, default: null }, // null = booking order (startMinutes), Skip moves it to the end
    checkedInAt: { type: Date, default: null },
    calledAt: { type: Date, default: null }, // went inside
    doneAt: { type: Date, default: null },
    // notes written on the Consultations page
    consultation: { type: consultationSchema, default: () => ({}) },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

// One slot = one patient (cancelled ones don't count)
appointmentSchema.index(
  { chamberId: 1, date: 1, time: 1 },
  { unique: true, partialFilterExpression: { isActive: true } },
)

module.exports = mongoose.model("Appointment", appointmentSchema)
