const express = require("express")
const router = express.Router()

const DoctorPatientController = require("../../controllers/doctor/patientController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadDoctor = require("../../middlewares/doctor/doctorMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/doctor/patients (same guard as appointmentRoutes)
router.use(authMiddleware, authorizeRoles(ROLES.DOCTOR), requireApproval, loadDoctor)

/**
 * @swagger
 * /api/doctor/patients:
 *   get:
 *     tags: [Doctor - Patients]
 *     summary: Patients who booked with me
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Patients fetched
 */
router.get("/", DoctorPatientController.getPatients)

/**
 * @swagger
 * /api/doctor/patients/{patientId}:
 *   get:
 *     tags: [Doctor - Patients]
 *     summary: One patient's profile, visits, my prescriptions and shared records
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: patientId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Patient fetched
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/:patientId", DoctorPatientController.getPatient)

module.exports = router