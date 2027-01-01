const mongoose = require("mongoose")
const { BLOOD_GROUPS, DONOR_GENDERS } = require("../../utils/constants.utils.js")

// CHANGED: same file shape as BloodBank.js
const fileSchema = new mongoose.Schema(
  {
    fileName: { type: String, default: "" },
    url: { type: String, default: "" },
    publicId: { type: String, default: "" },
    uploadedOn: { type: Date, default: null },
  },
  { _id: false },
)

// CHANGED: one record per donor login. Field names = DonorVerificationValues in React
// Status stays on User.approvalStatus (like hospital / blood bank)
const donorSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },

    fullName: { type: String, required: true, trim: true, maxlength: 50 },
    dateOfBirth: { type: String, required: true }, // "yyyy-mm-dd"
    gender: { type: String, enum: DONOR_GENDERS, required: true },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    weight: { type: Number, required: true, min: 1 }, // kg
    phone: { type: String, required: true, match: [/^[0-9]{10}$/, "Phone number must be exactly 10 digits"] },
    email: { type: String, required: true, trim: true, lowercase: true },
    city: { type: String, required: true, trim: true },
    bio: { type: String, trim: true, maxlength: 500, default: "" },
    available: { type: Boolean, default: true },
    profilePhoto: { type: fileSchema, default: () => ({}) },
    pincode: { type: String, required: true, match: [/^[0-9]{6}$/, "Pincode must be exactly 6 digits"] },
    address: { type: String, required: true, trim: true, maxlength: 300 },

    // Same keys as DonorDocumentKey in React
    documents: {
      identityProof: { type: fileSchema, default: () => ({}) },
      bloodGroupReport: { type: fileSchema, default: () => ({}) },
      fitCertificate: { type: fileSchema, default: () => ({}) }, // CHANGED: new, doctor's fitness certificate
    },

    submittedOn: { type: Date, default: null },
    reviewedOn: { type: Date, default: null },

    // CHANGED: filled when a camp marks this donor "donated" - used for the 90-day rule
    lastDonationDate: { type: String, default: "" }, // "yyyy-mm-dd", "" = first-time donor
    totalDonations: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
)

module.exports = mongoose.model("Donor", donorSchema)
