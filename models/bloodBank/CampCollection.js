const mongoose = require("mongoose")
const { COLLECTION_STATUS } = require("../../utils/constants.utils.js")

// CHANGED: units per blood group (same 8 groups as BLOOD_GROUPS)
const unitsSchema = new mongoose.Schema(
  {
    "A+": { type: Number, default: 0 },
    "A-": { type: Number, default: 0 },
    "B+": { type: Number, default: 0 },
    "B-": { type: Number, default: 0 },
    "AB+": { type: Number, default: 0 },
    "AB-": { type: Number, default: 0 },
    "O+": { type: Number, default: 0 },
    "O-": { type: Number, default: 0 },
  },
  { _id: false },
)

// CHANGED: one document = units one camp collected, handed over to its partner bank
const campCollectionSchema = new mongoose.Schema(
  {
    bloodCampId: { type: mongoose.Schema.Types.ObjectId, ref: "BloodCamp", required: true, unique: true }, // one collection per camp
    campId: { type: mongoose.Schema.Types.ObjectId, ref: "BloodBank", required: true, index: true }, // the organiser (same name as BloodCamp.campId)
    bankId: { type: mongoose.Schema.Types.ObjectId, ref: "BloodBank", required: true, index: true }, // partner bank (BloodCamp.partnerBankId)
    units: { type: unitsSchema, default: () => ({}) },
    totalUnits: { type: Number, default: 0 },
    status: { type: String, enum: Object.values(COLLECTION_STATUS), default: COLLECTION_STATUS.SAVED },
    handedOverAt: { type: Date, default: null },
    acceptedAt: { type: Date, default: null },
    rejectReason: { type: String, default: "" },
  },
  { timestamps: true, versionKey: false },
)

module.exports = mongoose.model("CampCollection", campCollectionSchema)
