const mongoose = require("mongoose")
const Notification = require("../../models/notification/Notification")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, NOTIFICATION_LIST_LIMIT } = require("../../utils/constants.utils.js")
const { toNotificationData } = require("../../services/common/notificationService")

// CHANGED: new file, same as patient notificationController - hospital reads only its own (userId from token)
class HospitalNotificationController {
  // ================= LIST =================
  // ?unread=true (optional)
  getHospitalNotifications = async (req, res) => {
    const filter = { userId: req.user._id }
    if (req.query.unread === "true") {
      filter.isRead = false
    }

    const notifications = await Notification.find(filter).sort({ createdAt: -1 }).limit(NOTIFICATION_LIST_LIMIT)

    return sendSuccess(res, STATUS.OK, "Notifications fetched successfully.", {
      notifications: notifications.map(toNotificationData),
    })
  }

  // ================= UNREAD COUNT (bell badge) =================
  getHospitalUnreadCount = async (req, res) => {
    const count = await Notification.countDocuments({ userId: req.user._id, isRead: false })

    return sendSuccess(res, STATUS.OK, "Unread count fetched successfully.", { count: count })
  }

  // ================= MARK ONE READ =================
  markHospitalNotificationRead = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, STATUS.NOT_FOUND, "Notification not found.")
    }

    // _id + userId -> can't touch another user's notification
    const notification = await Notification.findOne({ _id: req.params.id, userId: req.user._id })
    if (!notification) {
      return sendError(res, STATUS.NOT_FOUND, "Notification not found.")
    }

    notification.isRead = true
    await notification.save()

    return sendSuccess(res, STATUS.OK, "Notification marked as read.", {
      notification: toNotificationData(notification),
    })
  }

  // ================= MARK ALL READ =================
  markAllHospitalNotificationsRead = async (req, res) => {
    await Notification.updateMany({ userId: req.user._id, isRead: false }, { isRead: true })

    return sendSuccess(res, STATUS.OK, "All notifications marked as read.")
  }
}

module.exports = new HospitalNotificationController()
