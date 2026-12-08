const express = require("express")
const router = express.Router()

const VerificationController = require("../../controllers/admin/verificationController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { rejectSchema } = require("../../validators/admin/adminValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// Every route in this file: admin only
router.use(authMiddleware, authorizeRoles(ROLES.ADMIN))

/**
 * @swagger
 * /api/admin/verifications:
 *   get:
 *     tags: [Admin - Verification]
 *     summary: All verification applications (hospitals for now)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Applications
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", VerificationController.getApplications)

/**
 * @swagger
 * /api/admin/verifications/{userId}/approve:
 *   patch:
 *     tags: [Admin - Verification]
 *     summary: Approve a pending application
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: applicantId (the user id) from the list
 *     responses:
 *       200:
 *         description: Approved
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
router.patch("/:userId/approve", VerificationController.approveApplication)

/**
 * @swagger
 * /api/admin/verifications/{userId}/reject:
 *   patch:
 *     tags: [Admin - Verification]
 *     summary: Reject a pending application with a reason
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/RejectRequest"
 *     responses:
 *       200:
 *         description: Rejected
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
router.patch("/:userId/reject", validate(rejectSchema), VerificationController.rejectApplication)

module.exports = router
