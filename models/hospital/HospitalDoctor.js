const mongoose = require("mongoose")

// CHANGED: new file - links one hospital to one admin-verified doctor
const hospitalDoctorSchema = new mongoose.Schema(
  {
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true, index: true },
  },
  {
    timestamps: true, // createdAt = "added on"
    versionKey: false,
  },
)

// Same doctor only once per hospital
hospitalDoctorSchema.index({ hospitalId: 1, doctorId: 1 }, { unique: true })

module.exports = mongoose.model("HospitalDoctor", hospitalDoctorSchema)
