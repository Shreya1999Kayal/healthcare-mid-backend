const express = require("express")
const router = express.Router()

const PublicBloodController = require("../../controllers/public/publicBloodController")

// CHANGED: new file - no login needed
router.get("/blood-banks", PublicBloodController.getBloodBanks)
router.get("/donors", PublicBloodController.getDonors)
router.get("/blood-summary", PublicBloodController.getSummary)

module.exports = router
