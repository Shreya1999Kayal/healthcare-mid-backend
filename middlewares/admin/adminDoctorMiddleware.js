const User = require("../../models/user/User")
const Doctor = require("../../models/doctor/Doctor")
const { sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file. Admin version of loadDoctor (doctorMiddleware.js), same idea as adminHospitalMiddleware:
// the doctor comes from the URL (:userId), not from the logged in user,
// so the SAME chamber / schedule controllers work for admin too (they read req.doctor._id).
// Order: authMiddleware -> authorizeRoles(ADMIN) -> loadDoctorForAdmin -> controller
const loadDoctorForAdmin = async (req, res, next) => {
  const user = await User.findOne({ _id: req.params.userId, role: ROLES.DOCTOR, isDeleted: false })
  if (!user) {
    return sendError(res, STATUS.NOT_FOUND, "Doctor not found.")
  }

  const doctor = await Doctor.findOne({ userId: user._id })
  if (!doctor) {
    return sendError(res, STATUS.NOT_FOUND, "This doctor has not sent the application yet.")
  }

  req.doctorUser = user // login account (name, email, isActive)
  req.doctor = doctor // chamber / schedule controllers use req.doctor._id
  next()
}

module.exports = loadDoctorForAdmin
