const express = require("express")
const router = express.Router()

const DoctorPrescriptionController = require("../../controllers/doctor/prescriptionController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadDoctor = require("../../middlewares/doctor/doctorMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const {
  createPrescriptionSchema,
  updatePrescriptionSchema,
} = require("../../validators/medical/prescriptionValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/doctor/prescriptions (same guard as appointmentRoutes)
router.use(authMiddleware, authorizeRoles(ROLES.DOCTOR), requireApproval, loadDoctor)

/**
 * @swagger
 * /api/doctor/prescriptions:
 *   post:
 *     tags: [Doctor - Prescriptions]
 *     summary: Write prescription for a completed appointment
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [appointmentId, diagnosis, medicines]
 *             properties:
 *               appointmentId:
 *                 type: string
 *               diagnosis:
 *                 type: string
 *                 example: "Viral fever"
 *               medicines:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     name:
 *                       type: string
 *                       example: "Paracetamol"
 *                     dose:
 *                       type: string
 *                       example: "500 mg"
 *                     timing:
 *                       type: string
 *                       example: "After food, twice a day"
 *                     days:
 *                       type: number
 *                       example: 5
 *               advice:
 *                 type: string
 *               followUpDate:
 *                 type: string
 *                 example: "2026-12-20"
 *     responses:
 *       201:
 *         description: Prescription saved
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 *       409:
 *         description: Already written for this appointment
 *   get:
 *     tags: [Doctor - Prescriptions]
 *     summary: My written prescriptions (filters optional)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: patientId
 *         schema:
 *           type: string
 *       - in: query
 *         name: chamberId
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Prescriptions fetched
 */
router.post("/", validate(createPrescriptionSchema), DoctorPrescriptionController.createPrescription)
router.get("/", DoctorPrescriptionController.getDoctorPrescriptions)

/**
 * @swagger
 * /api/doctor/prescriptions/pending:
 *   get:
 *     tags: [Doctor - Prescriptions]
 *     summary: Completed visits that have no prescription yet
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Pending visits fetched
 */
router.get("/pending", DoctorPrescriptionController.getPendingVisits) 

/**
 * @swagger
 * /api/doctor/prescriptions/{id}:
 *   get:
 *     tags: [Doctor - Prescriptions]
 *     summary: One prescription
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
 *       404:
 *         $ref: "#/components/responses/NotFound"
 *   put:
 *     tags: [Doctor - Prescriptions]
 *     summary: Edit my prescription (send full diagnosis, medicines, advice, followUpDate)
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
 *         description: Prescription updated
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.get("/:id", DoctorPrescriptionController.getDoctorPrescription)
router.put("/:id", validate(updatePrescriptionSchema), DoctorPrescriptionController.updatePrescription)

module.exports = router
