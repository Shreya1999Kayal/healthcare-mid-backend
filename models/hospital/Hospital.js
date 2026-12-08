const mongoose = require("mongoose")
const { APP_LANGUAGES, HOSPITAL_SLOT_MINUTES } = require("../../utils/constants.utils.js") // CHANGED: for settings

// One uploaded file (filled later in the Cloudinary step)
const fileSchema = new mongoose.Schema(
  {
    fileName: { type: String, default: "" },
    url: { type: String, default: "" },
    publicId: { type: String, default: "" },
    uploadedOn: { type: Date, default: null },
  },
  { _id: false },
)

// CHANGED: one hospital photo; keeps its own _id so React can delete it by id
const photoSchema = new mongoose.Schema({
  fileName: { type: String, default: "" },
  url: { type: String, required: true },
  publicId: { type: String, required: true },
  uploadedOn: { type: Date, default: Date.now },
})

const hospitalSchema = new mongoose.Schema(
  {
    // Login account of this hospital (one user = one hospital)
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    // Same names as VerificationFormValues in React
    hospitalName: { type: String, required: true, trim: true, maxlength: 100 },
    registrationNo: { type: String, required: true, trim: true, unique: true },
    hospitalType: { type: String, required: true, trim: true },
    ownership: { type: String, required: true, trim: true },
    establishedYear: { type: Number, required: true },
    totalBeds: { type: Number, required: true, min: 1 },
    contactPerson: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, match: [/^[0-9]{10}$/, "Phone number must be exactly 10 digits"] },
    emergencyPhone: { type: String, required: true, match: [/^[0-9]{10}$/, "Emergency phone must be exactly 10 digits"] },
    city: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, match: [/^[0-9]{6}$/, "Pincode must be exactly 6 digits"] },
    address: { type: String, required: true, trim: true, maxlength: 300 },

    // Same keys as VerificationDocumentKey in React
    documents: {
      registrationCertificate: { type: fileSchema, default: () => ({}) },
      nabhCertificate: { type: fileSchema, default: () => ({}) },
      fireSafetyCertificate: { type: fileSchema, default: () => ({}) },
    },

    submittedOn: { type: Date, default: null },
    reviewedOn: { type: Date, default: null }, // admin fills this later

    // CHANGED: Profile section - extra details patients see (not part of verification)
    tagline: { type: String, trim: true, maxlength: 100, default: "" },
    website: { type: String, trim: true, maxlength: 200, default: "" },
    about: { type: String, trim: true, maxlength: 1000, default: "" },
    openingHours: { type: String, trim: true, maxlength: 150, default: "" },
    emergency24x7: { type: Boolean, default: false },
    specialities: { type: [String], default: [] },
    facilities: { type: [String], default: [] },
    insurance: { type: [String], default: [] },
    accreditations: { type: [String], default: [] },
    photos: { type: [photoSchema], default: [] }, // CHANGED: Cloudinary photos, first one = cover

    // CHANGED: Settings page - hospital's own booking preferences (same keys as HospitalPreferences in React)
    // defaults are used until the hospital saves
    settings: {
      slotMinutes: { type: Number, enum: HOSPITAL_SLOT_MINUTES, default: 15 },
      maxAppointmentsPerDay: { type: Number, min: 1, max: 1000, default: 200 },
      onlineBooking: { type: Boolean, default: true },
      autoConfirm: { type: Boolean, default: false },
      language: { type: String, enum: APP_LANGUAGES, default: "English" },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

module.exports = mongoose.model("Hospital", hospitalSchema)