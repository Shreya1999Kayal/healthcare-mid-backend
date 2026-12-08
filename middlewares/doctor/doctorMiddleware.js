const Doctor = require("../../models/doctor/Doctor")
const { sendError } = require("../../utils/response.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")

// CHANGED: new file, same as loadHospital
// Finds the logged in user's doctor and puts it in req.doctor
// Order: authMiddleware -> authorizeRoles -> requireApproval -> loadDoctor -> controller
const loadDoctor = async (req, res, next) => {
  const doctor = await Doctor.findOne({ userId: req.user._id })

  if (!doctor) {
    return sendError(res, STATUS.NOT_FOUND, "Please submit your doctor application first.", {
      code: "VERIFICATION_REQUIRED",
    })
  }

  req.doctor = doctor
  next()
}

module.exports = loadDoctor
