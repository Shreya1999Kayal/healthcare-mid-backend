const BloodBank = require("../../models/bloodBank/BloodBank")
const { sendError } = require("../../utils/response.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")

// CHANGED: like loadHospital - puts the blood bank in req.bloodBank
// Order: authMiddleware -> authorizeRoles -> requireApproval -> loadBloodBank -> controller
const loadBloodBank = async (req, res, next) => {
  const bank = await BloodBank.findOne({ userId: req.user._id })

  if (!bank) {
    return sendError(res, STATUS.NOT_FOUND, "Please submit your blood bank verification first.", {
      code: "VERIFICATION_REQUIRED",
    })
  }

  req.bloodBank = bank
  next()
}

module.exports = loadBloodBank
