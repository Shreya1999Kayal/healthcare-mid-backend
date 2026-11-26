const User = require("../../models/user/User")
const authService = require("../../services/user/authService")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { getUserData } = require("../../utils/helpers.utils.js")
const { ROLES, STATUS } = require("../../utils/constants.utils.js")

class AdminAuthController {
  adminLogin = async (req, res) => {
    const { email, password } = req.body

    const lock = await authService.checkLoginLock(email)
    if (lock.locked) {
      return sendError(res, STATUS.TOO_MANY_REQUESTS, lock.message, { retryAfter: lock.retryAfter })
    }

    // only a user with role "admin" can pass
    const admin = await User.findOne({ email, role: ROLES.ADMIN }).select("+password")
    let isPasswordCorrect = false
    if (admin) {
      isPasswordCorrect = await admin.comparePassword(password)
    }

    if (!admin || !isPasswordCorrect) {
      const failed = await authService.recordFailedLogin(email)
      if (failed.locked) {
        return sendError(res, STATUS.TOO_MANY_REQUESTS, failed.message, { retryAfter: failed.retryAfter })
      }
      return sendError(res, STATUS.UNAUTHORIZED, "Invalid email or password.", {
        attemptsLeft: failed.attemptsLeft,
      })
    }

    await authService.clearLoginAttempts(email)
    const tokens = await authService.issueTokens(admin)

    return sendSuccess(res, STATUS.OK, "Admin login successful.", {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: getUserData(admin),
    })
  }
}

module.exports = new AdminAuthController()