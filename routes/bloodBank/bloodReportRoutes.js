const express = require("express")
const router = express.Router()

const BloodReportController = require("../../controllers/bloodBank/bloodReportController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file - same guard as bloodRequestRoutes
// CHANGED: blood bank only - camp now has its own camp-reports route
router.use(authMiddleware, authorizeRoles(ROLES.BLOOD_BANK), requireApproval)

/**
 * @swagger
 * /api/blood-bank/reports:
 *   get:
 *     tags: [Blood Bank - Reports]
 *     summary: Units supplied, requests served and partner hospitals (from delivered requests)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Report data (stats, topHospitals, partners)
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", BloodReportController.getMyReports)

module.exports = router
