const express = require("express")
const router = express.Router()

const HospitalController = require("../../controllers/hospital/hospitalController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware") // CHANGED: profile is for approved hospitals only
const loadHospital = require("../../middlewares/hospital/hospitalMiddleware") // CHANGED: puts the hospital in req.hospital
const { verificationSchema, profileSchema, hospitalSettingsSchema } = require("../../validators/hospital/hospitalValidator") // CHANGED: added hospitalSettingsSchema
const { changePasswordSchema } = require("../../validators/doctor/doctorValidator") // CHANGED: same password rules as doctor and patient
const { ROLES } = require("../../utils/constants.utils.js")
const { hospitalDocumentsUpload, hospitalPhotosUpload } = require("../../middlewares/common/uploadMiddleware") // CHANGED: added hospitalPhotosUpload

// No requireApproval here: the hospital must send this form BEFORE it is approved

/**
 * @swagger
 * /api/hospital/verification:
 *   get:
 *     tags: [Hospital - Verification]
 *     summary: Get my verification status and details
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Verification (status is "not-submitted" when the form was never sent)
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
  authorizeRoles(ROLES.HOSPITAL),
  HospitalController.getVerification,
)

/**
 * @swagger
 * /api/hospital/verification:
 *   post:
 *     tags: [Hospital - Verification]
 *     summary: Send the verification form for admin approval (first time)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             allOf:
 *               - $ref: "#/components/schemas/HospitalVerificationRequest"
 *               - type: object
 *                 properties:
 *                   registrationCertificate:
 *                     type: string
 *                     format: binary
 *                   nabhCertificate:
 *                     type: string
 *                     format: binary
 *                   fireSafetyCertificate:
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
  authorizeRoles(ROLES.HOSPITAL),
  hospitalDocumentsUpload,
  validate(verificationSchema),
  HospitalController.submitVerification,
)

/**
 * @swagger
 * /api/hospital/verification:
 *   put:
 *     tags: [Hospital - Verification]
 *     summary: Edit and send the form again (only after admin rejected it)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             allOf:
 *               - $ref: "#/components/schemas/HospitalVerificationRequest"
 *               - type: object
 *                 properties:
 *                   registrationCertificate:
 *                     type: string
 *                     format: binary
 *                   nabhCertificate:
 *                     type: string
 *                     format: binary
 *                   fireSafetyCertificate:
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
 */
router.put(
  "/verification",
  authMiddleware,
  authorizeRoles(ROLES.HOSPITAL),
  hospitalDocumentsUpload,
  validate(verificationSchema),
  HospitalController.updateVerification,
)

// CHANGED: Profile routes need requireApproval + loadHospital (same order as staff routes)

/**
 * @swagger
 * /api/hospital/profile:
 *   get:
 *     tags: [Hospital - Profile]
 *     summary: Get my hospital profile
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
  authorizeRoles(ROLES.HOSPITAL),
  requireApproval,
  loadHospital,
  HospitalController.getProfile,
)

/**
 * @swagger
 * /api/hospital/profile:
 *   put:
 *     tags: [Hospital - Profile]
 *     summary: Update my hospital profile (name and registration no. cannot change)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/HospitalProfileRequest"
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
  authorizeRoles(ROLES.HOSPITAL),
  requireApproval,
  loadHospital,
  validate(profileSchema),
  HospitalController.updateProfile,
)

/**
 * @swagger
 * /api/hospital/profile/photos:
 *   post:
 *     tags: [Hospital - Profile]
 *     summary: Add photos (JPG, PNG, WEBP - max 5 MB each, max 5 photos in total)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [photos]
 *             properties:
 *               photos:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       200:
 *         description: Photos added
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
router.post(
  "/profile/photos",
  authMiddleware,
  authorizeRoles(ROLES.HOSPITAL),
  requireApproval,
  loadHospital,
  hospitalPhotosUpload,
  HospitalController.addProfilePhotos,
)

/**
 * @swagger
 * /api/hospital/profile/photos/{photoId}:
 *   delete:
 *     tags: [Hospital - Profile]
 *     summary: Delete one photo
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: photoId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Photo deleted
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
router.delete(
  "/profile/photos/:photoId",
  authMiddleware,
  authorizeRoles(ROLES.HOSPITAL),
  requireApproval,
  loadHospital,
  HospitalController.deleteProfilePhoto,
)

// CHANGED: Settings routes

/**
 * @swagger
 * /api/hospital/settings/password:
 *   put:
 *     tags: [Hospital - Settings]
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
// CHANGED: no requireApproval / loadHospital - a hospital can change its password before approval too
router.put(
  "/settings/password",
  authMiddleware,
  authorizeRoles(ROLES.HOSPITAL),
  validate(changePasswordSchema),
  HospitalController.changePassword,
)

/**
 * @swagger
 * /api/hospital/settings:
 *   get:
 *     tags: [Hospital - Settings]
 *     summary: Get my hospital preferences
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
  authorizeRoles(ROLES.HOSPITAL),
  requireApproval,
  loadHospital,
  HospitalController.getSettings,
)

/**
 * @swagger
 * /api/hospital/settings:
 *   put:
 *     tags: [Hospital - Settings]
 *     summary: Update my hospital preferences (send only what changed)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               slotMinutes:
 *                 type: number
 *                 enum: [10, 15, 20, 30]
 *               maxAppointmentsPerDay:
 *                 type: number
 *                 example: 200
 *               onlineBooking:
 *                 type: boolean
 *                 example: true
 *               autoConfirm:
 *                 type: boolean
 *                 example: false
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
  authorizeRoles(ROLES.HOSPITAL),
  requireApproval,
  loadHospital,
  validate(hospitalSettingsSchema),
  HospitalController.updateSettings,
)

module.exports = router