const express = require("express")
const router = express.Router()

const AdminDonorController = require("../../controllers/admin/adminDonorController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/admin/donors (admin only)
router.use(authMiddleware, authorizeRoles(ROLES.ADMIN))

/**
 * @swagger
 * /api/admin/donors:
 *   get:
 *     tags: [Admin - Donors]
 *     summary: Approved donors with donations and eligibility (filters + pagination)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: number, example: 1 } }
 *       - { in: query, name: limit, schema: { type: number, example: 5 } }
 *       - { in: query, name: search, schema: { type: string, example: "rahul" } }
 *       - { in: query, name: bloodGroup, schema: { type: string, example: "O+" } }
 *       - { in: query, name: eligibility, schema: { type: string, enum: [eligible, waiting, notEligible] } }
 *       - { in: query, name: status, schema: { type: string, enum: [active, suspended] } }
 *     responses:
 *       200:
 *         description: data.donors, data.stats, data.pagination
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", AdminDonorController.getDonors)

/**
 * @swagger
 * /api/admin/donors/{userId}/active:
 *   patch:
 *     tags: [Admin - Donors]
 *     summary: Suspend / reactivate a donor (toggle, no body)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: data.userId, data.isActive
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.patch("/:userId/active", AdminDonorController.toggleDonorActive)

module.exports = router
