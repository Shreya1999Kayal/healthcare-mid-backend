const express = require("express")
const router = express.Router()
const controller = require("../../controllers/donor/donorNotificationController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

router.use(authMiddleware, authorizeRoles(ROLES.DONOR))
router.get("/", controller.getNotifications)
router.get("/unread-count", controller.getUnreadCount)
router.patch("/read-all", controller.markAllRead)
router.patch("/:id/read", controller.markRead)

module.exports = router
