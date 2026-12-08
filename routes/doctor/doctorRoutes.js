const express = require("express")
const router = express.Router()

const DoctorController = require("../../controllers/doctor/doctorController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware") // CHANGED
const { verificationSchema, profileSchema, changePasswordSchema, settingsSchema } = require("../../validators/doctor/doctorValidator") // CHANGED: added changePasswordSchema, settingsSchema
const { ROLES } = require("../../utils/constants.utils.js")
const { doctorDocumentsUpload, doctorPhotoUpload } = require("../../middlewares/common/uploadMiddleware") // CHANGED: added doctorPhotoUpload

// No requireApproval here: the doctor must send this form BEFORE it is approved

/**
 * @swagger
 * /api/doctor/verification:
 *   get:
 *     tags: [Doctor - Application]
 *     summary: Get my application status and details
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Application (status is "not-submitted" when the form was never sent)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get(
  "/verification",
  authMiddleware,
  authorizeRoles(ROLES.DOCTOR),
  DoctorController.getVerification,
)

/**
 * @swagger
 * /api/doctor/verification:
 *   post:
 *     tags: [Doctor - Application]
 *     summary: Send the application for admin approval (first time)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             allOf:
 *               - $ref: "#/components/schemas/DoctorVerificationRequest"
 *               - type: object
 *                 required: [registrationCertificate, identityProof]
 *                 properties:
 *                   registrationCertificate:
 *                     type: string
 *                     format: binary
 *                   identityProof:
 *                     type: string
 *                     format: binary
 *                   experienceCertificate:
 *                     type: string
 *                     format: binary
 *     responses:
 *       201:
 *         description: Submitted, status is pending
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
  "/verification",
  authMiddleware,
  authorizeRoles(ROLES.DOCTOR),
  doctorDocumentsUpload,
  validate(verificationSchema),
  DoctorController.submitVerification,
)

/**
 * @swagger
 * /api/doctor/verification:
 *   put:
 *     tags: [Doctor - Application]
 *     summary: Edit and send the application again (only after admin rejected it)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             allOf:
 *               - $ref: "#/components/schemas/DoctorVerificationRequest"
 *               - type: object
 *                 properties:
 *                   registrationCertificate:
 *                     type: string
 *                     format: binary
 *                   identityProof:
 *                     type: string
 *                     format: binary
 *                   experienceCertificate:
 *                     type: string
 *                     format: binary
 *     responses:
 *       200:
 *         description: Sent again, status is pending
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
router.put(
  "/verification",
  authMiddleware,
  authorizeRoles(ROLES.DOCTOR),
  doctorDocumentsUpload,
  validate(verificationSchema),
  DoctorController.updateVerification,
)

// CHANGED: Profile routes need requireApproval (only approved doctors)

/**
 * @swagger
 * /api/doctor/profile:
 *   get:
 *     tags: [Doctor - Profile]
 *     summary: Get my profile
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
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.get(
  "/profile",
  authMiddleware,
  authorizeRoles(ROLES.DOCTOR),
  requireApproval,
  DoctorController.getProfile,
)

/**
 * @swagger
 * /api/doctor/profile:
 *   put:
 *     tags: [Doctor - Profile]
 *     summary: Update my profile (send only the fields that changed)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/DoctorProfileRequest"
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
  authorizeRoles(ROLES.DOCTOR),
  requireApproval,
  validate(profileSchema),
  DoctorController.updateProfile,
)

/**
 * @swagger
 * /api/doctor/profile/photo:
 *   put:
 *     tags: [Doctor - Profile]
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
  authorizeRoles(ROLES.DOCTOR),
  requireApproval,
  doctorPhotoUpload,
  DoctorController.updateProfilePhoto,
)

/**
 * @swagger
 * /api/doctor/profile/photo:
 *   delete:
 *     tags: [Doctor - Profile]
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
router.delete(
  "/profile/photo",
  authMiddleware,
  authorizeRoles(ROLES.DOCTOR),
  requireApproval,
  DoctorController.deleteProfilePhoto,
)

// CHANGED: Settings routes
// Change password has no requireApproval: a pending or rejected doctor can still change the password
// Preferences need requireApproval, same as Profile

/**
 * @swagger
 * /api/doctor/settings/password:
 *   put:
 *     tags: [Doctor - Settings]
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
  authorizeRoles(ROLES.DOCTOR),
  validate(changePasswordSchema),
  DoctorController.changePassword,
)

/**
 * @swagger
 * /api/doctor/settings:
 *   get:
 *     tags: [Doctor - Settings]
 *     summary: Get my settings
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
router.get(
  "/settings",
  authMiddleware,
  authorizeRoles(ROLES.DOCTOR),
  requireApproval,
  DoctorController.getSettings,
)

/**
 * @swagger
 * /api/doctor/settings:
 *   put:
 *     tags: [Doctor - Settings]
 *     summary: Update my settings (send only the fields that changed)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               emailNotifications:
 *                 type: boolean
 *               smsNotifications:
 *                 type: boolean
 *               appointmentReminders:
 *                 type: boolean
 *               acceptNewPatients:
 *                 type: boolean
 *               slotDuration:
 *                 type: number
 *                 enum: [15, 30, 45, 60]
 *               showPhone:
 *                 type: boolean
 *               showEmail:
 *                 type: boolean
 *               language:
 *                 type: string
 *                 enum: [English, Hindi, Bengali]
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
  authorizeRoles(ROLES.DOCTOR),
  requireApproval,
  validate(settingsSchema),
  DoctorController.updateSettings,
)

module.exports = router
