const express = require("express")
const router = express.Router()

const BloodCampController = require("../../controllers/bloodBank/bloodCampController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadBloodBank = require("../../middlewares/bloodBank/bloodBankMiddleware")
const { bloodCampSchema, cancelCampSchema } = require("../../validators/bloodBank/bloodBankValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: camp organiser only. Order: auth -> role -> approved -> load record -> controller
const campOnly = [authMiddleware, authorizeRoles(ROLES.CAMP), requireApproval, loadBloodBank]

/**
 * @swagger
 * /api/blood-bank/camps:
 *   get:
 *     tags: [Camp - Donation camps]
 *     summary: My camps with view (upcoming / today / past) and tab counts
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: camps, counts, today
 *   post:
 *     tags: [Camp - Donation camps]
 *     summary: Create a camp
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, date, startTime, endTime, venue, city, targetUnits]
 *             properties:
 *               title: { type: string, example: "Winter Blood Donation Camp" }
 *               date: { type: string, example: "2026-12-20" }
 *               startTime: { type: string, example: "09:00" }
 *               endTime: { type: string, example: "15:00" }
 *               venue: { type: string, example: "Town Hall" }
 *               city: { type: string, example: "Siliguri" }
 *               address: { type: string }
 *               note: { type: string }
 *               targetUnits: { type: integer, example: 50 }
 *               partnerBankId: { type: string, description: "empty = partner from Profile" }
 *     responses:
 *       201:
 *         description: Created
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
router.get("/", ...campOnly, BloodCampController.getCamps)
router.post("/", ...campOnly, validate(bloodCampSchema), BloodCampController.createCamp)

/**
 * @swagger
 * /api/blood-bank/camps/{campId}:
 *   put:
 *     tags: [Camp - Donation camps]
 *     summary: Edit an upcoming / today camp (same body as create)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: campId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Updated
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.put("/:campId", ...campOnly, validate(bloodCampSchema), BloodCampController.updateCamp)

/**
 * @swagger
 * /api/blood-bank/camps/{campId}/cancel:
 *   patch:
 *     tags: [Camp - Donation camps]
 *     summary: Cancel an upcoming / today camp
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: campId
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
 *               reason: { type: string, example: "Venue not available" }
 *     responses:
 *       200:
 *         description: Cancelled
 */
router.patch("/:campId/cancel", ...campOnly, validate(cancelCampSchema), BloodCampController.cancelCamp)

module.exports = router
