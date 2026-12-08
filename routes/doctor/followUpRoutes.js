const express = require("express")
const router = express.Router()

const DoctorFollowUpController = require("../../controllers/doctor/followUpController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadDoctor = require("../../middlewares/doctor/doctorMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/doctor/follow-ups (same guard as consultationRoutes)
router.use(authMiddleware, authorizeRoles(ROLES.DOCTOR), requireApproval, loadDoctor)

/**
 * @swagger
 * /api/doctor/follow-ups:
 *   get:
 *     tags: [Doctor - Follow-ups]
 *     summary: Prescriptions with a follow-up date + today's date
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Follow-ups fetched
 */
router.get("/", DoctorFollowUpController.getFollowUps)

/**
 * @swagger
 * /api/doctor/follow-ups/{id}/remind:
 *   patch:
 *     tags: [Doctor - Follow-ups]
 *     summary: Send the patient an in-app reminder
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Reminder sent
 */
router.patch("/:id/remind", DoctorFollowUpController.remind)

/**
 * @swagger
 * /api/doctor/follow-ups/{id}/reschedule:
 *   patch:
 *     tags: [Doctor - Follow-ups]
 *     summary: Change the follow-up date
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [dueDate]
 *             properties:
 *               dueDate: { type: string, example: "2026-12-20" }
 *     responses:
 *       200:
 *         description: Follow-up rescheduled
 */
router.patch("/:id/reschedule", DoctorFollowUpController.reschedule)

/**
 * @swagger
 * /api/doctor/follow-ups/{id}/done:
 *   patch:
 *     tags: [Doctor - Follow-ups]
 *     summary: Mark the follow-up as done
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Follow-up done
 */
router.patch("/:id/done", DoctorFollowUpController.markDone)

module.exports = router
