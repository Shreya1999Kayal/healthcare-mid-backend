const mongoose = require("mongoose")
const {
  EMERGENCY_PRIORITIES,
  EMERGENCY_CASE_TYPES,
  ARRIVAL_MODES,
  EMERGENCY_STATUS,
} = require("../../utils/constants.utils.js")

// CHANGED: one line of the case timeline (Registered -> Arrived -> In treatment -> closed)
const timelineSchema = new mongoose.Schema(
  {
    status: { type: String, enum: Object.values(EMERGENCY_STATUS), required: true },
    note: { type: String, default: "", trim: true, maxlength: 200 },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
)

// CHANGED: one document = one emergency case (same names as EmergencyCase in React)
const emergencyCaseSchema = new mongoose.Schema(
  {
    // Which hospital this case belongs to
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },

    branchId: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", required: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department", default: null },
    wardId: { type: mongoose.Schema.Types.ObjectId, ref: "HospitalBed", default: null }, // set on Admit
    ambulanceId: { type: mongoose.Schema.Types.ObjectId, ref: "Ambulance", default: null }, // only our own ambulance

    patient: { type: String, default: "Unknown", trim: true, maxlength: 100 },
    age: { type: Number, min: 0, max: 120, default: null },
    gender: { type: String, default: "Not known", trim: true },
    caseType: { type: String, enum: EMERGENCY_CASE_TYPES, required: true },
    priority: { type: String, enum: EMERGENCY_PRIORITIES, required: true },
    complaint: { type: String, required: true, trim: true, maxlength: 300 },
    arrivalMode: { type: String, enum: Object.values(ARRIVAL_MODES), required: true },
    ambulanceNo: { type: String, default: "", trim: true, uppercase: true, maxlength: 20 },
    assignedDoctor: { type: String, default: "", trim: true, maxlength: 100 }, // doctor name (Doctors API not ready yet)
    transferTo: { type: String, default: "", trim: true, maxlength: 150 }, // other hospital, only on Transfer
    status: { type: String, enum: Object.values(EMERGENCY_STATUS), default: EMERGENCY_STATUS.INCOMING },
    timeline: { type: [timelineSchema], default: [] },
  },
  {
    timestamps: true, // createdAt = reported at
    versionKey: false,
  },
)

module.exports = mongoose.model("EmergencyCase", emergencyCaseSchema)
