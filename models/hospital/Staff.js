const mongoose = require("mongoose")
const { STAFF_STATUS, STAFF_SHIFTS, STAFF_PERMISSIONS } = require("../../utils/constants.utils.js")

// CHANGED: new file, hospital staff records (staff don't log in)
const staffSchema = new mongoose.Schema(
  {
    // Which hospital this staff belongs to
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },

    name: { type: String, required: true, trim: true, maxlength: 50 },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, match: [/^[0-9]{10}$/, "Phone number must be exactly 10 digits"] },
    designation: { type: String, required: true, trim: true, maxlength: 50 }, // e.g. Nurse, Receptionist
    department: { type: String, default: "", trim: true, maxlength: 100 },
    shift: { type: String, enum: STAFF_SHIFTS, default: "morning" },
    permissions: { type: [String], enum: STAFF_PERMISSIONS, default: [] },
    status: { type: String, enum: Object.values(STAFF_STATUS), default: STAFF_STATUS.ACTIVE },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

// Same email only once per hospital
staffSchema.index({ hospitalId: 1, email: 1 }, { unique: true })

module.exports = mongoose.model("Staff", staffSchema)
