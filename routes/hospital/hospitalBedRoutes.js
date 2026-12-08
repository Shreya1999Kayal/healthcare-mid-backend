const express = require("express")
const router = express.Router()

const HospitalBedController = require("../../controllers/hospital/hospitalBedController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadHospital = require("../../middlewares/hospital/hospitalMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { wardSchema, wardOccupiedSchema } = require("../../validators/hospital/hospitalBedValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: every route: logged in -> hospital -> approved by admin -> req.hospital loaded
router.use(authMiddleware, authorizeRoles(ROLES.HOSPITAL), requireApproval, loadHospital)

/**
 * @swagger
 * /api/hospital/beds:
 *   get:
 *     tags: [Hospital - Beds and ICU]
 *     summary: My wards (empty list for a new hospital)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Wards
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
router.get("/", HospitalBedController.getWards)

/**
 * @swagger
 * /api/hospital/beds:
 *   post:
 *     tags: [Hospital - Beds and ICU]
 *     summary: Add a ward
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/WardRequest"
 *     responses:
 *       201:
 *         description: Added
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
 *       409:
 *         $ref: "#/components/responses/Conflict"
 */
router.post("/", validate(wardSchema), HospitalBedController.createWard)

/**
 * @swagger
 * /api/hospital/beds/{id}:
 *   put:
 *     tags: [Hospital - Beds and ICU]
 *     summary: Edit a ward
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
 *             $ref: "#/components/schemas/WardRequest"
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
 *       409:
 *         $ref: "#/components/responses/Conflict"
 */
router.put("/:id", validate(wardSchema), HospitalBedController.updateWard)

/**
 * @swagger
 * /api/hospital/beds/{id}/occupied:
 *   patch:
 *     tags: [Hospital - Beds and ICU]
 *     summary: Admit (+1) or discharge (-1) one patient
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
 *             $ref: "#/components/schemas/WardOccupiedRequest"
 *     responses:
 *       200:
 *         description: Bed count changed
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
router.patch("/:id/occupied", validate(wardOccupiedSchema), HospitalBedController.changeOccupied)

/**
 * @swagger
 * /api/hospital/beds/{id}:
 *   delete:
 *     tags: [Hospital - Beds and ICU]
 *     summary: Delete a ward (only when no patients are inside)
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
 *         description: Deleted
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
router.delete("/:id", HospitalBedController.deleteWard)

module.exports = router
