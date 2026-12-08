const express = require("express")
const router = express.Router()

const HospitalBloodStockController = require("../../controllers/hospital/hospitalBloodStockController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadHospital = require("../../middlewares/hospital/hospitalMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { bloodStockUpdateSchema } = require("../../validators/hospital/hospitalBloodStockValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: every route: logged in -> hospital -> approved by admin -> req.hospital loaded
router.use(authMiddleware, authorizeRoles(ROLES.HOSPITAL), requireApproval, loadHospital)

/**
 * @swagger
 * /api/hospital/blood-stock:
 *   get:
 *     tags: [Hospital - Blood Stock]
 *     summary: My blood stock (8 blood groups with In stock / Low / Out status)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Blood stock
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.get("/", HospitalBloodStockController.getBloodStock)

/**
 * @swagger
 * /api/hospital/blood-stock:
 *   patch:
 *     tags: [Hospital - Blood Stock]
 *     summary: Increase or decrease one blood group by 1 unit
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [bloodGroup, action]
 *             properties:
 *               bloodGroup:
 *                 type: string
 *                 enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
 *                 example: "A+"
 *               action:
 *                 type: string
 *                 enum: [increase, decrease]
 *                 example: increase
 *     responses:
 *       200:
 *         description: Updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/", validate(bloodStockUpdateSchema), HospitalBloodStockController.updateBloodStock)

module.exports = router
