const express = require("express")
const router = express.Router()

const PatientBloodRequestController = require("../../controllers/patient/bloodRequestController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { bloodRequestFilesUpload } = require("../../middlewares/common/uploadMiddleware") // CHANGED
const { createPatientBloodRequestSchema } = require("../../validators/patient/bloodRequestValidator")
const { verifyPaymentSchema, paymentFailedSchema } = require("../../validators/payment/paymentValidator") // CHANGED: same body as booking
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: rewritten, mounted at /api/patient/blood-requests
router.use(authMiddleware, authorizeRoles(ROLES.PATIENT))

/**
 * @swagger
 * /api/patient/blood-requests/providers:
 *   get:
 *     tags: [Patient - Blood Requests]
 *     summary: Approved, active hospitals / blood banks / donors to pick
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: type, required: true, schema: { type: string, enum: [hospital, bloodBank, donor] } }
 *       - { in: query, name: group, schema: { type: string, example: "O-" } }
 *     responses:
 *       200: { description: "Providers (id, type, name, city, units) + fee" }
 */
router.get("/providers", PatientBloodRequestController.getProviders)

/**
 * @swagger
 * /api/patient/blood-requests:
 *   get:
 *     tags: [Patient - Blood Requests]
 *     summary: My paid blood requests with every provider row
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: List }
 *   post:
 *     tags: [Patient - Blood Requests]
 *     summary: Save a request (sent to providers only after payment)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [targets, patient, hospitalName, group, component, units, requiredBy, prescription, testReport]
 *             properties:
 *               targets: { type: string, example: '[{"targetType":"hospital","targetId":"..."}]' }
 *               patient: { type: string }
 *               hospitalName: { type: string }
 *               hospitalCity: { type: string }
 *               group: { type: string, example: "O-" }
 *               component: { type: string, enum: [whole-blood, prbc, platelets, plasma] }
 *               units: { type: integer, example: 2 }
 *               urgency: { type: string, enum: [normal, urgent, emergency] }
 *               requiredBy: { type: string, example: "2026-12-12" }
 *               note: { type: string }
 *               prescription: { type: string, format: binary }
 *               testReport: { type: string, format: binary }
 *     responses:
 *       201: { description: "Saved, waiting for payment" }
 */
router.get("/", PatientBloodRequestController.getMyRequests)
router.post(
  "/",
  bloodRequestFilesUpload, // CHANGED: multer first, then the text fields can be validated
  validate(createPatientBloodRequestSchema),
  PatientBloodRequestController.createRequest,
)

/**
 * @swagger
 * /api/patient/blood-requests/verify:
 *   post:
 *     tags: [Patient - Blood Requests]
 *     summary: Verify Razorpay payment -> request goes to providers
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [razorpay_order_id, razorpay_payment_id, razorpay_signature]
 *             properties:
 *               razorpay_order_id: { type: string }
 *               razorpay_payment_id: { type: string }
 *               razorpay_signature: { type: string }
 *     responses:
 *       200: { description: "Paid and sent" }
 * /api/patient/blood-requests/failed:
 *   post:
 *     tags: [Patient - Blood Requests]
 *     summary: Payment closed / failed (patient can retry)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [razorpay_order_id]
 *             properties:
 *               razorpay_order_id: { type: string }
 *     responses:
 *       200: { description: "Marked failed" }
 */
router.post("/verify", validate(verifyPaymentSchema), PatientBloodRequestController.verifyPayment)
router.post("/failed", validate(paymentFailedSchema), PatientBloodRequestController.paymentFailed)

/**
 * @swagger
 * /api/patient/blood-requests/{id}:
 *   get:
 *     tags: [Patient - Blood Requests]
 *     summary: One request with every provider row
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Request }
 * /api/patient/blood-requests/{id}/create-order:
 *   post:
 *     tags: [Patient - Blood Requests]
 *     summary: "Razorpay order for ₹30 x providers"
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       201: { description: "orderId, amount (paise), keyId" }
 * /api/patient/blood-requests/{id}/cancel:
 *   patch:
 *     tags: [Patient - Blood Requests]
 *     summary: "Cancel all pending providers (₹25 back each), only before someone accepts"
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Cancelled }
 * /api/patient/blood-requests/{id}/targets/{targetId}/cancel:
 *   patch:
 *     tags: [Patient - Blood Requests]
 *     summary: "Cancel one pending provider (₹25 back)"
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *       - { in: path, name: targetId, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Cancelled }
 * /api/patient/blood-requests/{id}/received:
 *   patch:
 *     tags: [Patient - Blood Requests]
 *     summary: Patient confirms the blood was received
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Confirmed }
 */
router.get("/:id", PatientBloodRequestController.getRequest)
router.get("/:id/targets/:targetId/donor-contact", PatientBloodRequestController.getDonorContact)
router.post("/:id/create-order", PatientBloodRequestController.createOrder)
router.patch("/:id/cancel", PatientBloodRequestController.cancelRequest)
router.patch("/:id/targets/:targetId/cancel", PatientBloodRequestController.cancelTarget)
router.patch("/:id/received", PatientBloodRequestController.markReceived)

module.exports = router
