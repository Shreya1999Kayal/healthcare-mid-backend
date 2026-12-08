const mongoose = require("mongoose")
const { CONSULTATION_TYPES, SLOT_DURATIONS, APP_LANGUAGES } = require("../../utils/constants.utils.js") // CHANGED: added SLOT_DURATIONS, APP_LANGUAGES

// One uploaded file (same shape as the Hospital model)
const fileSchema = new mongoose.Schema(
  {
    fileName: { type: String, default: "" },
    url: { type: String, default: "" },
    publicId: { type: String, default: "" },
    uploadedOn: { type: Date, default: null },
  },
  { _id: false },
)

const doctorSchema = new mongoose.Schema(
  {
    // Login account of this doctor (one user = one doctor)
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    // Same names as ApplicationFormValues in React
    doctorCode: { type: String, required: true, trim: true, unique: true },
    registrationNo: { type: String, required: true, trim: true, unique: true },
    medicalCouncil: { type: String, required: true, trim: true },
    specialisation: { type: String, required: true, trim: true },
    qualification: { type: String, required: true, trim: true },
    medicalCollege: { type: String, required: true, trim: true, maxlength: 150 },
    passoutYear: { type: Number, required: true },
    experience: { type: Number, required: true, min: 0 },
    currentHospital: { type: String, trim: true, default: "" },
    phone: { type: String, required: true, match: [/^[0-9]{10}$/, "Phone number must be exactly 10 digits"] },
    gender: { type: String, required: true, trim: true },
    dateOfBirth: { type: String, required: true }, // yyyy-mm-dd, same as the React date input
    bloodGroup: { type: String, required: true },
    idProofType: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true, maxlength: 300 },

    // Same keys as ApplicationDocumentKey in React
    documents: {
      registrationCertificate: { type: fileSchema, default: () => ({}) },
      identityProof: { type: fileSchema, default: () => ({}) },
      experienceCertificate: { type: fileSchema, default: () => ({}) },
    },

    submittedOn: { type: Date, default: null },
    reviewedOn: { type: Date, default: null }, // admin fills this

    // CHANGED: profile fields (doctor edits these after approval, patients see them)
    profilePhoto: { type: fileSchema, default: () => ({}) },
    subSpeciality: { type: String, trim: true, maxlength: 100, default: "" },
    bio: { type: String, trim: true, maxlength: 1000, default: "" },
    languages: { type: [String], default: [] },
    inPersonFee: { type: Number, min: 0, default: 0 },
    onlineFee: { type: Number, min: 0, default: 0 },
    consultationType: { type: String, enum: CONSULTATION_TYPES, default: "both" },
    expertise: { type: [String], default: [] },
    awards: { type: [String], default: [] },
    certifications: { type: [String], default: [] },

    // CHANGED: updated only when admin approves a review
    averageRating: { type: Number, default: 0 },
    totalReviews: { type: Number, default: 0 },

    // CHANGED: doctor's own preferences (Settings page), defaults used until the doctor saves
    settings: {
      emailNotifications: { type: Boolean, default: true },
      smsNotifications: { type: Boolean, default: false },
      appointmentReminders: { type: Boolean, default: true },
      acceptNewPatients: { type: Boolean, default: true },
      slotDuration: { type: Number, enum: SLOT_DURATIONS, default: 30 },
      showPhone: { type: Boolean, default: false }, // show phone on public profile
      showEmail: { type: Boolean, default: false }, // show email on public profile
      language: { type: String, enum: APP_LANGUAGES, default: "English" },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

module.exports = mongoose.model("Doctor", doctorSchema)
