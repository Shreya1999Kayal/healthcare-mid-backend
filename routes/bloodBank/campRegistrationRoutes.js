const express = require("express")
const router = express.Router()

const CampRegistrationController = require("../../controllers/bloodBank/campRegistrationController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadBloodBank = require("../../middlewares/bloodBank/bloodBankMiddleware")
const { campOutsiderSchema, campInviteSchema, campDonorStatusSchema, campDonorUnitsSchema } = require("../../validators/bloodBank/campRegistrationValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: camp organiser only, same order as bloodCampRoutes
const campOnly = [authMiddleware, authorizeRoles(ROLES.CAMP), requireApproval, loadBloodBank]

/**
 * @swagger
 * /api/blood-bank/camp-donors:
 *   get:
 *     tags: [Camp - Donors]
 *     summary: Donors of one camp, or of all my camps
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: bloodCampId
 *         schema: { type: string, example: "all" }
 *     responses:
 *       200:
 *         description: donors
 */
router.get("/", ...campOnly, CampRegistrationController.getDonors)

/**
 * @swagger
 * /api/blood-bank/camp-donors/eligible:
 *   get:
 *     tags: [Camp - Donors]
 *     summary: Verified, eligible Seva donors not yet in this camp
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: bloodCampId
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: bloodGroup
 *         schema: { type: string, example: "O+" }
 *     responses:
 *       200:
 *         description: donors
 */
router.get("/eligible", ...campOnly, CampRegistrationController.getEligibleDonors)

/**
 * @swagger
 * /api/blood-bank/camp-donors/outsiders:
 *   post:
 *     tags: [Camp - Donors]
 *     summary: Add a walk-in donor with no Seva account
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [bloodCampId, name, phone, bloodGroup, age, gender]
 *             properties:
 *               bloodCampId: { type: string }
 *               name: { type: string, example: "Rahul Sen" }
 *               phone: { type: string, example: "9876543210" }
 *               bloodGroup: { type: string, example: "O+" }
 *               age: { type: integer, example: 28 }
 *               gender: { type: string, example: "Male" }
 *     responses:
 *       201:
 *         description: Added
 *       409:
 *         description: Seva donor phone or already added
 */
router.post("/outsiders", ...campOnly, validate(campOutsiderSchema), CampRegistrationController.addOutsider)

/**
 * @swagger
 * /api/blood-bank/camp-donors/invite:
 *   post:
 *     tags: [Camp - Donors]
 *     summary: Invite eligible Seva donors to a camp
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [bloodCampId, donorIds]
 *             properties:
 *               bloodCampId: { type: string }
 *               donorIds: { type: array, items: { type: string } }
 *     responses:
 *       200:
 *         description: invited, skipped
 */
router.post("/invite", ...campOnly, validate(campInviteSchema), CampRegistrationController.inviteDonors)

/**
 * @swagger
 * /api/blood-bank/camp-donors/{id}/status:
 *   patch:
 *     tags: [Camp - Donors]
 *     summary: Mark attended / donated / deferred (camp day or later)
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
 *             required: [status]
 *             properties:
 *               status: { type: string, example: "donated" }
 *               unitsDonated: { type: integer, example: 1 }
 *               deferReason: { type: string, example: "Low haemoglobin" }
 *     responses:
 *       200:
 *         description: Updated
 */
router.patch("/:id/status", ...campOnly, validate(campDonorStatusSchema), CampRegistrationController.updateStatus)

// CHANGED: correct units (1 or 2) of a donated donor
/**
 * @swagger
 * /api/blood-bank/camp-donors/{id}/units:
 *   patch:
 *     tags: [Camp - Donors]
 *     summary: Correct the units of a donated donor (before hand over)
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
 *             required: [unitsDonated]
 *             properties:
 *               unitsDonated: { type: integer, example: 2 }
 *     responses:
 *       200:
 *         description: Updated
 */
router.patch("/:id/units", ...campOnly, validate(campDonorUnitsSchema), CampRegistrationController.updateDonorUnits)

/**
 * @swagger
 * /api/blood-bank/camp-donors/{id}:
 *   delete:
 *     tags: [Camp - Donors]
 *     summary: Remove an invited / registered donor
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Removed
 */
router.delete("/:id", ...campOnly, CampRegistrationController.removeDonor)

module.exports = router
