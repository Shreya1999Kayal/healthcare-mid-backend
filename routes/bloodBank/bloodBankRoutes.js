const express = require("express")
const router = express.Router()

const BloodBankController = require("../../controllers/bloodBank/bloodBankController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware") // CHANGED: profile is for approved accounts only
const loadBloodBank = require("../../middlewares/bloodBank/bloodBankMiddleware") // CHANGED: puts the blood bank in req.bloodBank
const { bloodBankVerificationSchema, bloodBankProfileSchema } = require("../../validators/bloodBank/bloodBankValidator") // CHANGED
const { changePasswordSchema } = require("../../validators/doctor/doctorValidator") // CHANGED: same password rules as doctor, patient and hospital
const { bloodBankDocumentsUpload, bloodBankPhotoUpload } = require("../../middlewares/common/uploadMiddleware") // CHANGED
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: blood bank and camp organiser use the same verification form
const BLOOD_ROLES = [ROLES.BLOOD_BANK, ROLES.CAMP]

/**
 * @swagger
 * /api/blood-bank/hospitals:
 *   get:
 *     tags: [Blood Bank - Verification]
 *     summary: Approved hospitals for the "Linked hospital" dropdown
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of hospitals (id, name, city)
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
// CHANGED: no requireApproval - the Verification form is filled before approval
router.get("/hospitals", authMiddleware, authorizeRoles(...BLOOD_ROLES), BloodBankController.getHospitalOptions)

/**
 * @swagger
 * /api/blood-bank/verification:
 *   get:
 *     tags: [Blood Bank - Verification]
 *     summary: Get my verification status and details
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Verification (status is "not-submitted" when the form was never sent)
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/verification", authMiddleware, authorizeRoles(...BLOOD_ROLES), BloodBankController.getVerification)

/**
 * @swagger
 * /api/blood-bank/verification:
 *   post:
 *     tags: [Blood Bank - Verification]
 *     summary: Send the verification form for admin approval (first time)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               bankName: { type: string }
 *               licenceNo: { type: string }
 *               bankType: { type: string }
 *               linkedHospital: { type: string }
 *               establishedYear: { type: integer }
 *               medicalOfficer: { type: string }
 *               officerRegNo: { type: string }
 *               email: { type: string }
 *               phone: { type: string }
 *               city: { type: string }
 *               pincode: { type: string }
 *               address: { type: string }
 *               licence: { type: string, format: binary }
 *               registrationCertificate: { type: string, format: binary }
 *               addressProof: { type: string, format: binary }
 *               nbtcCertificate: { type: string, format: binary }
 *     responses:
 *       201:
 *         description: Submitted, status is pending
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       409:
 *         $ref: "#/components/responses/Conflict"
 */
router.post(
  "/verification",
  authMiddleware,
  authorizeRoles(...BLOOD_ROLES),
  bloodBankDocumentsUpload,
  validate(bloodBankVerificationSchema),
  BloodBankController.submitVerification,
)

/**
 * @swagger
 * /api/blood-bank/verification:
 *   put:
 *     tags: [Blood Bank - Verification]
 *     summary: Edit and send the form again (only after admin rejected it)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: Sent again, status is pending
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.put(
  "/verification",
  authMiddleware,
  authorizeRoles(...BLOOD_ROLES),
  bloodBankDocumentsUpload,
  validate(bloodBankVerificationSchema),
  BloodBankController.updateVerification,
)

/**
 * @swagger
 * /api/blood-bank/profile:
 *   get:
 *     tags: [Blood Bank - Profile]
 *     summary: Get my blood bank profile
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Profile
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/profile", authMiddleware, authorizeRoles(ROLES.BLOOD_BANK), requireApproval, loadBloodBank, BloodBankController.getProfile) // CHANGED: blood bank only (camp has /camp-profile)

/**
 * @swagger
 * /api/blood-bank/profile:
 *   put:
 *     tags: [Blood Bank - Profile]
 *     summary: Update my blood bank profile
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               bankName: { type: string }
 *               bankType: { type: string }
 *               linkedHospital: { type: string }
 *               phone: { type: string }
 *               email: { type: string }
 *               timings: { type: string }
 *               city: { type: string }
 *               address: { type: string }
 *               about: { type: string }
 *     responses:
 *       200:
 *         description: Updated
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
router.put(
  "/profile",
  authMiddleware,
  authorizeRoles(ROLES.BLOOD_BANK), // CHANGED: blood bank only (camp has /camp-profile)
  requireApproval,
  loadBloodBank,
  validate(bloodBankProfileSchema),
  BloodBankController.updateProfile,
)

/**
 * @swagger
 * /api/blood-bank/profile/photo:
 *   put:
 *     tags: [Blood Bank - Profile]
 *     summary: Upload or replace the profile photo (key "photo", JPG/PNG/WEBP, max 4 MB)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               photo: { type: string, format: binary }
 *     responses:
 *       200:
 *         description: Photo saved
 *   delete:
 *     tags: [Blood Bank - Profile]
 *     summary: Delete the profile photo
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Photo deleted
 */
router.put(
  "/profile/photo",
  authMiddleware,
  authorizeRoles(...BLOOD_ROLES),
  requireApproval,
  loadBloodBank,
  bloodBankPhotoUpload,
  BloodBankController.updateProfilePhoto,
)

router.delete(
  "/profile/photo",
  authMiddleware,
  authorizeRoles(...BLOOD_ROLES),
  requireApproval,
  loadBloodBank,
  BloodBankController.deleteProfilePhoto,
)

// CHANGED: Settings routes

/**
 * @swagger
 * /api/blood-bank/settings/password:
 *   put:
 *     tags: [Blood Bank - Settings]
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
// CHANGED: no requireApproval / loadBloodBank - same as hospital, password is on the User model
router.put(
  "/settings/password",
  authMiddleware,
  authorizeRoles(...BLOOD_ROLES), // blood bank + camp organiser
  validate(changePasswordSchema),
  BloodBankController.changePassword,
)

module.exports = router
