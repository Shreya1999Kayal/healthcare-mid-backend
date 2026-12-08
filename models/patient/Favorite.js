const mongoose = require("mongoose")
const { FAVORITE_TYPES } = require("../../utils/constants.utils.js")

// CHANGED: new model, one saved doctor / hospital of one patient
const favoriteSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    favoriteType: { type: String, enum: Object.values(FAVORITE_TYPES), required: true },
    itemId: { type: mongoose.Schema.Types.ObjectId, required: true }, // Doctor _id or Hospital _id
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

// CHANGED: same item can't be saved twice by the same patient
favoriteSchema.index({ patientId: 1, favoriteType: 1, itemId: 1 }, { unique: true })

module.exports = mongoose.model("Favorite", favoriteSchema)
