const express = require("express")
const router = express.Router()

const PatientAppointmentController = require("../../controllers/patient/appointmentController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
// CHANGED: bookAppointmentSchema removed, booking now goes through /api/patient/payments/create-order
const {
  cancelAppointmentSchema,
  rescheduleAppointmentSchema,
} = require("../../validators/appointment/appointmentValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/patient/appointments
router.use(authMiddleware, authorizeRoles(ROLES.PATIENT))

/**
 * @swagger
 * /api/patient/appointments:
 *   get:
 *     tags: [Patient - Appointments]
 *     summary: My appointments
 *     security:
 *       - bearerAuth: []
 *     parameters:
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
 */
router.get("/", PatientAppointmentController.getMyAppointments)

/**
 * @swagger
 * /api/patient/appointments/{id}/cancel:
 *   patch:
 *     tags: [Patient - Appointments]
 *     summary: Cancel my appointment
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               cancelReason:
 *                 type: string
 *     responses:
 *       200:
 *         description: Appointment cancelled
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/:id/cancel", validate(cancelAppointmentSchema), PatientAppointmentController.cancelAppointment)

/**
 * @swagger
 * /api/patient/appointments/{id}/reschedule:
 *   patch:
 *     tags: [Patient - Appointments]
 *     summary: Reschedule my appointment (goes back to pending)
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
 *             required: [date, time]
 *             properties:
 *               chamberId:
 *                 type: string
 *                 description: Optional, same doctor's chamber. Empty = keep same chamber
 *               date:
 *                 type: string
 *                 example: "2026-12-12"
 *               time:
 *                 type: string
 *                 example: "10:00 AM"
 *     responses:
 *       200:
 *         description: Appointment rescheduled
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 *       409:
 *         description: Slot already booked
 */
// CHANGED: new route
router.patch(
  "/:id/reschedule",
  validate(rescheduleAppointmentSchema),
  PatientAppointmentController.rescheduleAppointment,
)

module.exports = router
