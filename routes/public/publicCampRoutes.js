const express = require("express")
const router = express.Router()

const PublicCampController = require("../../controllers/public/publicCampController")

router.get("/", PublicCampController.getCamps)
router.get("/:id", PublicCampController.getCampDetails)

module.exports = router
