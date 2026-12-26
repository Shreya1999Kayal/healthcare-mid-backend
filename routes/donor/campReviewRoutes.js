const express = require("express")
const router = express.Router()

const DonorCampReviewController = require("../../controllers/donor/campReviewController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadDonor = require("../../middlewares/donor/donorMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { donorCampReviewSchema } = require("../../validators/patient/feedbackValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, /api/donor/camp-reviews - verified donors only
router.use(authMiddleware, authorizeRoles(ROLES.DONOR), requireApproval, loadDonor)

/**
 * @swagger
 * /api/donor/camp-reviews/reviewable:
 *   get:
 *     tags: [Donor - Camp reviews]
 *     summary: Camps I donated at and not reviewed yet
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: data.camps
 */
router.get("/reviewable", DonorCampReviewController.getReviewableCamps)

/**
 * @swagger
 * /api/donor/camp-reviews:
 *   get:
 *     tags: [Donor - Camp reviews]
 *     summary: My camp reviews (pending / approved / rejected)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: data.feedbacks
 *   post:
 *     tags: [Donor - Camp reviews]
 *     summary: Review a camp I donated at (goes to pending)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [campRegistrationId, rating, comment]
 *             properties:
 *               campRegistrationId: { type: string }
 *               rating: { type: number, example: 5 }
 *               comment: { type: string, example: "Well organised, short waiting time" }
 *     responses:
 *       201:
 *         description: data.feedback
 *       409:
 *         description: Already reviewed
 */
router.get("/", DonorCampReviewController.getMyReviews)
router.post("/", validate(donorCampReviewSchema), DonorCampReviewController.createReview)

module.exports = router
