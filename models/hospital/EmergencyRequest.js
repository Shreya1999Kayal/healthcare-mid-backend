const mongoose = require("mongoose")
const {
  EMERGENCY_REQUEST_TYPES,
  EMERGENCY_REQUEST_STATUS,
  BED_CATEGORIES,
  EMERGENCY_REQUEST_NOTE_MAX,
  EMERGENCY_ETA_MAX,
  TRIP_PHASES,
} = require("../../utils/constants.utils.js")

// CHANGED: new model, one request from a patient to one ER branch
// (EmergencyCase stays the hospital's own record; this is what the patient sends)
const emergencyRequestSchema = new mongoose.Schema(
  {
    patientUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", required: true },

    type: { type: String, enum: Object.values(EMERGENCY_REQUEST_TYPES), required: true },
    bedCategory: { type: String, enum: BED_CATEGORIES }, // only for "bed"

    // Patient's location (from navigator.geolocation), changes while live sharing
    lat: { type: Number, min: -90, max: 90, default: null },
    lng: { type: Number, min: -180, max: 180, default: null },
    locationUpdatedAt: { type: Date, default: null },

    etaMinutes: { type: Number, min: 0, max: EMERGENCY_ETA_MAX, default: null }, // "I'm coming"
    note: { type: String, trim: true, maxlength: EMERGENCY_REQUEST_NOTE_MAX, default: "" }, // from patient
    hospitalNote: { type: String, trim: true, maxlength: EMERGENCY_REQUEST_NOTE_MAX, default: "" }, // from hospital

    // Filled when the hospital accepts
    ambulanceId: { type: mongoose.Schema.Types.ObjectId, ref: "Ambulance", default: null },
    wardId: { type: mongoose.Schema.Types.ObjectId, ref: "HospitalBed", default: null },
    expiresAt: { type: Date, default: null }, // bed hold ends

    // Ambulance tracking (driver's phone sends these through the /track link)
    trackingToken: { type: String, unique: true, sparse: true }, // only while the trip is open; sparse = many docs can have none
    ambulanceLat: { type: Number, min: -90, max: 90, default: null },
    ambulanceLng: { type: Number, min: -180, max: 180, default: null },
    ambulanceUpdatedAt: { type: Date, default: null },
    tripStartedAt: { type: Date, default: null }, // first location from the driver
    pickedUpAt: { type: Date, default: null },
    tripPhase: { type: String, enum: Object.values(TRIP_PHASES), default: TRIP_PHASES.TO_PATIENT },

    status: {
      type: String,
      enum: Object.values(EMERGENCY_REQUEST_STATUS),
      default: EMERGENCY_REQUEST_STATUS.PENDING,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

module.exports = mongoose.model("EmergencyRequest", emergencyRequestSchema)
