const mongoose = require("mongoose")
const { WEEK_DAYS } = require("../../utils/constants.utils.js")

// CHANGED: new file, weekly hours of ONE chamber (WeeklyScheduleForm in React)
const scheduleSchema = new mongoose.Schema(
  {
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true, index: true },

    // one schedule per chamber, so unique
    chamberId: { type: mongoose.Schema.Types.ObjectId, ref: "Chamber", required: true, unique: true },

    days: [{ type: String, enum: WEEK_DAYS }], // ["Mon", "Wed"]
    start: { type: String, required: true }, // "09:00"
    end: { type: String, required: true }, // "13:00"
    slotMinutes: { type: Number, required: true }, // 30
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

module.exports = mongoose.model("Schedule", scheduleSchema)
