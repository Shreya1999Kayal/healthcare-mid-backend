const express = require("express")
const router = express.Router()

const BloodReviewController = require("../../controllers/bloodBank/bloodReviewController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadBloodBank = require("../../middlewares/bloodBank/bloodBankMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file - same guard as hospitalReviewRoutes (blood bank + camp)
router.use(authMiddleware, authorizeRoles(ROLES.BLOOD_BANK, ROLES.CAMP), requireApproval, loadBloodBank)

/**
 * @swagger
 * /api/blood-bank/reviews:
 *   get:
 *     tags: [Blood Bank - Reviews]
 *     summary: My admin-approved reviews + rating summary (read-only)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: data.reviews, data.summary
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", BloodReviewController.getBloodBankReviews)

module.exports = router
