const express = require("express")
const router = express.Router()

const PatientBloodTargetController = require("../../controllers/common/patientBloodTargetController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { rejectBloodRequestSchema } = require("../../validators/blood/bloodRequestValidator")
const { ROLES, BLOOD_TARGET_TYPES } = require("../../utils/constants.utils.js")

// CHANGED: new file, /api/blood-bank/patient-requests (blood bank + camp, after approval)
const controller = new PatientBloodTargetController(BLOOD_TARGET_TYPES.BLOOD_BANK)

// CHANGED: blood bank only (camp has no Blood requests section)
router.use(authMiddleware, authorizeRoles(ROLES.BLOOD_BANK), requireApproval)

/**
 * @swagger
 * /api/blood-bank/patient-requests:
 *   get:
 *     tags: [Blood Bank - Patient Requests]
 *     summary: Paid patient requests sent to me (same API for /api/hospital/patient-blood-requests and /api/donor/blood-requests)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: status, schema: { type: string, enum: [pending, accepted, dispatched, delivered, rejected, cancelled, autoCancelled, expired] } }
 *     responses:
 *       200: { description: List }
 * /api/blood-bank/patient-requests/{id}/accept:
 *   patch:
 *     tags: [Blood Bank - Patient Requests]
 *     summary: Accept (other providers are auto-cancelled)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Accepted }
 *       409: { description: Already accepted by another provider }
 * /api/blood-bank/patient-requests/{id}/reject:
 *   patch:
 *     tags: [Blood Bank - Patient Requests]
 *     summary: "Reject with a reason (patient gets ₹20 back)"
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
 *             required: [reason]
 *             properties:
 *               reason: { type: string, example: "O- out of stock" }
 *     responses:
 *       200: { description: Rejected }
 * /api/blood-bank/patient-requests/{id}/dispatch:
 *   patch:
 *     tags: [Blood Bank - Patient Requests]
 *     summary: Mark dispatched
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Dispatched }
 * /api/blood-bank/patient-requests/{id}/deliver:
 *   patch:
 *     tags: [Blood Bank - Patient Requests]
 *     summary: Mark delivered
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Delivered }
 */
router.get("/", controller.getRequests)
router.patch("/:id/accept", controller.acceptRequest)
router.patch("/:id/reject", validate(rejectBloodRequestSchema), controller.rejectRequest)
// CHANGED: new route - bank can't deliver after accepting, patient is refunded
router.patch("/:id/cancel", validate(rejectBloodRequestSchema), controller.cancelAccepted)
router.patch("/:id/dispatch", controller.dispatchRequest)
router.patch("/:id/deliver", controller.deliverRequest)

module.exports = router
