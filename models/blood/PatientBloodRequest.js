const mongoose = require("mongoose")
const {
  BLOOD_GROUPS,
  BLOOD_COMPONENTS,
  BLOOD_REQUEST_URGENCY,
  BLOOD_REQUEST_UNITS_MAX,
  BLOOD_REQUEST_NOTE_MAX,
  PATIENT_BLOOD_STATUS,
  REFUND_STATUS, // CHANGED: unit charge refund
} = require("../../utils/constants.utils.js")

// CHANGED: new file, one blood request form from a patient (sent to many providers -> PatientBloodTarget)

const fileSchema = new mongoose.Schema(
  {
    fileName: { type: String, default: "" },
    url: { type: String, default: "" },
    publicId: { type: String, default: "" },
  },
  { _id: false },
)

const patientBloodRequestSchema = new mongoose.Schema(
  {
    patientUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

    patient: { type: String, required: true, trim: true, maxlength: 100 },
    hospitalName: { type: String, required: true, trim: true, maxlength: 150 }, // where blood is needed
    hospitalCity: { type: String, trim: true, maxlength: 100, default: "" },
    group: { type: String, enum: BLOOD_GROUPS, required: true },
    component: { type: String, enum: BLOOD_COMPONENTS, required: true },
    units: { type: Number, required: true, min: 1, max: BLOOD_REQUEST_UNITS_MAX },
    urgency: { type: String, enum: BLOOD_REQUEST_URGENCY, default: "normal" },
    requiredBy: { type: Date, required: true },
    note: { type: String, trim: true, maxlength: BLOOD_REQUEST_NOTE_MAX, default: "" },

    // both required (checked in the controller)
    prescription: { type: fileSchema, default: () => ({}) },
    testReport: { type: fileSchema, default: () => ({}) },

    targetCount: { type: Number, required: true, min: 1 },
    unitAmount: { type: Number, default: 0 }, // CHANGED: ₹ units x 20 (once)
    providerAmount: { type: Number, default: 0 }, // CHANGED: ₹ providers x 30
    totalAmount: { type: Number, required: true, min: 1 }, // ₹ unitAmount + providerAmount

    // CHANGED: unit charge comes back only when nobody accepts (request closed)
    unitRefundId: { type: String, default: "" },
    unitRefundStatus: { type: String, enum: Object.values(REFUND_STATUS), default: REFUND_STATUS.NONE },
    unitRefundedAt: { type: Date, default: null },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: "Payment", default: null },

    status: {
      type: String,
      enum: Object.values(PATIENT_BLOOD_STATUS),
      default: PATIENT_BLOOD_STATUS.AWAITING_PAYMENT,
    },
    acceptedTargetId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientBloodTarget", default: null },

    paidAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null }, // providers must reply before this
    acceptedAt: { type: Date, default: null },
    dispatchedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    receivedAt: { type: Date, default: null }, // patient tapped "Received"
  },
  { timestamps: true, versionKey: false },
)

patientBloodRequestSchema.index({ patientUserId: 1, createdAt: -1 })
patientBloodRequestSchema.index({ status: 1, createdAt: 1 }) // unpaid cleanup

module.exports = mongoose.model("PatientBloodRequest", patientBloodRequestSchema)
