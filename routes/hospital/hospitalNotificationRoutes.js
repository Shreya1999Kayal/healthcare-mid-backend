const express = require("express")
const router = express.Router()

const HospitalNotificationController = require("../../controllers/hospital/hospitalNotificationController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/hospital/notifications
// No requireApproval / loadHospital: "verification approved / rejected" must reach a hospital that is not approved yet
router.use(authMiddleware, authorizeRoles(ROLES.HOSPITAL))

/**
 * @swagger
 * /api/hospital/notifications:
 *   get:
 *     tags: [Hospital - Notifications]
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
router.get("/", HospitalNotificationController.getHospitalNotifications)

/**
 * @swagger
 * /api/hospital/notifications/unread-count:
 *   get:
 *     tags: [Hospital - Notifications]
 *     summary: Unread count for the bell badge
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Unread count fetched
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
router.get("/unread-count", HospitalNotificationController.getHospitalUnreadCount)

// CHANGED: keep above "/:id/read"
/**
 * @swagger
 * /api/hospital/notifications/read-all:
 *   patch:
 *     tags: [Hospital - Notifications]
 *     summary: Mark all my notifications as read
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All marked as read
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
router.patch("/read-all", HospitalNotificationController.markAllHospitalNotificationsRead)

/**
 * @swagger
 * /api/hospital/notifications/{id}/read:
 *   patch:
 *     tags: [Hospital - Notifications]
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
router.patch("/:id/read", HospitalNotificationController.markHospitalNotificationRead)

module.exports = router
