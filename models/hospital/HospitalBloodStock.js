const mongoose = require("mongoose")
const { BLOOD_GROUPS, BLOOD_LOW_LIMIT } = require("../../utils/constants.utils.js")

// CHANGED: one document = one blood group of one hospital (8 per hospital)
const hospitalBloodStockSchema = new mongoose.Schema(
  {
    // Which hospital this stock belongs to
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },

    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    units: { type: Number, default: 0, min: 0 },
    lowLimit: { type: Number, default: BLOOD_LOW_LIMIT }, // this or fewer = "Low"
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

// Same blood group only once per hospital
hospitalBloodStockSchema.index({ hospitalId: 1, bloodGroup: 1 }, { unique: true })

module.exports = mongoose.model("HospitalBloodStock", hospitalBloodStockSchema)
