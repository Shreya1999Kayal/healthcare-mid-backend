const mongoose = require("mongoose")

// CHANGED: new file, one-day change of hours at one chamber (SpecialScheduleManager in React)
const specialScheduleSchema = new mongoose.Schema(
  {
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true, index: true },
    chamberId: { type: mongoose.Schema.Types.ObjectId, ref: "Chamber", required: true },

    date: { type: String, required: true }, // "2026-12-10"
    start: { type: String, required: true }, // "10:00"
    end: { type: String, required: true }, // "12:00"
    note: { type: String, trim: true, maxlength: 200, required: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

module.exports = mongoose.model("SpecialSchedule", specialScheduleSchema)
