const express = require("express")
const router = express.Router()

const BankCampReviewController = require("../../controllers/bloodBank/campReviewController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadBloodBank = require("../../middlewares/bloodBank/bloodBankMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { bankCampReviewSchema } = require("../../validators/patient/feedbackValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, /api/blood-bank/camp-reviews - verified blood bank only (not camp)
router.use(authMiddleware, authorizeRoles(ROLES.BLOOD_BANK), requireApproval, loadBloodBank)

/**
 * @swagger
 * /api/blood-bank/camp-reviews/reviewable:
 *   get:
 *     tags: [Blood Bank - Camp reviews]
 *     summary: Accepted camp handovers not reviewed yet
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: data.handovers
 */
router.get("/reviewable", BankCampReviewController.getReviewableHandovers)

/**
 * @swagger
 * /api/blood-bank/camp-reviews:
 *   get:
 *     tags: [Blood Bank - Camp reviews]
 *     summary: My camp reviews (pending / approved / rejected)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: data.feedbacks
 *   post:
 *     tags: [Blood Bank - Camp reviews]
 *     summary: Review a camp whose handover I accepted (goes to pending)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [campCollectionId, rating, comment]
 *             properties:
 *               campCollectionId: { type: string }
 *               rating: { type: number, example: 4 }
 *               comment: { type: string, example: "Units labelled correctly, handed over on time" }
 *     responses:
 *       201:
 *         description: data.feedback
 *       409:
 *         description: Already reviewed
 */
router.get("/", BankCampReviewController.getMyReviews)
router.post("/", validate(bankCampReviewSchema), BankCampReviewController.createReview)

module.exports = router
