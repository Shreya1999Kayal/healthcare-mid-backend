const express = require("express")
const router = express.Router()

const HospitalBloodRequestController = require("../../controllers/hospital/hospitalBloodRequestController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadHospital = require("../../middlewares/hospital/hospitalMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { createBloodRequestSchema } = require("../../validators/blood/bloodRequestValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: logged in -> hospital -> approved -> req.hospital loaded (same as blood stock)
router.use(authMiddleware, authorizeRoles(ROLES.HOSPITAL), requireApproval, loadHospital)

/**
 * @swagger
 * /api/hospital/blood-requests/banks:
 *   get:
 *     tags: [Hospital - Blood Requests]
 *     summary: Approved, active blood banks and camps for the dropdown
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of blood banks (id, name, city)
 */
router.get("/banks", HospitalBloodRequestController.getBloodBanks)

/**
 * @swagger
 * /api/hospital/blood-requests:
 *   get:
 *     tags: [Hospital - Blood Requests]
 *     summary: My requests to blood banks
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of my blood requests
 *   post:
 *     tags: [Hospital - Blood Requests]
 *     summary: Send a blood request to a blood bank
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [bloodBankId, patient, group, component, units, requiredBy]
 *             properties:
 *               bloodBankId: { type: string }
 *               patient: { type: string, example: "Arjun Paul" }
 *               group: { type: string, example: "O-" }
 *               component: { type: string, enum: [whole-blood, prbc, platelets, plasma] }
 *               units: { type: integer, example: 2 }
 *               urgency: { type: string, enum: [normal, urgent, emergency] }
 *               requiredBy: { type: string, example: "2026-12-12" }
 *               note: { type: string, example: "Surgery at 2 PM" }
 *     responses:
 *       201:
 *         description: Request sent
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
router.get("/", HospitalBloodRequestController.getMyRequests)
router.post("/", validate(createBloodRequestSchema), HospitalBloodRequestController.createRequest)

/**
 * @swagger
 * /api/hospital/blood-requests/{id}/cancel:
 *   patch:
 *     tags: [Hospital - Blood Requests]
 *     summary: Cancel a request (only requested or accepted)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Cancelled
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/:id/cancel", HospitalBloodRequestController.cancelRequest)

module.exports = router
