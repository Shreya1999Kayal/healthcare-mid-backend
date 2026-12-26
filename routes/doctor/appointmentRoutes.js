const express = require("express")
const router = express.Router()

const DoctorAppointmentController = require("../../controllers/doctor/appointmentController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadDoctor = require("../../middlewares/doctor/doctorMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { appointmentStatusSchema } = require("../../validators/appointment/appointmentValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/doctor/appointments (same guard as scheduleRoutes)
router.use(authMiddleware, authorizeRoles(ROLES.DOCTOR), requireApproval, loadDoctor)

/**
 * @swagger
 * /api/doctor/appointments:
 *   get:
 *     tags: [Doctor - Appointments]
 *     summary: My appointments (filters optional)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           example: "2026-12-10"
 *       - in: query
 *         name: chamberId
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, confirmed, cancelled, completed]
 *     responses:
 *       200:
 *         description: Appointments fetched
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", DoctorAppointmentController.getDoctorAppointments)

/**
 * @swagger
 * /api/doctor/appointments/{id}/status:
 *   patch:
 *     tags: [Doctor - Appointments]
 *     summary: Confirm, complete or cancel
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [confirmed, completed, cancelled, no-show]
 *               cancelReason:
 *                 type: string
 *     responses:
 *       200:
 *         description: Status updated
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/:id/status", validate(appointmentStatusSchema), DoctorAppointmentController.updateAppointmentStatus)

module.exports = router
