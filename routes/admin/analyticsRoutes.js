const express = require("express")
const router = express.Router()

const AnalyticsController = require("../../controllers/admin/analyticsController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new code, mounted at /api/admin/dashboard (admin only)
router.use(authMiddleware, authorizeRoles(ROLES.ADMIN))

/**
 * @swagger
 * /api/admin/dashboard:
 *   get:
 *     tags: [Admin - Dashboard]
 *     summary: Dashboard counts and chart data (last 6 months)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: data.stats (counts, revenue) and data.charts (each { labels, data })
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", AnalyticsController.getAdminDashboard)

module.exports = router
