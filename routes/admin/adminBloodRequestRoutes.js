const express = require("express")
const router = express.Router()

const AdminBloodRequestController = require("../../controllers/admin/adminBloodRequestController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/admin/blood-requests (view only)
router.use(authMiddleware, authorizeRoles(ROLES.ADMIN))

/**
 * @swagger
 * /api/admin/blood-requests:
 *   get:
 *     tags: [Admin - Blood requests]
 *     summary: Every blood request from hospitals and patients (filters + pagination)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: number, example: 1 } }
 *       - { in: query, name: limit, schema: { type: number, example: 5 } }
 *       - { in: query, name: search, schema: { type: string, example: "rahul" } }
 *       - { in: query, name: status, schema: { type: string, enum: [pending, accepted, dispatched, delivered, rejected, cancelled, closed] } }
 *       - { in: query, name: bloodGroup, schema: { type: string, example: "O+" } }
 *       - { in: query, name: urgency, schema: { type: string, enum: [normal, urgent, emergency] } }
 *       - { in: query, name: source, schema: { type: string, enum: [hospital, patient] } }
 *     responses:
 *       200:
 *         description: data.requests, data.stats, data.pagination
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", AdminBloodRequestController.getBloodRequests)

module.exports = router
