const mongoose = require("mongoose")
const Notification = require("../../models/notification/Notification")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, NOTIFICATION_LIST_LIMIT, ROLES } = require("../../utils/constants.utils.js")
const { toNotificationData } = require("../../services/common/notificationService")

class DonorNotificationController {
  getNotifications = async (req, res) => {
    try {
      const filter = { userId: req.user._id, role: ROLES.DONOR }
      if (req.query.unread === "true") filter.isRead = false
      const notifications = await Notification.find(filter).sort({ createdAt: -1 }).limit(NOTIFICATION_LIST_LIMIT)
      return sendSuccess(res, STATUS.OK, "Notifications fetched successfully.", {
        notifications: notifications.map(toNotificationData),
      })
    } catch (error) {
      console.log("Error loading donor notifications -", error.message)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load notifications.")
    }
  }

  getUnreadCount = async (req, res) => {
    try {
      const count = await Notification.countDocuments({ userId: req.user._id, role: ROLES.DONOR, isRead: false })
      return sendSuccess(res, STATUS.OK, "Unread count fetched successfully.", { count })
    } catch (error) {
      console.log("Error loading donor notification count -", error.message)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load unread count.")
    }
  }

  markRead = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return sendError(res, STATUS.NOT_FOUND, "Notification not found.")
    try {
      const notification = await Notification.findOne({ _id: req.params.id, userId: req.user._id, role: ROLES.DONOR })
      if (!notification) return sendError(res, STATUS.NOT_FOUND, "Notification not found.")
      notification.isRead = true
      await notification.save()
      return sendSuccess(res, STATUS.OK, "Notification marked as read.", { notification: toNotificationData(notification) })
    } catch (error) {
      console.log("Error updating donor notification -", error.message)
      return sendError(res, STATUS.SERVER_ERROR, "Could not update notification.")
    }
  }

  markAllRead = async (req, res) => {
    try {
      await Notification.updateMany({ userId: req.user._id, role: ROLES.DONOR, isRead: false }, { isRead: true })
      return sendSuccess(res, STATUS.OK, "All notifications marked as read.")
    } catch (error) {
      console.log("Error updating donor notifications -", error.message)
      return sendError(res, STATUS.SERVER_ERROR, "Could not update notifications.")
    }
  }
}

module.exports = new DonorNotificationController()
