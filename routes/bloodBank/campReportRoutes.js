const express = require("express")
const router = express.Router()

const CampReportController = require("../../controllers/bloodBank/campReportController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadBloodBank = require("../../middlewares/bloodBank/bloodBankMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file - same guard as campCollectionRoutes (camp only, approved, record loaded)
router.use(authMiddleware, authorizeRoles(ROLES.CAMP), requireApproval, loadBloodBank)

/**
 * @swagger
 * /api/blood-bank/camp-reports:
 *   get:
 *     tags: [Camp - Reports]
 *     summary: Camps held, donors, units collected / accepted, units by blood group, per camp and per bank
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Report data (stats, byBloodGroup, perCamp, byBank)
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", CampReportController.getMyReports)

module.exports = router
