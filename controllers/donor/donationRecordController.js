const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")
const { getDonorDonationRecords } = require("../../services/blood/donorDonationRecordService")

const getMyDonationRecords = async (req, res) => {
  try {
    const result = await getDonorDonationRecords(req.user._id, req.donor)
    return sendSuccess(res, STATUS.OK, "Donation records fetched successfully.", result)
  } catch (error) {
    console.log("Error in getMyDonationRecords - ", error)
    return sendError(res, STATUS.SERVER_ERROR, "Could not load donation records.")
  }
}

module.exports = { getMyDonationRecords }
