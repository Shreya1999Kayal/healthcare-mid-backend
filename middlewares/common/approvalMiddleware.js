const { sendError } = require("../../utils/response.utils.js")
const { STATUS, APPROVAL_STATUS } = require("../../utils/constants.utils.js")

// Use only on routes that need an approved account
// Order: authMiddleware -> authorizeRoles(...) -> requireApproval -> controller
const requireApproval = (req, res, next) => {
  if (req.user.approvalStatus !== APPROVAL_STATUS.APPROVED) {
    return sendError(res, STATUS.FORBIDDEN, "Your account is awaiting approval.", {
      code: "ACCOUNT_NOT_APPROVED",
      approvalStatus: req.user.approvalStatus,
    })
  }
  next()
}

module.exports = requireApproval
