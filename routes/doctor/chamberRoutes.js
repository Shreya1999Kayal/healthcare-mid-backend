const express = require("express")
const router = express.Router()

const ChamberController = require("../../controllers/doctor/chamberController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadDoctor = require("../../middlewares/doctor/doctorMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { chamberSchema, chamberAvailabilitySchema } = require("../../validators/doctor/doctorValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file
// Every route: logged in -> doctor -> approved by admin -> req.doctor loaded
router.use(authMiddleware, authorizeRoles(ROLES.DOCTOR), requireApproval, loadDoctor)

/**
 * @swagger
 * /api/doctor/chambers/hospitals:
 *   get:
 *     tags: [Doctor - Chambers]
 *     summary: Hospitals that added this doctor (admin approved) for the "Add chamber" dropdown   // CHANGED
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Hospital list
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/hospitals", ChamberController.getHospitalOptions) // keep above "/:id"

/**
 * @swagger
 * /api/doctor/chambers:
 *   get:
 *     tags: [Doctor - Chambers]
 *     summary: My chambers (empty list for a new doctor)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Chamber list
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
router.get("/", ChamberController.getChambers)

/**
 * @swagger
 * /api/doctor/chambers/{id}:
 *   get:
 *     tags: [Doctor - Chambers]
 *     summary: One chamber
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
 *         description: Chamber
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
router.get("/:id", ChamberController.getSingleChamber)

/**
 * @swagger
 * /api/doctor/chambers:
 *   post:
 *     tags: [Doctor - Chambers]
 *     summary: Add a chamber (hospital needs hospitalId, clinic needs clinicName, address, city, pincode, phone)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/ChamberRequest"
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
 *       404:
 *         $ref: "#/components/responses/NotFound"
 *       409:
 *         $ref: "#/components/responses/Conflict"
 */
router.post("/", validate(chamberSchema), ChamberController.createChamber)

/**
 * @swagger
 * /api/doctor/chambers/{id}:
 *   put:
 *     tags: [Doctor - Chambers]
 *     summary: Edit a chamber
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
 *             $ref: "#/components/schemas/ChamberRequest"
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
router.put("/:id", validate(chamberSchema), ChamberController.updateChamber)

/**
 * @swagger
 * /api/doctor/chambers/{id}/availability:
 *   patch:
 *     tags: [Doctor - Chambers]
 *     summary: Taking bookings on / off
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
 *             required: [available]
 *             properties:
 *               available:
 *                 type: boolean
 *                 example: false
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
router.patch("/:id/availability", validate(chamberAvailabilitySchema), ChamberController.toggleAvailability)

/**
 * @swagger
 * /api/doctor/chambers/{id}:
 *   delete:
 *     tags: [Doctor - Chambers]
 *     summary: Delete a chamber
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
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.delete("/:id", ChamberController.deleteChamber)

module.exports = router
