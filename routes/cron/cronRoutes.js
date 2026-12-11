const express = require("express")
const router = express.Router()

const CronController = require("../../controllers/cron/cronController")

// CHANGED: new file, /api/cron/... (no login, protected by CRON_SECRET)
router.get("/expire-blood-requests", CronController.expireBloodRequests)

module.exports = router
