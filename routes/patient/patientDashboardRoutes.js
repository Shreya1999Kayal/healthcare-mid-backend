const express = require("express")
const router = express.Router()

const PatientDashboardController = require("../../controllers/patient/patientDashboardController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/patient/dashboard
router.use(authMiddleware, authorizeRoles(ROLES.PATIENT))

/**
 * @swagger
 * /api/patient/dashboard:
 *   get:
 *     tags: [Patient - Dashboard]
 *     summary: My dashboard counts, next appointment and last 5 appointments
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Patient dashboard fetched
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", PatientDashboardController.getPatientDashboard)

module.exports = router
