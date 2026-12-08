const mongoose = require("mongoose")
const {
  MEDICAL_RECORD_TYPES,
  MEDICAL_RECORD_TITLE_MAX,
  MEDICAL_RECORD_NOTES_MAX,
} = require("../../utils/constants.utils.js")

// CHANGED: uploaded file info (same shape as profilePhoto)
const recordFileSchema = new mongoose.Schema(
  {
    fileName: { type: String, required: true }, // original name, e.g. "blood-test.pdf"
    url: { type: String, required: true }, // Cloudinary secure_url
    publicId: { type: String, required: true }, // needed to delete from Cloudinary
    fileType: { type: String, required: true }, // mimetype -> React shows image preview or opens the PDF
  },
  { _id: false },
)

// CHANGED: new file, a patient's own uploaded medical record
const medicalRecordSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

    title: { type: String, required: true, trim: true, maxlength: MEDICAL_RECORD_TITLE_MAX },
    recordType: { type: String, required: true, enum: MEDICAL_RECORD_TYPES },
    recordDate: { type: Date, required: true }, // date on the report (not upload date)
    doctorName: { type: String, trim: true, maxlength: 100, default: "" },
    hospitalName: { type: String, trim: true, maxlength: 150, default: "" },
    notes: { type: String, trim: true, maxlength: MEDICAL_RECORD_NOTES_MAX, default: "" },

    file: { type: recordFileSchema, required: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

module.exports = mongoose.model("MedicalRecord", medicalRecordSchema)
