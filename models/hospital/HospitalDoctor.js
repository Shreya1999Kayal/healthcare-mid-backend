const mongoose = require("mongoose")
const { APPROVAL_STATUS } = require("../../utils/constants.utils.js") // CHANGED: pending / approved / rejected

// Links one hospital to one admin-verified doctor
const hospitalDoctorSchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true, index: true },

    // CHANGED: admin must approve before the doctor joins.
    // Default is "approved" ONLY so links made before this change keep working.
    // The controller always saves new requests as "pending".
    status: {
      type: String,
      enum: Object.values(APPROVAL_STATUS),
      default: APPROVAL_STATUS.APPROVED,
      index: true,
    },
    rejectReason: { type: String, trim: true, default: "" }, // CHANGED: shown to the hospital
    requestedOn: { type: Date, default: Date.now }, // CHANGED: when the hospital sent (or resent) the request
    reviewedOn: { type: Date, default: null }, // CHANGED: when admin approved / rejected
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

// Same doctor only once per hospital (a rejected request is resent on the same row)
hospitalDoctorSchema.index({ hospitalId: 1, doctorId: 1 }, { unique: true })

module.exports = mongoose.model("HospitalDoctor", hospitalDoctorSchema)
