const Hospital = require("../../models/hospital/Hospital")
const { sendError } = require("../../utils/response.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")

// Finds the logged in user's hospital and puts it in req.hospital
// Order: authMiddleware -> authorizeRoles -> requireApproval -> loadHospital -> controller
// Not used by verification; used by every section after it
const loadHospital = async (req, res, next) => {
  const hospital = await Hospital.findOne({ userId: req.user._id })

  if (!hospital) {
    return sendError(res, STATUS.NOT_FOUND, "Please submit your hospital verification first.", {
      code: "VERIFICATION_REQUIRED",
    })
  }

  req.hospital = hospital
  next()
}

module.exports = loadHospital