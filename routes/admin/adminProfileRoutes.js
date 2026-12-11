const express = require("express")
const router = express.Router()

const AdminProfileController = require("../../controllers/admin/adminProfileController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { adminProfileSchema } = require("../../validators/admin/adminValidator")
const { changePasswordSchema } = require("../../validators/doctor/doctorValidator") // same password rules as patient
const { adminPhotoUpload } = require("../../middlewares/common/uploadMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/admin/profile

/**
 * @swagger
 * /api/admin/profile:
 *   get:
 *     tags: [Admin - Profile]
 *     summary: Get my profile (name, email, phone, photo)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: data.profile
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", authMiddleware, authorizeRoles(ROLES.ADMIN), AdminProfileController.getProfile)

/**
 * @swagger
 * /api/admin/profile:
 *   put:
 *     tags: [Admin - Profile]
 *     summary: Change my name (email and phone can't be changed)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name: { type: string, example: Seva Admin }
 *     responses:
 *       200:
 *         description: Profile updated
 *       400:
 *         description: Validation error
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.put("/", authMiddleware, authorizeRoles(ROLES.ADMIN), validate(adminProfileSchema), AdminProfileController.updateProfile)

/**
 * @swagger
 * /api/admin/profile/photo:
 *   put:
 *     tags: [Admin - Profile]
 *     summary: Upload or change my profile photo (JPG, PNG, WEBP, max 4 MB)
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
 *               photo: { type: string, format: binary }
 *     responses:
 *       200:
 *         description: Photo updated
 *       400:
 *         description: No photo / wrong file type
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.put("/photo", authMiddleware, authorizeRoles(ROLES.ADMIN), adminPhotoUpload, AdminProfileController.updateProfilePhoto)

/**
 * @swagger
 * /api/admin/profile/photo:
 *   delete:
 *     tags: [Admin - Profile]
 *     summary: Remove my profile photo
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Photo deleted
 *       400:
 *         description: No profile photo to delete
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.delete("/photo", authMiddleware, authorizeRoles(ROLES.ADMIN), AdminProfileController.deleteProfilePhoto)

/**
 * @swagger
 * /api/admin/profile/password:
 *   put:
 *     tags: [Admin - Profile]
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
 *               currentPassword: { type: string, example: "Admin@123" }
 *               newPassword: { type: string, example: "Admin@456" }
 *               confirmPassword: { type: string, example: "Admin@456" }
 *     responses:
 *       200:
 *         description: Password changed, login again
 *       400:
 *         description: Current password is incorrect / validation error
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.put("/password", authMiddleware, authorizeRoles(ROLES.ADMIN), validate(changePasswordSchema), AdminProfileController.changePassword)

module.exports = router
