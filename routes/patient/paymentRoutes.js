const express = require("express")
const router = express.Router()

const PatientPaymentController = require("../../controllers/patient/paymentController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const {
  createOrderSchema,
  verifyPaymentSchema,
  paymentFailedSchema,
} = require("../../validators/payment/paymentValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/patient/payments
router.use(authMiddleware, authorizeRoles(ROLES.PATIENT))

/**
 * @swagger
 * /api/patient/payments/create-order:
 *   post:
 *     tags: [Patient - Payments]
 *     summary: Hold the slot and create a Razorpay order
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [doctorId, chamberId, date, time]
 *             properties:
 *               doctorId:
 *                 type: string
 *               chamberId:
 *                 type: string
 *               date:
 *                 type: string
 *                 example: "2026-12-10"
 *               time:
 *                 type: string
 *                 example: "9:30 AM"
 *               reason:
 *                 type: string
 *                 example: "Fever for 3 days"
 *     responses:
 *       201:
 *         description: Order created (or free booking done when free is true)
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 *       409:
 *         description: Slot already booked
 */
router.post("/create-order", validate(createOrderSchema), PatientPaymentController.createOrder)

/**
 * @swagger
 * /api/patient/payments/verify:
 *   post:
 *     tags: [Patient - Payments]
 *     summary: Verify Razorpay signature and finish the booking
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
 *               razorpay_order_id:
 *                 type: string
 *               razorpay_payment_id:
 *                 type: string
 *               razorpay_signature:
 *                 type: string
 *     responses:
 *       200:
 *         description: Payment successful
 *       400:
 *         description: Signature wrong, slot released
 *       404:
 *         $ref: "#/components/responses/NotFound"
 *       409:
 *         description: Slot taken while paying, refund started
 */
router.post("/verify", validate(verifyPaymentSchema), PatientPaymentController.verifyPayment)

/**
 * @swagger
 * /api/patient/payments/failed:
 *   post:
 *     tags: [Patient - Payments]
 *     summary: Patient closed Checkout or payment failed, free the slot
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
 *               razorpay_order_id:
 *                 type: string
 *     responses:
 *       200:
 *         description: Slot is free again
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.post("/failed", validate(paymentFailedSchema), PatientPaymentController.paymentFailed)

// CHANGED: payment history for the Payments sidebar section
/**
 * @swagger
 * /api/patient/payments:
 *   get:
 *     tags: [Patient - Payments]
 *     summary: My payments (newest first)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Payments fetched
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
router.get("/", PatientPaymentController.getMyPayments)

// CHANGED: receipt of one paid / refunded payment
/**
 * @swagger
 * /api/patient/payments/{id}/receipt:
 *   get:
 *     tags: [Patient - Payments]
 *     summary: Receipt of one payment (paid or refunded only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Receipt fetched
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.get("/:id/receipt", PatientPaymentController.getMyReceipt)

module.exports = router
