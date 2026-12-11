const express = require("express")
const router = express.Router()

const AdminEmergencyController = require("../../controllers/admin/adminEmergencyController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/admin/emergency-cases (view only)
router.use(authMiddleware, authorizeRoles(ROLES.ADMIN))

/**
 * @swagger
 * /api/admin/emergency-cases:
 *   get:
 *     tags: [Admin - Emergency]
 *     summary: Every hospital's emergency cases (filters + pagination)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: number, example: 1 } }
 *       - { in: query, name: limit, schema: { type: number, example: 5 } }
 *       - { in: query, name: search, schema: { type: string, example: "chest" } }
 *       - { in: query, name: hospitalId, schema: { type: string } }
 *       - { in: query, name: status, schema: { type: string, enum: [incoming, arrived, in-treatment, admitted, discharged, transferred] } }
 *     responses:
 *       200:
 *         description: data.cases, data.stats, data.hospitalOptions, data.pagination
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", AdminEmergencyController.getEmergencyCases)

module.exports = router
