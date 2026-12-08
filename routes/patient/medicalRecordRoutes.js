const express = require("express")
const router = express.Router()

const PatientMedicalRecordController = require("../../controllers/patient/medicalRecordController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { medicalRecordUpload } = require("../../middlewares/common/uploadMiddleware")
const {
  createMedicalRecordSchema,
  updateMedicalRecordSchema,
} = require("../../validators/medical/medicalRecordValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/patient/medical-records
// multer runs BEFORE validate -> form-data text fields are in req.body only after multer
router.use(authMiddleware, authorizeRoles(ROLES.PATIENT))

/**
 * @swagger
 * components:
 *   schemas:
 *     MedicalRecordForm:
 *       type: object
 *       properties:
 *         file:
 *           type: string
 *           format: binary
 *           description: PDF, JPG, PNG or WEBP (max 5 MB)
 *         title:
 *           type: string
 *           example: Blood test - CBC
 *         recordType:
 *           type: string
 *           enum: [lab-report, scan, discharge-summary, prescription, vaccination, other]
 *         recordDate:
 *           type: string
 *           example: "2026-11-20"
 *         doctorName:
 *           type: string
 *           example: Dr. A. Roy
 *         hospitalName:
 *           type: string
 *           example: City Diagnostics
 *         notes:
 *           type: string
 *           example: Fasting sample
 */

/**
 * @swagger
 * /api/patient/medical-records:
 *   post:
 *     tags: [Patient - Medical Records]
 *     summary: Upload a medical record (file, title, recordType, recordDate required)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             $ref: "#/components/schemas/MedicalRecordForm"
 *     responses:
 *       201:
 *         description: Record uploaded
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.post("/", medicalRecordUpload, validate(createMedicalRecordSchema), PatientMedicalRecordController.uploadRecord)

/**
 * @swagger
 * /api/patient/medical-records:
 *   get:
 *     tags: [Patient - Medical Records]
 *     summary: My medical records (newest first, optional type filter)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [lab-report, scan, discharge-summary, prescription, vaccination, other]
 *     responses:
 *       200:
 *         description: Records fetched
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
router.get("/", PatientMedicalRecordController.getMyRecords)

/**
 * @swagger
 * /api/patient/medical-records/{id}:
 *   get:
 *     tags: [Patient - Medical Records]
 *     summary: One medical record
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
 *         description: Record fetched
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.get("/:id", PatientMedicalRecordController.getMyRecord)

/**
 * @swagger
 * /api/patient/medical-records/{id}:
 *   patch:
 *     tags: [Patient - Medical Records]
 *     summary: Edit details and/or replace the file (send only what changed)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             $ref: "#/components/schemas/MedicalRecordForm"
 *     responses:
 *       200:
 *         description: Record updated
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch(
  "/:id",
  medicalRecordUpload,
  validate(updateMedicalRecordSchema),
  PatientMedicalRecordController.updateRecord,
)

/**
 * @swagger
 * /api/patient/medical-records/{id}:
 *   delete:
 *     tags: [Patient - Medical Records]
 *     summary: Delete a record (file removed from Cloudinary too)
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
 *         description: Record deleted
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.delete("/:id", PatientMedicalRecordController.deleteRecord)

module.exports = router
