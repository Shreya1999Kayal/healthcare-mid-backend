const mongoose = require("mongoose")

// One uploaded file (same shape as the Patient model)
const fileSchema = new mongoose.Schema(
  {
    fileName: { type: String, default: "" },
    url: { type: String, default: "" },
    publicId: { type: String, default: "" },
    uploadedOn: { type: Date, default: null },
  },
  { _id: false },
)

// CHANGED: new file - admin profile only. name / email / phone stay in User (login made by seedAdmin.js)
const adminSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true }, // one profile per admin
    profilePhoto: { type: fileSchema, default: () => ({}) },
  },
  { timestamps: true, versionKey: false },
)

module.exports = mongoose.model("Admin", adminSchema)
