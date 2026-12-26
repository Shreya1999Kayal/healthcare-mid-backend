const express = require("express")
const router = express.Router()

const CampDashboardController = require("../../controllers/bloodBank/campDashboardController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadBloodBank = require("../../middlewares/bloodBank/bloodBankMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file - same guard as campReportRoutes (camp only, approved, record loaded)
router.use(authMiddleware, authorizeRoles(ROLES.CAMP), requireApproval, loadBloodBank)

/**
 * @swagger
 * /api/blood-bank/camp-dashboard:
 *   get:
 *     tags: [Camp - Dashboard]
 *     summary: Camp dashboard counts + chart data (units by blood group, donor status, last 6 months)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: stats, todayCamps, upcomingCamps, donorStatus, unitsByGroup, monthLabels, monthlyUnits, monthlyCamps, recentHandovers
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", CampDashboardController.getMyDashboard)

module.exports = router
