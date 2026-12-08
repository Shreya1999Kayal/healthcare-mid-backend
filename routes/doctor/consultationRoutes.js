const express = require("express")
const router = express.Router()

const DoctorConsultationController = require("../../controllers/doctor/consultationController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadDoctor = require("../../middlewares/doctor/doctorMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/doctor/consultations (same guard as queueRoutes)
router.use(authMiddleware, authorizeRoles(ROLES.DOCTOR), requireApproval, loadDoctor)

/**
 * @swagger
 * /api/doctor/consultations/today:
 *   get:
 *     tags: [Doctor - Consultations]
 *     summary: Today's confirmed patients (inside first, then checked in, then not arrived)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Today's patients fetched
 */
router.get("/today", DoctorConsultationController.getToday)

/**
 * @swagger
 * /api/doctor/consultations/past:
 *   get:
 *     tags: [Doctor - Consultations]
 *     summary: Completed visits with notes (latest 50)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Past consultations fetched
 */
router.get("/past", DoctorConsultationController.getPast)

/**
 * @swagger
 * /api/doctor/consultations/{id}:
 *   get:
 *     tags: [Doctor - Consultations]
 *     summary: One appointment with patient profile and past visits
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
 *         description: Consultation fetched
 */
router.get("/:id", DoctorConsultationController.getDetail)

/**
 * @swagger
 * /api/doctor/consultations/{id}/start:
 *   patch:
 *     tags: [Doctor - Consultations]
 *     summary: Patient goes inside (queue status in-consultation)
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
 *         description: Consultation started
 */
router.patch("/:id/start", DoctorConsultationController.start)

/**
 * @swagger
 * /api/doctor/consultations/{id}/complete:
 *   patch:
 *     tags: [Doctor - Consultations]
 *     summary: Save notes and complete the visit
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
 *             required: [symptoms, diagnosis]
 *             properties:
 *               symptoms: { type: string }
 *               observations: { type: string }
 *               notes: { type: string }
 *               diagnosis: { type: string }
 *               testsAdvised: { type: array, items: { type: string } }
 *               followUpDate: { type: string, example: "2026-12-20" }
 *     responses:
 *       200:
 *         description: Consultation completed
 */
router.patch("/:id/complete", DoctorConsultationController.complete)

module.exports = router