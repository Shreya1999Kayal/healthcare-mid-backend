const mongoose = require("mongoose")
const { BRANCH_STATUS } = require("../../utils/constants.utils.js")

const branchSchema = new mongoose.Schema(
  {
    // Which hospital this branch belongs to
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },

    // Same names as HospitalBranch in React
    name: { type: String, required: true, trim: true, maxlength: 100 },
    city: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    pincode: { type: String, required: true, match: [/^[0-9]{6}$/, "Pincode must be exactly 6 digits"] },
    phone: { type: String, required: true, match: [/^[0-9]{10}$/, "Phone number must be exactly 10 digits"] },
    manager: { type: String, required: true, trim: true, maxlength: 50 },
    beds: { type: Number, required: true, min: 1 },
    emergency24x7: { type: Boolean, default: false },
    erAccepting: { type: Boolean, default: true }, // CHANGED: ER status per branch (false = diverting ambulances)
    lat: { type: Number, min: -90, max: 90, default: null }, // CHANGED: ER location (map pin), null = not set
    lng: { type: Number, min: -180, max: 180, default: null }, // CHANGED
    isMain: { type: Boolean, default: false }, // main branch can't be deleted or turned off
    status: { type: String, enum: Object.values(BRANCH_STATUS), default: BRANCH_STATUS.ACTIVE },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

// Same branch name only once per hospital
branchSchema.index({ hospitalId: 1, name: 1 }, { unique: true })

module.exports = mongoose.model("Branch", branchSchema)
