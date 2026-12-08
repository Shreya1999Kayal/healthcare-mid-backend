const express = require("express")
const router = express.Router()

const EmergencyRequestController = require("../../controllers/hospital/emergencyRequestController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadHospital = require("../../middlewares/hospital/hospitalMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { requestStatusSchema } = require("../../validators/hospital/emergencyRequestValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/hospital/emergency-requests in routes/index.js
// Every route: logged in -> hospital -> approved by admin -> req.hospital loaded
router.use(authMiddleware, authorizeRoles(ROLES.HOSPITAL), requireApproval, loadHospital)

/**
 * @swagger
 * /api/hospital/emergency-requests:
 *   get:
 *     tags: [Hospital - Emergency requests]
 *     summary: Requests from patients (ambulance / I'm coming / bed), with driver link and live ambulance
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active]
 *         description: active = only pending + accepted
 *     responses:
 *       200:
 *         description: Requests fetched
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", EmergencyRequestController.getRequests)

/**
 * @swagger
 * /api/hospital/emergency-requests/{id}/status:
 *   patch:
 *     tags: [Hospital - Emergency requests]
 *     summary: Accept (send ambulance + get driver link / hold bed), reject or complete
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status: { type: string, enum: [accepted, rejected, completed] }
 *               ambulanceId: { type: string, description: Needed to accept an ambulance request }
 *               wardId: { type: string, description: Needed to accept a bed request }
 *               hospitalNote: { type: string, example: Ambulance leaves in 5 min }
 *     responses:
 *       200:
 *         description: Status changed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/:id/status", validate(requestStatusSchema), EmergencyRequestController.changeStatus)

module.exports = router
