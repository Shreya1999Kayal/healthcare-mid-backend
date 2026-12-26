const mongoose = require("mongoose")

// CHANGED: same file shape as Hospital.js
const fileSchema = new mongoose.Schema(
  {
    fileName: { type: String, default: "" },
    url: { type: String, default: "" },
    publicId: { type: String, default: "" },
    uploadedOn: { type: Date, default: null },
  },
  { _id: false },
)

// CHANGED: one record per blood bank / camp login (status stays on User.approvalStatus, like hospital)
const bloodBankSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },

    // Same names as BloodBankVerificationValues in React
    bankName: { type: String, required: true, trim: true, maxlength: 100 },
    licenceNo: { type: String, required: true, trim: true, unique: true },
    bankType: { type: String, required: true, trim: true },
    linkedHospital: { type: String, trim: true, default: "" },
    establishedYear: { type: Number, required: true },
    medicalOfficer: { type: String, required: true, trim: true },
    officerRegNo: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, match: [/^[0-9]{10}$/, "Phone number must be exactly 10 digits"] },
    city: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, match: [/^[0-9]{6}$/, "Pincode must be exactly 6 digits"] },
    address: { type: String, required: true, trim: true, maxlength: 300 },

    // Same keys as BloodBankDocumentKey in React
    documents: {
      licence: { type: fileSchema, default: () => ({}) },
      registrationCertificate: { type: fileSchema, default: () => ({}) },
      addressProof: { type: fileSchema, default: () => ({}) },
      nbtcCertificate: { type: fileSchema, default: () => ({}) },
    },

    submittedOn: { type: Date, default: null },
    reviewedOn: { type: Date, default: null },

    // CHANGED: Profile section - extra details patients see (not part of verification)
    timings: { type: String, trim: true, maxlength: 100, default: "Open 24 hours" },
    about: { type: String, trim: true, maxlength: 1000, default: "" },
    profilePhoto: { type: fileSchema, default: () => ({}) }, // CHANGED: Cloudinary photo

    // CHANGED: camp only - the Seva blood bank this camp sends its collected blood to
    partnerBankId: { type: mongoose.Schema.Types.ObjectId, ref: "BloodBank", default: null },
  },
  { timestamps: true, versionKey: false },
)

module.exports = mongoose.model("BloodBank", bloodBankSchema)
