const express = require("express")
const router = express.Router()

const PatientPrescriptionController = require("../../controllers/patient/prescriptionController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/patient/prescriptions (read only)
router.use(authMiddleware, authorizeRoles(ROLES.PATIENT))

/**
 * @swagger
 * /api/patient/prescriptions:
 *   get:
 *     tags: [Patient - Prescriptions]
 *     summary: My prescriptions (newest first)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Prescriptions fetched
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
router.get("/", PatientPrescriptionController.getMyPrescriptions)

// CHANGED: must stay above "/:id", otherwise "follow-ups" is read as an id
/**
 * @swagger
 * /api/patient/prescriptions/follow-ups:
 *   get:
 *     tags: [Patient - Prescriptions]
 *     summary: My follow-ups (prescriptions with a follow-up date, nearest first)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Follow-ups fetched
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
router.get("/follow-ups", PatientPrescriptionController.getMyFollowUps)

/**
 * @swagger
 * /api/patient/prescriptions/{id}:
 *   get:
 *     tags: [Patient - Prescriptions]
 *     summary: One prescription (for view and print)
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
 *         description: Prescription fetched
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.get("/:id", PatientPrescriptionController.getMyPrescription)

module.exports = router
