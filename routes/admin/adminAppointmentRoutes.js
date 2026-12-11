const express = require("express")
const router = express.Router()

const AdminAppointmentController = require("../../controllers/admin/adminAppointmentController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/admin/appointments (view only)
router.use(authMiddleware, authorizeRoles(ROLES.ADMIN))

/**
 * @swagger
 * /api/admin/appointments:
 *   get:
 *     tags: [Admin - Appointments]
 *     summary: Every appointment across doctors and hospitals (filters + pagination)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: number, example: 1 } }
 *       - { in: query, name: limit, schema: { type: number, example: 5 } }
 *       - { in: query, name: search, schema: { type: string, example: "rahul" } }
 *       - { in: query, name: doctorId, schema: { type: string } }
 *       - { in: query, name: hospitalId, schema: { type: string } }
 *       - { in: query, name: status, schema: { type: string, enum: [pending, confirmed, completed, cancelled] } }
 *     responses:
 *       200:
 *         description: data.appointments, data.stats, data.doctorOptions, data.hospitalOptions, data.pagination
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", AdminAppointmentController.getAppointments)

module.exports = router
