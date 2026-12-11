const mongoose = require("mongoose")
const {
  BLOOD_GROUPS,
  BLOOD_COMPONENTS,
  BLOOD_REQUEST_URGENCY,
  BLOOD_REQUEST_STATUS,
  BLOOD_REQUEST_UNITS_MAX,
  BLOOD_REQUEST_NOTE_MAX,
  BLOOD_REQUESTER, // CHANGED
} = require("../../utils/constants.utils.js")

// one request from a hospital OR a patient to one blood bank / camp
const bloodRequestSchema = new mongoose.Schema(
  {
    // CHANGED: who sent it (old documents = hospital)
    requesterType: {
      type: String,
      enum: Object.values(BLOOD_REQUESTER),
      default: BLOOD_REQUESTER.HOSPITAL,
      index: true,
    },

    // CHANGED: required only for hospital requests
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      default: null,
      index: true,
      required: function () {
        return this.requesterType === BLOOD_REQUESTER.HOSPITAL
      },
    },

    // CHANGED: patient login id (only for patient requests)
    patientUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },

    // CHANGED: hospital where the patient needs the blood (patient types it)
    hospitalName: { type: String, trim: true, maxlength: 150, default: "" },

    bloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: "BloodBank", required: true },
    bankUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

    patient: { type: String, required: true, trim: true, maxlength: 100 },
    group: { type: String, enum: BLOOD_GROUPS, required: true },
    component: { type: String, enum: BLOOD_COMPONENTS, required: true },
    units: { type: Number, required: true, min: 1, max: BLOOD_REQUEST_UNITS_MAX },
    urgency: { type: String, enum: BLOOD_REQUEST_URGENCY, default: "normal" },
    requiredBy: { type: Date, required: true },
    note: { type: String, trim: true, maxlength: BLOOD_REQUEST_NOTE_MAX, default: "" },

    status: { type: String, enum: Object.values(BLOOD_REQUEST_STATUS), default: BLOOD_REQUEST_STATUS.REQUESTED },
    rejectReason: { type: String, trim: true, maxlength: BLOOD_REQUEST_NOTE_MAX, default: "" },

    acceptedAt: { type: Date, default: null },
    rejectedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
)

bloodRequestSchema.index({ bankUserId: 1, status: 1 })

module.exports = mongoose.model("BloodRequest", bloodRequestSchema)
