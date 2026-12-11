const express = require("express")
const router = express.Router()

const BloodNotificationController = require("../../controllers/bloodBank/bloodNotificationController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/blood-bank/notifications
// No requireApproval: "verification approved / rejected" must reach a bank that is not approved yet
router.use(authMiddleware, authorizeRoles(ROLES.BLOOD_BANK, ROLES.CAMP))

/**
 * @swagger
 * /api/blood-bank/notifications:
 *   get:
 *     tags: [Blood Bank - Notifications]
 *     summary: My notifications (newest 50)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: unread
 *         schema:
 *           type: boolean
 *     responses:
 *       200:
 *         description: Notifications fetched
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
router.get("/", BloodNotificationController.getBloodNotifications)

/**
 * @swagger
 * /api/blood-bank/notifications/unread-count:
 *   get:
 *     tags: [Blood Bank - Notifications]
 *     summary: Unread count for the bell badge
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Unread count fetched
 */
router.get("/unread-count", BloodNotificationController.getBloodUnreadCount)

// keep above "/:id/read"
/**
 * @swagger
 * /api/blood-bank/notifications/read-all:
 *   patch:
 *     tags: [Blood Bank - Notifications]
 *     summary: Mark all my notifications as read
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All marked as read
 */
router.patch("/read-all", BloodNotificationController.markAllBloodNotificationsRead)

/**
 * @swagger
 * /api/blood-bank/notifications/{id}/read:
 *   patch:
 *     tags: [Blood Bank - Notifications]
 *     summary: Mark one notification as read
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Marked as read
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/:id/read", BloodNotificationController.markBloodNotificationRead)

module.exports = router
