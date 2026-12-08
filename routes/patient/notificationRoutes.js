const express = require("express")
const router = express.Router()

const PatientNotificationController = require("../../controllers/patient/notificationController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/patient/notifications
router.use(authMiddleware, authorizeRoles(ROLES.PATIENT))

/**
 * @swagger
 * /api/patient/notifications:
 *   get:
 *     tags: [Patient - Notifications]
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
router.get("/", PatientNotificationController.getMyNotifications)

/**
 * @swagger
 * /api/patient/notifications/unread-count:
 *   get:
 *     tags: [Patient - Notifications]
 *     summary: Unread count for the bell badge
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Unread count fetched
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
router.get("/unread-count", PatientNotificationController.getUnreadCount)

// CHANGED: keep above "/:id/read"
/**
 * @swagger
 * /api/patient/notifications/read-all:
 *   patch:
 *     tags: [Patient - Notifications]
 *     summary: Mark all my notifications as read
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All marked as read
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
router.patch("/read-all", PatientNotificationController.markAllAsRead)

/**
 * @swagger
 * /api/patient/notifications/{id}/read:
 *   patch:
 *     tags: [Patient - Notifications]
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
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/:id/read", PatientNotificationController.markAsRead)

module.exports = router
