const mongoose = require("mongoose")
const {
  PRESCRIPTION_DIAGNOSIS_MAX,
  PRESCRIPTION_ADVICE_MAX,
  FOLLOW_UP_STATUS, // CHANGED
} = require("../../utils/constants.utils.js")

// CHANGED: one medicine row (same names as React PrescriptionMedicine)
const medicineSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    dose: { type: String, required: true, trim: true, maxlength: 50 }, // "500 mg"
    timing: { type: String, required: true, trim: true, maxlength: 100 }, // "After food, twice a day"
    days: { type: Number, required: true, min: 1, max: 365 },
  },
  { _id: false },
)

// CHANGED: new file, written by the doctor after a completed appointment
const prescriptionSchema = new mongoose.Schema(
  {
    // unique -> one prescription per visit
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: true, unique: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    chamberId: { type: mongoose.Schema.Types.ObjectId, ref: "Chamber", required: true },

    diagnosis: { type: String, required: true, trim: true, maxlength: PRESCRIPTION_DIAGNOSIS_MAX },
    medicines: { type: [medicineSchema], default: [] },
    advice: { type: String, trim: true, maxlength: PRESCRIPTION_ADVICE_MAX, default: "" },
    followUpDate: { type: String, default: "" }, // "2026-12-20" or "" (same text format as Appointment.date)
    // CHANGED: doctor Follow-ups page (old prescriptions read as "due")
    followUpStatus: {
      type: String,
      enum: Object.values(FOLLOW_UP_STATUS),
      default: FOLLOW_UP_STATUS.DUE,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

module.exports = mongoose.model("Prescription", prescriptionSchema)
