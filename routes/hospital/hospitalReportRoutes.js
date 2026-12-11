const express = require("express")
const router = express.Router()

const HospitalReportController = require("../../controllers/hospital/hospitalReportController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadHospital = require("../../middlewares/hospital/hospitalMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/hospital/reports (same guard as hospitalAppointmentRoutes)
router.use(authMiddleware, authorizeRoles(ROLES.HOSPITAL), requireApproval, loadHospital)

/**
 * @swagger
 * /api/hospital/reports:
 *   get:
 *     tags: [Hospital - Reports]
 *     summary: Reports and analytics of my hospital (read-only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: period
 *         schema:
 *           type: string
 *           enum: [week, month, year]
 *           example: week
 *     responses:
 *       200:
 *         description: data.report (kpis, trend, departments, appointmentOutcomes, bedOccupancy, topDoctors)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", HospitalReportController.getHospitalReport)

module.exports = router
