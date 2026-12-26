const express = require("express")
const router = express.Router()

const DonorBloodCampController = require("../../controllers/donor/bloodCampController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadDonor = require("../../middlewares/donor/donorMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { campRespondSchema } = require("../../validators/bloodBank/campRegistrationValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: /api/donor/camps - verified donors only
router.use(authMiddleware, authorizeRoles(ROLES.DONOR), requireApproval, loadDonor)

/**
 * @swagger
 * /api/donor/camps:
 *   get:
 *     tags: [Donor - Camps]
 *     summary: Upcoming camps with my status and eligibility
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: camps
 */
router.get("/", DonorBloodCampController.getUpcomingCamps)

/**
 * @swagger
 * /api/donor/camps/my:
 *   get:
 *     tags: [Donor - Camps]
 *     summary: My signups, invites and camp donations
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: registrations
 */
router.get("/my", DonorBloodCampController.getMyRegistrations)

/**
 * @swagger
 * /api/donor/camps/{bloodCampId}/register:
 *   post:
 *     tags: [Donor - Camps]
 *     summary: Register for an upcoming camp
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: bloodCampId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       201:
 *         description: Registered
 */
router.post("/:bloodCampId/register", DonorBloodCampController.register)

/**
 * @swagger
 * /api/donor/camps/registrations/{id}/respond:
 *   patch:
 *     tags: [Donor - Camps]
 *     summary: Accept or decline a camp invite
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
 *             required: [accept]
 *             properties:
 *               accept: { type: boolean, example: true }
 *     responses:
 *       200:
 *         description: Answered
 */
router.patch("/registrations/:id/respond", validate(campRespondSchema), DonorBloodCampController.respond)

// CHANGED: leave a joined camp
router.delete("/registrations/:id", DonorBloodCampController.leave)

module.exports = router
