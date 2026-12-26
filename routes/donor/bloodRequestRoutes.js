const express = require("express")
const router = express.Router()

const PatientBloodTargetController = require("../../controllers/common/patientBloodTargetController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { rejectBloodRequestSchema } = require("../../validators/blood/bloodRequestValidator")
const { ROLES, BLOOD_TARGET_TYPES } = require("../../utils/constants.utils.js")

// CHANGED: was empty, /api/donor/blood-requests (works once donor verification exists)
const controller = new PatientBloodTargetController(BLOOD_TARGET_TYPES.DONOR)

router.use(authMiddleware, authorizeRoles(ROLES.DONOR), requireApproval)

router.get("/", controller.getRequests)
router.patch("/:id/accept", controller.acceptRequest)
router.patch("/:id/reject", validate(rejectBloodRequestSchema), controller.rejectRequest)
router.patch("/:id/cancel", validate(rejectBloodRequestSchema), controller.cancelAccepted) // CHANGED: cancel after accepting
router.patch("/:id/donated", controller.markDonated)
router.patch("/:id/dispatch", controller.dispatchRequest)
router.patch("/:id/deliver", controller.deliverRequest)

module.exports = router
