const User = require("../../models/user/User")
const Hospital = require("../../models/hospital/Hospital")
const { sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file. Admin version of loadHospital (hospitalMiddleware.js):
// the hospital comes from the URL (:userId), not from the logged in user,
// so the SAME branch / department / bed controllers work for admin too.
// Order: authMiddleware -> authorizeRoles(ADMIN) -> loadHospitalForAdmin -> controller
const loadHospitalForAdmin = async (req, res, next) => {
  const user = await User.findOne({ _id: req.params.userId, role: ROLES.HOSPITAL, isDeleted: false })
  if (!user) {
    return sendError(res, STATUS.NOT_FOUND, "Hospital not found.")
  }

  const hospital = await Hospital.findOne({ userId: user._id })
  if (!hospital) {
    return sendError(res, STATUS.NOT_FOUND, "This hospital has not sent its verification details yet.")
  }

  req.hospitalUser = user // login account (email, isActive)
  req.hospital = hospital // controllers use req.hospital._id
  next()
}

module.exports = loadHospitalForAdmin
