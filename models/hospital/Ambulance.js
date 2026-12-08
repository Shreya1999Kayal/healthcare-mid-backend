const mongoose = require("mongoose")
const { AMBULANCE_TYPES, AMBULANCE_STATUS, AMBULANCE_EQUIPMENT } = require("../../utils/constants.utils.js")

// CHANGED: current trip, filled only while status is "on-duty"
const tripSchema = new mongoose.Schema(
  {
    patient: { type: String, required: true, trim: true, maxlength: 100 },
    pickup: { type: String, required: true, trim: true, maxlength: 200 },
    startedAt: { type: Date, default: Date.now },
  },
  { _id: false },
)

// CHANGED: one document = one ambulance (same names as AmbulanceVehicle in React)
const ambulanceSchema = new mongoose.Schema(
  {
    // Which hospital this ambulance belongs to
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },

    vehicleNo: { type: String, required: true, trim: true, uppercase: true, maxlength: 20 },
    type: { type: String, enum: AMBULANCE_TYPES, required: true },
    driver: { type: String, required: true, trim: true, maxlength: 100 },
    driverPhone: { type: String, required: true, match: /^[0-9]{10}$/ },
    equipment: [{ type: String, enum: AMBULANCE_EQUIPMENT }],
    lastServiced: { type: Date, required: true },
    status: { type: String, enum: Object.values(AMBULANCE_STATUS), default: AMBULANCE_STATUS.AVAILABLE },
    trip: { type: tripSchema, default: null }, // null when not on a trip
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

// Same vehicle number only once per hospital
ambulanceSchema.index({ hospitalId: 1, vehicleNo: 1 }, { unique: true })

module.exports = mongoose.model("Ambulance", ambulanceSchema)
