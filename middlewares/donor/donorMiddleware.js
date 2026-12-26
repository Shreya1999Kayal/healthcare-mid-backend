const Donor = require("../../models/donor/Donor")
const { sendError } = require("../../utils/response.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")

// CHANGED: like loadBloodBank - puts the donor in req.donor
// Order: authMiddleware -> authorizeRoles -> requireApproval -> loadDonor -> controller
const loadDonor = async (req, res, next) => {
  const donor = await Donor.findOne({ userId: req.user._id })

  if (!donor) {
    return sendError(res, STATUS.NOT_FOUND, "Please submit your donor verification first.", {
      code: "VERIFICATION_REQUIRED",
    })
  }

  req.donor = donor
  next()
}

module.exports = loadDonor
