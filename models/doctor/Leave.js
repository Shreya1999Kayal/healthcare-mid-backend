const mongoose = require("mongoose")

// CHANGED: new file, blocked dates (LeaveManager in React)
const leaveSchema = new mongoose.Schema(
  {
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true, index: true },

    // null = all chambers (React sends "all")
    chamberId: { type: mongoose.Schema.Types.ObjectId, ref: "Chamber", default: null },

    from: { type: String, required: true }, // "2026-12-24"
    to: { type: String, required: true }, // "2026-12-27"
    reason: { type: String, trim: true, maxlength: 200, required: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

module.exports = mongoose.model("Leave", leaveSchema)
