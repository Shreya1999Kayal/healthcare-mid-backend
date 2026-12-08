const express = require("express")
const router = express.Router()

const PatientController = require("../../controllers/patient/patientController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { patientProfileSchema, patientSettingsSchema } = require("../../validators/patient/patientValidator") // CHANGED: added patientSettingsSchema
const { changePasswordSchema } = require("../../validators/doctor/doctorValidator") // CHANGED: same password rules as doctor
const { patientPhotoUpload } = require("../../middlewares/common/uploadMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// Patients need no admin approval, so there is no requireApproval in these routes

/**
 * @swagger
 * components:
 *   schemas:
 *     PatientProfileRequest:
 *       type: object
 *       required: [age, gender, bloodGroup, address, emergencyName, emergencyPhone]
 *       properties:
 *         age:
 *           type: number
 *           example: 28
 *         gender:
 *           type: string
 *           enum: [Male, Female, Other]
 *         bloodGroup:
 *           type: string
 *           enum: [A+, A-, B+, B-, AB+, AB-, O+, O-]
 *         address:
 *           type: string
 *           example: 12 Park Street, Kolkata
 *         emergencyName:
 *           type: string
 *           example: Rina Sen
 *         emergencyPhone:
 *           type: string
 *           example: "9876543210"
 */

/**
 * @swagger
 * /api/patient/profile:
 *   get:
 *     tags: [Patient - Profile]
 *     summary: Get my profile (isAdded is false when not added yet)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Profile fetched
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/profile", authMiddleware, authorizeRoles(ROLES.PATIENT), PatientController.getProfile)

/**
 * @swagger
 * /api/patient/profile:
 *   post:
 *     tags: [Patient - Profile]
 *     summary: Add my profile (first time)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/PatientProfileRequest"
 *     responses:
 *       201:
 *         description: Profile added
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
router.post(
  "/profile",
  authMiddleware,
  authorizeRoles(ROLES.PATIENT),
  validate(patientProfileSchema),
  PatientController.createProfile,
)

/**
 * @swagger
 * /api/patient/profile:
 *   put:
 *     tags: [Patient - Profile]
 *     summary: Edit my profile (send the whole form)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/PatientProfileRequest"
 *     responses:
 *       200:
 *         description: Profile updated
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
router.put(
  "/profile",
  authMiddleware,
  authorizeRoles(ROLES.PATIENT),
  validate(patientProfileSchema),
  PatientController.updateProfile,
)

/**
 * @swagger
 * /api/patient/profile:
 *   delete:
 *     tags: [Patient - Profile]
 *     summary: Delete my profile (photo is removed too)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Profile deleted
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
router.delete("/profile", authMiddleware, authorizeRoles(ROLES.PATIENT), PatientController.deleteProfile)

/**
 * @swagger
 * /api/patient/profile/photo:
 *   put:
 *     tags: [Patient - Profile]
 *     summary: Upload or change my profile photo (JPG, PNG, WEBP - max 5 MB)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [photo]
 *             properties:
 *               photo:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Photo updated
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
router.put(
  "/profile/photo",
  authMiddleware,
  authorizeRoles(ROLES.PATIENT),
  patientPhotoUpload,
  PatientController.updateProfilePhoto,
)

/**
 * @swagger
 * /api/patient/profile/photo:
 *   delete:
 *     tags: [Patient - Profile]
 *     summary: Delete my profile photo
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Photo deleted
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
router.delete("/profile/photo", authMiddleware, authorizeRoles(ROLES.PATIENT), PatientController.deleteProfilePhoto)

// CHANGED: Settings routes (patients need no approval)

/**
 * @swagger
 * /api/patient/settings/password:
 *   put:
 *     tags: [Patient - Settings]
 *     summary: Change my password (logs out everywhere)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword, confirmPassword]
 *             properties:
 *               currentPassword:
 *                 type: string
 *                 example: Old@1234
 *               newPassword:
 *                 type: string
 *                 example: New@1234
 *               confirmPassword:
 *                 type: string
 *                 example: New@1234
 *     responses:
 *       200:
 *         description: Password changed, login again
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
 */
router.put(
  "/settings/password",
  authMiddleware,
  authorizeRoles(ROLES.PATIENT),
  validate(changePasswordSchema),
  PatientController.changePassword,
)

/**
 * @swagger
 * /api/patient/settings:
 *   get:
 *     tags: [Patient - Settings]
 *     summary: Get my preferences (profile must be added first)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Settings fetched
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
router.get("/settings", authMiddleware, authorizeRoles(ROLES.PATIENT), PatientController.getSettings)

/**
 * @swagger
 * /api/patient/settings:
 *   put:
 *     tags: [Patient - Settings]
 *     summary: Update my preferences (send only what changed)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               language:
 *                 type: string
 *                 enum: [English, Hindi, Bengali]
 *               shareRecordsWithDoctor:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       200:
 *         description: Settings updated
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
router.put(
  "/settings",
  authMiddleware,
  authorizeRoles(ROLES.PATIENT),
  validate(patientSettingsSchema),
  PatientController.updateSettings,
)

module.exports = router
