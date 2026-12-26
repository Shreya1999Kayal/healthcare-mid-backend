const express = require("express")
const router = express.Router()
const { getMyDashboard } = require("../../controllers/donor/donorDashboardController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadDonor = require("../../middlewares/donor/donorMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

router.get("/", authMiddleware, authorizeRoles(ROLES.DONOR), requireApproval, loadDonor, getMyDashboard)
module.exports = router
