const express = require("express")
const router = express.Router()

const UserController = require("../../controllers/user/userController")
const authMiddleware = require("../../middlewares/common/authMiddleware")

/**
 * @swagger
 * /api/user/profile:
 *   get:
 *     tags: [Auth]
 *     summary: Logged in user's profile (test your token here)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Profile
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
router.get("/profile", authMiddleware, UserController.getProfile)

module.exports = router