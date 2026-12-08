const mongoose = require("mongoose")
const { CHAMBER_TYPES } = require("../../utils/constants.utils.js")

// CHANGED: new file, one place where a doctor sees patients
const chamberSchema = new mongoose.Schema(
  {
    // Which doctor this chamber belongs to
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true, index: true },

    chamberType: { type: String, enum: Object.values(CHAMBER_TYPES), required: true },

    // Only for "hospital" type (name, address, phone come from the Hospital model)
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", default: null },

    // Only for "clinic" type (doctor types these)
    clinicName: { type: String, trim: true, maxlength: 100, default: "" },
    address: { type: String, trim: true, maxlength: 300, default: "" },
    city: { type: String, trim: true, default: "" },
    pincode: { type: String, trim: true, default: "" },
    phone: { type: String, trim: true, default: "" },

    // Same names as DoctorChamberDetail in React
    room: { type: String, trim: true, maxlength: 100, default: "" },
    fee: { type: Number, required: true, min: 0 },
    available: { type: Boolean, default: true }, // taking new bookings
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

module.exports = mongoose.model("Chamber", chamberSchema)
