const express = require("express")
const router = express.Router()

const PatientEmergencyRequestController = require("../../controllers/patient/patientEmergencyRequestController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const {
  createEmergencyRequestSchema,
  requestLocationSchema,
} = require("../../validators/hospital/emergencyRequestValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/patient/emergency-requests in routes/index.js
router.use(authMiddleware, authorizeRoles(ROLES.PATIENT))

/**
 * @swagger
 * /api/patient/emergency-requests:
 *   get:
 *     tags: [Patient - Emergency requests]
 *     summary: My emergency requests (newest first, with live ambulance distance / ETA)
 *     security:
 *       - bearerAuth: []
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
router.get("/", PatientEmergencyRequestController.getMyRequests)

/**
 * @swagger
 * /api/patient/emergency-requests:
 *   post:
 *     tags: [Patient - Emergency requests]
 *     summary: Request ambulance / I'm coming / Book bed
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [hospitalId, branchId, type]
 *             properties:
 *               hospitalId: { type: string }
 *               branchId: { type: string }
 *               type: { type: string, enum: [ambulance, arrival, bed] }
 *               bedCategory: { type: string, example: general, description: Only for bed }
 *               etaMinutes: { type: integer, example: 15 }
 *               note: { type: string, example: Chest pain }
 *               lat: { type: number, example: 22.5726 }
 *               lng: { type: number, example: 88.3639 }
 *     responses:
 *       201:
 *         description: Request sent
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 *       409:
 *         description: Same type already open at this hospital
 */
router.post("/", validate(createEmergencyRequestSchema), PatientEmergencyRequestController.createRequest)

/**
 * @swagger
 * /api/patient/emergency-requests/{id}/cancel:
 *   patch:
 *     tags: [Patient - Emergency requests]
 *     summary: Cancel my request (gives back a held ambulance / bed, closes the driver link)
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
 *         description: Cancelled
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/:id/cancel", PatientEmergencyRequestController.cancelRequest)

/**
 * @swagger
 * /api/patient/emergency-requests/{id}/location:
 *   patch:
 *     tags: [Patient - Emergency requests]
 *     summary: Live location update (while the request is open)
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
 *             required: [lat, lng]
 *             properties:
 *               lat: { type: number, example: 22.5726 }
 *               lng: { type: number, example: 88.3639 }
 *     responses:
 *       200:
 *         description: Location updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/:id/location", validate(requestLocationSchema), PatientEmergencyRequestController.updateLocation)

module.exports = router
