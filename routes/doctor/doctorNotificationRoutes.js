const express = require("express")
const router = express.Router()

const DoctorNotificationController = require("../../controllers/doctor/doctorNotificationController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/doctor/notifications
// No requireApproval: "application approved / rejected" must reach a doctor that is not approved yet
router.use(authMiddleware, authorizeRoles(ROLES.DOCTOR))

/**
 * @swagger
 * /api/doctor/notifications:
 *   get:
 *     tags: [Doctor - Notifications]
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
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", DoctorNotificationController.getDoctorNotifications)

/**
 * @swagger
 * /api/doctor/notifications/unread-count:
 *   get:
 *     tags: [Doctor - Notifications]
 *     summary: Unread count for the bell badge
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Unread count fetched
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
router.get("/unread-count", DoctorNotificationController.getDoctorUnreadCount)

// keep above "/:id/read"
/**
 * @swagger
 * /api/doctor/notifications/read-all:
 *   patch:
 *     tags: [Doctor - Notifications]
 *     summary: Mark all my notifications as read
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All marked as read
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
router.patch("/read-all", DoctorNotificationController.markAllDoctorNotificationsRead)

/**
 * @swagger
 * /api/doctor/notifications/{id}/read:
 *   patch:
 *     tags: [Doctor - Notifications]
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
router.patch("/:id/read", DoctorNotificationController.markDoctorNotificationRead)

module.exports = router