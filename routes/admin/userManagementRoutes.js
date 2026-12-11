const express = require("express")
const router = express.Router()

const UserManagementController = require("../../controllers/admin/userManagementController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/admin/users (own path, so router.use is safe here)
router.use(authMiddleware, authorizeRoles(ROLES.ADMIN))

/**
 * @swagger
 * /api/admin/users:
 *   get:
 *     tags: [Admin - Users]
 *     summary: Every registered account except admin (filters + pagination)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: number, example: 1 } }
 *       - { in: query, name: limit, schema: { type: number, example: 5 } }
 *       - { in: query, name: search, schema: { type: string, example: "amit" } }
 *       - { in: query, name: role, schema: { type: string, enum: [patient, doctor, hospital, bloodBank, camp, donor] } }
 *       - { in: query, name: status, schema: { type: string, enum: [active, blocked] } }
 *     responses:
 *       200:
 *         description: data.users, data.stats and data.pagination
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", UserManagementController.getUsers)

/**
 * @swagger
 * /api/admin/users/{userId}/block:
 *   patch:
 *     tags: [Admin - Users]
 *     summary: Block / unblock a user (blocked = cannot login)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: data.userId and data.status
 *       404:
 *         description: User not found
 */
router.patch("/:userId/block", UserManagementController.toggleUserBlock)

module.exports = router
