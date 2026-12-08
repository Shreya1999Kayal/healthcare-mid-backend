const mongoose = require("mongoose")
const { BLOOD_GROUPS, PATIENT_GENDERS, PATIENT_AGE_MIN, PATIENT_AGE_MAX, APP_LANGUAGES } = require("../../utils/constants.utils.js") // CHANGED: added APP_LANGUAGES (same list as doctor)

// One uploaded file (same shape as the Doctor model)
const fileSchema = new mongoose.Schema(
  {
    fileName: { type: String, default: "" },
    url: { type: String, default: "" },
    publicId: { type: String, default: "" },
    uploadedOn: { type: Date, default: null },
  },
  { _id: false },
)

// name / email / phone are NOT here, they stay in User (same as doctor profile)
const patientSchema = new mongoose.Schema(
  {
    // Login account of this patient (one user = one patient)
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    // Same names as PatientProfileValues in React
    age: { type: Number, required: true, min: PATIENT_AGE_MIN, max: PATIENT_AGE_MAX },
    gender: { type: String, enum: PATIENT_GENDERS, required: true },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    emergencyName: { type: String, required: true, trim: true, maxlength: 50 },
    emergencyPhone: {
      type: String,
      required: true,
      match: [/^[0-9]{10}$/, "Emergency phone number must be exactly 10 digits"],
    },

    profilePhoto: { type: fileSchema, default: () => ({}) },

    // CHANGED: patient's own preferences (Settings page), defaults used until the patient saves
    settings: {
      language: { type: String, enum: APP_LANGUAGES, default: "English" },
      shareRecordsWithDoctor: { type: Boolean, default: true }, // doctors can see my medical records
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

module.exports = mongoose.model("Patient", patientSchema)
