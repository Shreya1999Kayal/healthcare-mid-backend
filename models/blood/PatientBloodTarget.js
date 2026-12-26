const mongoose = require("mongoose")
const {
  BLOOD_GROUPS,
  BLOOD_TARGET_TYPES,
  BLOOD_TARGET_STATUS,
  BLOOD_REQUEST_NOTE_MAX,
  BLOOD_REFUND_AMOUNT,
  REFUND_STATUS,
} = require("../../utils/constants.utils.js")

// CHANGED: new file, one provider (hospital / blood bank / donor) inside one patient blood request

const patientBloodTargetSchema = new mongoose.Schema(
  {
    requestId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientBloodRequest", required: true, index: true },
    patientUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

    targetType: { type: String, enum: Object.values(BLOOD_TARGET_TYPES), required: true },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true }, // Hospital / BloodBank / User(donor) id
    targetUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true }, // provider login
    targetRole: { type: String, required: true }, // for notifications
    targetName: { type: String, default: "" }, // copied, so lists don't need 3 populates
    targetCity: { type: String, default: "" },

    // copied from the request (blood bank "reserved" units use these)
    group: { type: String, enum: BLOOD_GROUPS, required: true },
    units: { type: Number, required: true, min: 1 },

    isPaid: { type: Boolean, default: false }, // provider sees it only after payment
    expiresAt: { type: Date, default: null },
    expiryReminderSentAt: { type: Date, default: null },

    status: { type: String, enum: Object.values(BLOOD_TARGET_STATUS), default: BLOOD_TARGET_STATUS.PENDING },
    rejectReason: { type: String, trim: true, maxlength: BLOOD_REQUEST_NOTE_MAX, default: "" },

    acceptedAt: { type: Date, default: null },
    dispatchedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    donatedAt: { type: Date, default: null },
    endedAt: { type: Date, default: null }, // rejected / cancelled / auto-cancelled / expired time

    refundAmount: { type: Number, default: BLOOD_REFUND_AMOUNT }, // full ₹20 provider fee
    refundId: { type: String, default: "" },
    refundStatus: { type: String, enum: Object.values(REFUND_STATUS), default: REFUND_STATUS.NONE },
    refundedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
)

patientBloodTargetSchema.index({ targetUserId: 1, isPaid: 1, createdAt: -1 })
patientBloodTargetSchema.index({ status: 1, expiresAt: 1 }) // automatic reply-window expiry

module.exports = mongoose.model("PatientBloodTarget", patientBloodTargetSchema)

