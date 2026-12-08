const express = require("express")
const router = express.Router()

const HospitalReviewController = require("../../controllers/hospital/hospitalReviewController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadHospital = require("../../middlewares/hospital/hospitalMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/hospital/reviews (same guard as hospitalAppointmentRoutes)
router.use(authMiddleware, authorizeRoles(ROLES.HOSPITAL), requireApproval, loadHospital)

/**
 * @swagger
 * /api/hospital/reviews:
 *   get:
 *     tags: [Hospital - Reviews]
 *     summary: My admin-approved reviews + rating summary (read-only)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: data.reviews, data.summary
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", HospitalReviewController.getHospitalReviews)

module.exports = router
