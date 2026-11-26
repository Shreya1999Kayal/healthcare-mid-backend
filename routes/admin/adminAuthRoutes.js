const express = require("express")
const router = express.Router()

const AdminAuthController = require("../../controllers/admin/adminAuthController")
const validate = require("../../middlewares/common/validationMiddleware")
const { authLimiter } = require("../../utils/limiter.utils.js")
const { loginSchema } = require("../../validators/user/authValidator")

/**
 * @swagger
 * /api/admin/auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Admin login (admin is created by the seed script)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/LoginRequest"
 *     responses:
 *       200:
 *         description: Admin login successful
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/LoginResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       429:
 *         $ref: "#/components/responses/TooManyRequests"
 */
router.post("/login", authLimiter, validate(loginSchema), AdminAuthController.adminLogin)

module.exports = router