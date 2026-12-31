const express = require("express")
const router = express.Router()

const AdminBloodBankController = require("../../controllers/admin/adminBloodBankController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/admin/blood-banks (admin only)
router.use(authMiddleware, authorizeRoles(ROLES.ADMIN))

/**
 * @swagger
 * /api/admin/blood-banks:
 *   get:
 *     tags: [Admin - Blood banks]
 *     summary: Approved blood banks with stock (search + pagination)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: number, example: 1 } }
 *       - { in: query, name: limit, schema: { type: number, example: 5 } }
 *       - { in: query, name: search, schema: { type: string, example: "kolkata" } }
 *     responses:
 *       200:
 *         description: data.banks, data.stats, data.pagination
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", AdminBloodBankController.getBloodBanks)

/**
 * @swagger
 * /api/admin/blood-banks/camps:
 *   get:
 *     tags: [Admin - Blood banks]
 *     summary: Donation camps of every organiser (search + status + pagination)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: number, example: 1 } }
 *       - { in: query, name: limit, schema: { type: number, example: 5 } }
 *       - { in: query, name: search, schema: { type: string, example: "drive" } }
 *       - { in: query, name: status, schema: { type: string, enum: [today, upcoming, completed, cancelled] } }
 *     responses:
 *       200:
 *         description: data.camps, data.pagination
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/camps", AdminBloodBankController.getCamps)

/**
 * @swagger
 * /api/admin/blood-banks/{userId}/active:
 *   patch:
 *     tags: [Admin - Blood banks]
 *     summary: Suspend / reactivate a blood bank (toggle, no body)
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
router.patch("/:userId/active", AdminBloodBankController.toggleBloodBankActive)

module.exports = router
