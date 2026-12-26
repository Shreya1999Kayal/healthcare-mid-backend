const express = require("express")
const router = express.Router()

const PatientFeedbackController = require("../../controllers/patient/feedbackController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { createFeedbackSchema } = require("../../validators/patient/feedbackValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/patient/reviews
router.use(authMiddleware, authorizeRoles(ROLES.PATIENT))

/**
 * @swagger
 * /api/patient/reviews/eligible:
 *   get:
 *     tags: [Patient - Reviews]
 *     summary: Completed appointments, delivered blood requests and donor donations not reviewed yet
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: data.appointments
 */
router.get("/eligible", PatientFeedbackController.getEligibleAppointments) // CHANGED: keep above "/:id"

/**
 * @swagger
 * /api/patient/reviews/doctor/{doctorId}:
 *   get:
 *     tags: [Patient - Reviews]
 *     summary: Approved reviews of one doctor
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: doctorId, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: data.reviews
 */
router.get("/doctor/:doctorId", PatientFeedbackController.getDoctorFeedbacks)

/**
 * @swagger
 * /api/patient/reviews:
 *   get:
 *     tags: [Patient - Reviews]
 *     summary: My reviews (all statuses)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: data.feedbacks
 *   post:
 *     tags: [Patient - Reviews]
 *     summary: Write a review (completed appointment only, goes to pending)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [appointmentId, rating, comment]
 *             properties:
 *               appointmentId: { type: string }
 *               targetType: { type: string, enum: [doctor, hospital], example: "hospital" }
 *               rating: { type: number, example: 5 }
 *               comment: { type: string, example: "Clean wards and kind nurses" }
 *     responses:
 *       201:
 *         description: data.feedback
 *       400:
 *         description: Appointment not completed
 *       409:
 *         description: Already reviewed
 */
router.get("/", PatientFeedbackController.getMyFeedbacks)
router.post("/", validate(createFeedbackSchema), PatientFeedbackController.createFeedback)

/**
 * @swagger
 * /api/patient/reviews/{id}:
 *   delete:
 *     tags: [Patient - Reviews]
 *     summary: Delete my review (pending only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Deleted
 */
router.delete("/:id", PatientFeedbackController.deleteFeedback)

module.exports = router
