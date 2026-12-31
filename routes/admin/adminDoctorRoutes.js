const express = require("express")
// CHANGED: new file, same as adminHospitalRoutes. mergeParams so :userId reaches req.params
const router = express.Router({ mergeParams: true })

const AdminController = require("../../controllers/admin/adminController")
const ChamberController = require("../../controllers/doctor/chamberController")
const ScheduleController = require("../../controllers/doctor/scheduleController")
// CHANGED: reuse the doctor's own controllers, because loadDoctorForAdmin already sets req.doctor
const AppointmentController = require("../../controllers/doctor/appointmentController")
const QueueController = require("../../controllers/doctor/queueController")
const ConsultationController = require("../../controllers/doctor/consultationController")
const PatientController = require("../../controllers/doctor/patientController")
const PrescriptionController = require("../../controllers/doctor/prescriptionController")
const FollowUpController = require("../../controllers/doctor/followUpController")
const DoctorReviewController = require("../../controllers/doctor/doctorReviewController")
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

// CHANGED: read-only data for the admin doctor tabs (these routes were missing, so the tabs were empty)
router.get("/stats", adminOnDoctor, AdminController.getDoctorStats)
router.get("/reviews", adminOnDoctor, DoctorReviewController.getDoctorReviews)
router.get("/appointments", adminOnDoctor, AppointmentController.getDoctorAppointments)
router.get("/queue", adminOnDoctor, QueueController.getQueue)
router.get("/consultations/today", adminOnDoctor, ConsultationController.getToday)
router.get("/consultations/past", adminOnDoctor, ConsultationController.getPast)
router.get("/patients", adminOnDoctor, PatientController.getPatients)
router.get("/prescriptions", adminOnDoctor, PrescriptionController.getDoctorPrescriptions)
router.get("/follow-ups", adminOnDoctor, FollowUpController.getFollowUps)

module.exports = router
