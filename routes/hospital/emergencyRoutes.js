const express = require("express")
const router = express.Router()

const EmergencyController = require("../../controllers/hospital/emergencyController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadHospital = require("../../middlewares/hospital/hospitalMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const {
  emergencyCaseSchema,
  emergencyEditSchema,
  emergencyAssignSchema,
  emergencyStatusSchema,
  erStatusSchema,
} = require("../../validators/hospital/emergencyValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: every route: logged in -> hospital -> approved by admin -> req.hospital loaded
router.use(authMiddleware, authorizeRoles(ROLES.HOSPITAL), requireApproval, loadHospital)

/**
 * @swagger
 * /api/hospital/emergency:
 *   get:
 *     tags: [Hospital - Emergency]
 *     summary: My emergency cases (newest first, empty for a new hospital)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Cases
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", EmergencyController.getCases)

/**
 * @swagger
 * /api/hospital/emergency:
 *   post:
 *     tags: [Hospital - Emergency]
 *     summary: Register a case (our ambulance goes on duty)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/EmergencyCaseRequest"
 *     responses:
 *       201:
 *         description: Registered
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
 */
router.post("/", validate(emergencyCaseSchema), EmergencyController.createCase)

/**
 * @swagger
 * /api/hospital/emergency/branches/{id}/er-status:
 *   patch:
 *     tags: [Hospital - Emergency]
 *     summary: Accepting / diverting for one branch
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
 *             $ref: "#/components/schemas/ErStatusRequest"
 *     responses:
 *       200:
 *         description: Changed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/branches/:id/er-status", validate(erStatusSchema), EmergencyController.changeErStatus) // CHANGED: keep above "/:id" routes

/**
 * @swagger
 * /api/hospital/emergency/{id}:
 *   get:
 *     tags: [Hospital - Emergency]
 *     summary: One case with its timeline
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
 *         description: Case
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.get("/:id", EmergencyController.getCase)

/**
 * @swagger
 * /api/hospital/emergency/{id}:
 *   put:
 *     tags: [Hospital - Emergency]
 *     summary: Edit case details (active cases only)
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
 *             $ref: "#/components/schemas/EmergencyEditRequest"
 *     responses:
 *       200:
 *         description: Updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.put("/:id", validate(emergencyEditSchema), EmergencyController.updateCase)

/**
 * @swagger
 * /api/hospital/emergency/{id}/assign:
 *   patch:
 *     tags: [Hospital - Emergency]
 *     summary: Set department and doctor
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
 *             $ref: "#/components/schemas/EmergencyAssignRequest"
 *     responses:
 *       200:
 *         description: Assigned
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/:id/assign", validate(emergencyAssignSchema), EmergencyController.assignCase)

/**
 * @swagger
 * /api/hospital/emergency/{id}/status:
 *   patch:
 *     tags: [Hospital - Emergency]
 *     summary: Arrived / In treatment / Admit (takes a bed) / Discharge / Transfer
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
 *             $ref: "#/components/schemas/EmergencyStatusRequest"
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
router.patch("/:id/status", validate(emergencyStatusSchema), EmergencyController.changeStatus)

module.exports = router
