const express = require("express")
const router = express.Router()

const BloodRequestController = require("../../controllers/bloodBank/bloodRequestController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { rejectBloodRequestSchema } = require("../../validators/blood/bloodRequestValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: blood bank and camp, only after admin approval (same as inventory)
// CHANGED: blood bank only (camp has no Blood requests section)
router.use(authMiddleware, authorizeRoles(ROLES.BLOOD_BANK), requireApproval)

/**
 * @swagger
 * /api/blood-bank/requests:
 *   get:
 *     tags: [Blood Bank - Requests]
 *     summary: Requests sent to me by hospitals (newest first)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of blood requests
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", BloodRequestController.getMyRequests)

/**
 * @swagger
 * /api/blood-bank/requests/{id}/accept:
 *   patch:
 *     tags: [Blood Bank - Requests]
 *     summary: Accept a request (reserves the units)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Accepted
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/:id/accept", BloodRequestController.acceptRequest)

/**
 * @swagger
 * /api/blood-bank/requests/{id}/reject:
 *   patch:
 *     tags: [Blood Bank - Requests]
 *     summary: Reject a request with a reason
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [reason]
 *             properties:
 *               reason: { type: string, example: "O- out of stock" }
 *     responses:
 *       200:
 *         description: Rejected
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/:id/reject", validate(rejectBloodRequestSchema), BloodRequestController.rejectRequest)

/**
 * @swagger
 * /api/blood-bank/requests/{id}/cancel:
 *   patch:
 *     tags: [Blood Bank - Requests]
 *     summary: Cancel an accepted request with a reason (reserved units become free)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [reason]
 *             properties:
 *               reason: { type: string, example: "Units got damaged" }
 *     responses:
 *       200:
 *         description: Cancelled
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
// CHANGED: new route - bank can't deliver after accepting (same reason check as reject)
router.patch("/:id/cancel", validate(rejectBloodRequestSchema), BloodRequestController.cancelAccepted)

/**
 * @swagger
 * /api/blood-bank/requests/{id}/deliver:
 *   patch:
 *     tags: [Blood Bank - Requests]
 *     summary: Mark delivered (units leave the bank and go to the hospital stock)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Delivered
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/:id/deliver", BloodRequestController.deliverRequest)

module.exports = router
