const express = require("express")
const router = express.Router()

const AdminBedAmbulanceController = require("../../controllers/admin/adminBedAmbulanceController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/admin/beds-ambulances (view only)
router.use(authMiddleware, authorizeRoles(ROLES.ADMIN))

/**
 * @swagger
 * /api/admin/beds-ambulances:
 *   get:
 *     tags: [Admin - Beds and ambulances]
 *     summary: Every hospital's free general / ICU beds and all ambulances (view only)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: data.summary, data.beds, data.ambulances, data.hospitalOptions
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", AdminBedAmbulanceController.getOverview)

module.exports = router
