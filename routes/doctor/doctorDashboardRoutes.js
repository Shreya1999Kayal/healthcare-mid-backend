const express = require("express")
const router = express.Router()

const DoctorDashboardController = require("../../controllers/doctor/doctorDashboardController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadDoctor = require("../../middlewares/doctor/doctorMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/doctor/dashboard (same guard as doctorReviewRoutes)
router.use(authMiddleware, authorizeRoles(ROLES.DOCTOR), requireApproval, loadDoctor)

/**
 * @swagger
 * /api/doctor/dashboard:
 *   get:
 *     tags: [Doctor - Dashboard]
 *     summary: Counts, today's list, next appointment, patients by chamber, last 7 days
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: chamberId
 *         schema:
 *           type: string
 *         description: Chamber id, or "all"
 *     responses:
 *       200:
 *         description: Doctor dashboard fetched
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *       404:
 *         description: Chamber not found
 */
router.get("/", DoctorDashboardController.getDoctorDashboard)

module.exports = router
