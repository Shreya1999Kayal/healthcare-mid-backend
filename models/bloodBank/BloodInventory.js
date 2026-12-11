const mongoose = require("mongoose")
const { BLOOD_GROUPS, BLOOD_INVENTORY_LOW_LIMIT, ROLES } = require("../../utils/constants.utils.js")

// CHANGED: one blood group row inside the inventory
const groupSchema = new mongoose.Schema(
  {
    group: { type: String, enum: BLOOD_GROUPS, required: true },
    totalUnits: { type: Number, default: 0, min: 0 }, // starts at 0
  },
  { _id: false },
)

// CHANGED: one inventory document per blood bank / camp login (created with all groups at 0)
const bloodInventorySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    ownerRole: { type: String, enum: [ROLES.BLOOD_BANK, ROLES.CAMP], required: true },
    groups: { type: [groupSchema], default: [] },
    lowStockLimit: { type: Number, default: BLOOD_INVENTORY_LOW_LIMIT, min: 1, max: 50 }, // this or fewer = "Low stock"
  },
  { timestamps: true, versionKey: false },
)

module.exports = mongoose.model("BloodInventory", bloodInventorySchema)
