const express = require("express")
const router = express.Router()

const CampProfileController = require("../../controllers/bloodBank/campProfileController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadBloodBank = require("../../middlewares/bloodBank/bloodBankMiddleware") // camp uses the same BloodBank record
const { campProfileSchema } = require("../../validators/bloodBank/bloodBankValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: camp organiser only. Order: auth -> role -> approved -> load record -> controller
const campOnly = [authMiddleware, authorizeRoles(ROLES.CAMP), requireApproval, loadBloodBank]

/**
 * @swagger
 * /api/blood-bank/camp-profile/partner-banks:
 *   get:
 *     tags: [Camp - Profile]
 *     summary: Verified Seva blood banks a camp can choose as partner
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of verified blood banks
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/partner-banks", ...campOnly, CampProfileController.getPartnerBanks) // CHANGED: keep above "/"

/**
 * @swagger
 * /api/blood-bank/camp-profile:
 *   get:
 *     tags: [Camp - Profile]
 *     summary: Get my camp profile (organiser details + partner blood bank)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Profile
 *   put:
 *     tags: [Camp - Profile]
 *     summary: Update my camp profile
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
 *               medicalOfficer: { type: string }
 *               officerRegNo: { type: string }
 *               phone: { type: string }
 *               email: { type: string }
 *               city: { type: string }
 *               address: { type: string }
 *               about: { type: string }
 *               partnerBankId: { type: string }
 *     responses:
 *       200:
 *         description: Updated
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
router.get("/", ...campOnly, CampProfileController.getProfile)
router.put("/", ...campOnly, validate(campProfileSchema), CampProfileController.updateProfile)

module.exports = router
