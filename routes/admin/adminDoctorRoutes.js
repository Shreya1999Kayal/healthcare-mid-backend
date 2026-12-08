const express = require("express")
// CHANGED: new file, same as adminHospitalRoutes. mergeParams so :userId reaches req.params
const router = express.Router({ mergeParams: true })

const AdminController = require("../../controllers/admin/adminController")
const ChamberController = require("../../controllers/doctor/chamberController")
const ScheduleController = require("../../controllers/doctor/scheduleController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const loadDoctorForAdmin = require("../../middlewares/admin/adminDoctorMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// admin logged in -> req.doctor of :userId loaded
const adminOnDoctor = [authMiddleware, authorizeRoles(ROLES.ADMIN), loadDoctorForAdmin]

/**
 * @swagger
 * /api/admin/doctors/{userId}:
 *   get:
 *     tags: [Admin - Doctors]
 *     summary: One doctor's details (Overview tab)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: data.doctor
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.get("/", adminOnDoctor, AdminController.getDoctorDetails)

/**
 * @swagger
 * /api/admin/doctors/{userId}/chambers:
 *   get:
 *     tags: [Admin - Doctors]
 *     summary: Chambers of one doctor (read-only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: data.chambers
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 */
router.get("/chambers", adminOnDoctor, ChamberController.getChambers) // same controller as the doctor

/**
 * @swagger
 * /api/admin/doctors/{userId}/schedule:
 *   get:
 *     tags: [Admin - Doctors]
 *     summary: Weekly schedule, leaves and special days of one chamber (read-only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *       - { in: query, name: chamberId, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: data.schedule, data.leaves, data.specials
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 */
router.get("/schedule", adminOnDoctor, ScheduleController.getSchedule) // same controller as the doctor

module.exports = router
