const mongoose = require("mongoose")
const { DEPARTMENT_STATUS } = require("../../utils/constants.utils.js")

const departmentSchema = new mongoose.Schema(
  {
    // Which hospital this department belongs to
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },

    // Same names as HospitalDepartment in React
    name: { type: String, required: true, trim: true, maxlength: 100 },
    head: { type: String, required: true, trim: true, maxlength: 50 }, // head doctor
    doctors: { type: Number, required: true, min: 1 },
    floor: { type: String, required: true, trim: true, maxlength: 100 },
    // phone is optional: empty or exactly 10 digits
    phone: { type: String, default: "", match: [/^([0-9]{10})?$/, "Phone number must be exactly 10 digits"] },
    opdTimings: { type: String, required: true, trim: true, maxlength: 100 },
    services: { type: [String], default: [] },
    status: { type: String, enum: Object.values(DEPARTMENT_STATUS), default: DEPARTMENT_STATUS.OPEN },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

// Same department only once per hospital
departmentSchema.index({ hospitalId: 1, name: 1 }, { unique: true })

module.exports = mongoose.model("Department", departmentSchema)
