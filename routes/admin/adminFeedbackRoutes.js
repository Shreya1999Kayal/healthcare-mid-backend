const express = require("express")
const router = express.Router()

const AdminFeedbackController = require("../../controllers/admin/adminFeedbackController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { moderateFeedbackSchema } = require("../../validators/patient/feedbackValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/admin/reviews
router.use(authMiddleware, authorizeRoles(ROLES.ADMIN))

/**
 * @swagger
 * /api/admin/reviews:
 *   get:
 *     tags: [Admin - Reviews]
 *     summary: All patient reviews (filter by status)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: status, schema: { type: string, enum: [pending, approved, rejected] } }
 *       - { in: query, name: targetType, schema: { type: string, enum: [doctor, hospital, bloodBank, camp, donor] } } # CHANGED
 *       - { in: query, name: search, schema: { type: string, example: "kind" } } # CHANGED
 *     responses:
 *       200:
 *         description: data.feedbacks, data.stats # CHANGED
 */
router.get("/", AdminFeedbackController.getFeedbacks)

/**
 * @swagger
 * /api/admin/reviews/{id}:
 *   patch:
 *     tags: [Admin - Reviews]
 *     summary: Approve or reject a review
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status: { type: string, enum: [approved, rejected] }
 *               adminNote: { type: string, example: "Abusive language" }
 *     responses:
 *       200:
 *         description: Review moderated
 */
router.patch("/:id", validate(moderateFeedbackSchema), AdminFeedbackController.moderateFeedback)

module.exports = router
