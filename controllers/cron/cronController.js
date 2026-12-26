const { expireOverdue, deleteUnpaid, notifyExpiringDonorRequests } = require("../../services/blood/patientBloodRequestService")
const { expireOldPending, retryFailedRefunds } = require("../../services/appointment/appointmentExpiryService") // CHANGED
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")

// CHANGED: new file, Vercel calls this once a day (backup for the 24-hour expiry)
class CronController {
  expireBloodRequests = async (req, res) => {
    // Vercel sends "Authorization: Bearer <CRON_SECRET>" by itself
    const secret = process.env.CRON_SECRET
    if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
      return sendError(res, STATUS.UNAUTHORIZED, "Not allowed.")
    }

    await expireOldPending() // CHANGED: every patient
    await retryFailedRefunds() // CHANGED
    await expireOverdue({}) // everyone
    await notifyExpiringDonorRequests()
    await deleteUnpaid()

    return sendSuccess(res, STATUS.OK, "Blood requests checked.")
  }
}

module.exports = new CronController()

