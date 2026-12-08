const mongoose = require("mongoose")
const { ROLES, NOTIFICATION_TYPES } = require("../../utils/constants.utils.js")

// CHANGED: new model, one in-app notification for one user
const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true }, // who receives it
    role: { type: String, enum: Object.values(ROLES), required: true }, // "patient" now, other roles later
    type: { type: String, enum: Object.values(NOTIFICATION_TYPES), required: true },
    message: { type: String, required: true, trim: true, maxlength: 300 },
    link: { type: String, trim: true, default: "" }, // section name, e.g. "appointments"
    isRead: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

// list newest first + unread count fast
notificationSchema.index({ userId: 1, createdAt: -1 })

module.exports = mongoose.model("Notification", notificationSchema)
