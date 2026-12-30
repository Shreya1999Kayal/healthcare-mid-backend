const mongoose = require("mongoose")
const { BED_CATEGORIES, WARD_FACILITIES } = require("../../utils/constants.utils.js") // CHANGED

// CHANGED: one document = one ward (same names as HospitalWard in React)
const hospitalBedSchema = new mongoose.Schema(
  {
    // Which hospital this ward belongs to
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },

    name: { type: String, required: true, trim: true, maxlength: 100 },
    category: { type: String, enum: BED_CATEGORIES, required: true },
    floor: { type: String, required: true, trim: true, maxlength: 100 },
    total: { type: Number, required: true, min: 1 },
    occupied: { type: Number, default: 0, min: 0 }, // changes with Admit / Discharge
    pricePerDay: { type: Number, required: true, min: 0 },
    ventilators: { type: Number, default: 0, min: 0 },
    facilities: [{ type: String, enum: WARD_FACILITIES }], // CHANGED: what this ward has
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

// Same ward name only once per hospital
hospitalBedSchema.index({ hospitalId: 1, name: 1 }, { unique: true })

module.exports = mongoose.model("HospitalBed", hospitalBedSchema)
