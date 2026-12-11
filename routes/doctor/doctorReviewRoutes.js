const express = require("express")
const router = express.Router()

const DoctorReviewController = require("../../controllers/doctor/doctorReviewController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadDoctor = require("../../middlewares/doctor/doctorMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/doctor/reviews (same guard as followUpRoutes)
router.use(authMiddleware, authorizeRoles(ROLES.DOCTOR), requireApproval, loadDoctor)

/**
 * @swagger
 * /api/doctor/reviews:
 *   get:
 *     tags: [Doctor - Reviews]
 *     summary: My admin-approved reviews (read-only)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: data.reviews
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", DoctorReviewController.getDoctorReviews)

module.exports = router
