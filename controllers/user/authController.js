const jwt = require("jsonwebtoken")
const User = require("../../models/user/User")
const authService = require("../../services/user/authService")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { getApprovalStatus, getUserData } = require("../../utils/helpers.utils.js")
const { ROLES, OTP_TYPES, OTP_EXPIRY_SECONDS, STATUS } = require("../../utils/constants.utils.js")

class AuthController {
  // ================= REGISTER =================
  registerUser = async (req, res) => {
    const { role, name, email, phone, city, password } = req.body

    // 1. Email check
    const emailUser = await User.findOne({ email })
    if (emailUser && emailUser.isEmailVerified) {
      return sendError(res, STATUS.CONFLICT, "An account with this email already exists. Please login.")
    }

    // 2. Phone check (separately, so we never touch another person's account)
    const phoneUser = await User.findOne({ phone })
    if (phoneUser && (!emailUser || phoneUser._id.toString() !== emailUser._id.toString())) {
      return sendError(res, STATUS.CONFLICT, "This phone number is already registered.")
    }

    // 3. Unverified user registering again -> update. Otherwise create.
    let user
    if (emailUser) {
      emailUser.role = role
      emailUser.name = name
      emailUser.phone = phone
      emailUser.city = city
      emailUser.password = password // pre("save") hashes it
      emailUser.approvalStatus = getApprovalStatus(role)
      user = await emailUser.save()
    } else {
      user = await User.create({
        role,
        name,
        email,
        phone,
        city,
        password,
        approvalStatus: getApprovalStatus(role),
      })
    }

    // 4. Send OTP. If email fails, the account still exists -> user can press "Resend OTP"
    let message = "Registration successful. OTP has been sent to your email."
    try {
      const result = await authService.createAndSendOtp(user, OTP_TYPES.VERIFY_EMAIL)
      if (!result.allowed) message = `Registration successful. ${result.message}`
    } catch (error) {
      console.error("OTP email failed:", error.message)
      message = "Registration successful, but we couldn't send the OTP. Please use Resend OTP."
    }

    // frontend switches to the VerifyEmail form
    return sendSuccess(res, STATUS.CREATED, message, {
      email: user.email,
      otpExpiresIn: OTP_EXPIRY_SECONDS,
    })
  }

  // ================= VERIFY EMAIL =================
  verifyEmail = async (req, res) => {
    const { email, otp } = req.body

    const user = await User.findOne({ email })
    if (!user || user.isDeleted) {
      return sendError(res, STATUS.BAD_REQUEST, "No account found for this email. Please register.")
    }
    if (user.isEmailVerified) {
      return sendError(res, STATUS.BAD_REQUEST, "Email is already verified. Please login.")
    }

    const result = await authService.verifyOtp(email, otp, OTP_TYPES.VERIFY_EMAIL)
    if (!result.success) {
      return sendError(res, STATUS.BAD_REQUEST, result.message, { attemptsLeft: result.attemptsLeft })
    }

    user.isEmailVerified = true
    await user.save()

    // No tokens here. Frontend switches to the Login form.
    return sendSuccess(res, STATUS.OK, "Email verified successfully. Please login.")
  }

  // ================= RESEND OTP =================
  resendOtp = async (req, res) => {
    const { email } = req.body

    const user = await User.findOne({ email })
    if (!user || user.isDeleted) {
      // same reply, so nobody can check which emails are registered
      return sendSuccess(res, STATUS.OK, "If an account exists for this email, a new OTP has been sent.")
    }
    if (user.isEmailVerified) {
      return sendError(res, STATUS.BAD_REQUEST, "Email is already verified. Please login.")
    }

    const result = await authService.createAndSendOtp(user, OTP_TYPES.VERIFY_EMAIL)
    if (!result.allowed) {
      return sendError(res, STATUS.TOO_MANY_REQUESTS, result.message, { retryAfter: result.retryAfter })
    }

    return sendSuccess(res, STATUS.OK, "A new OTP has been sent to your email.", {
      otpExpiresIn: OTP_EXPIRY_SECONDS,
    })
  }

  // ================= LOGIN =================
  loginUser = async (req, res) => {
    const { email, password } = req.body

    // 1. Locked because of too many wrong passwords?
    const lock = await authService.checkLoginLock(email)
    if (lock.locked) {
      return sendError(res, STATUS.TOO_MANY_REQUESTS, lock.message, { retryAfter: lock.retryAfter })
    }

    // 2. Check email + password FIRST (same message for both -> no email guessing)
    const user = await User.findOne({ email }).select("+password")
    let isPasswordCorrect = false
    if (user) {
      isPasswordCorrect = await user.comparePassword(password)
    }

    if (!user || user.isDeleted || !isPasswordCorrect) {
      const failed = await authService.recordFailedLogin(email)
      if (failed.locked) {
        return sendError(res, STATUS.TOO_MANY_REQUESTS, failed.message, { retryAfter: failed.retryAfter })
      }
      return sendError(res, STATUS.UNAUTHORIZED, "Invalid email or password.", {
        attemptsLeft: failed.attemptsLeft,
      })
    }

    // 3. Account checks (only after the password is correct)
    if (user.role === ROLES.ADMIN) {
      return sendError(res, STATUS.FORBIDDEN, "Admin must login from the admin login page.")
    }
    if (user.isBlocked || !user.isActive) {
      // CHANGED: clear message for an account the admin turned off
      return sendError(res, STATUS.FORBIDDEN, "Your account is inactive. Please contact the admin.", {
        code: "ACCOUNT_DISABLED",
      })
    }
    if (!user.isEmailVerified) {
      try {
        await authService.createAndSendOtp(user, OTP_TYPES.VERIFY_EMAIL)
      } catch (error) {
        console.error("OTP email failed:", error.message)
      }
      return sendError(res, STATUS.FORBIDDEN, "Please verify your email first. We have sent you an OTP.", {
        code: "EMAIL_NOT_VERIFIED",
        email: user.email,
      })
    }

    // 4. Success
    await authService.clearLoginAttempts(email)
    const tokens = await authService.issueTokens(user)

    // shape your loginFns reads: data.accessToken, data.refreshToken, data.user
    return sendSuccess(res, STATUS.OK, "Login successful.", {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: getUserData(user),
    })
  }

  // ================= REFRESH TOKEN =================
  refreshToken = async (req, res) => {
    const { refreshToken } = req.body

    // 1. Is the token real and not expired?
    let decoded
    try {
      decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET)
    } catch (error) {
      return sendError(res, STATUS.UNAUTHORIZED, "Session expired. Please login again.")
    }

    // 2. Is it the token we saved last time? (old/stolen ones fail here)
    const isValid = await authService.isRefreshTokenValid(decoded.userId, refreshToken)
    if (!isValid) {
      return sendError(res, STATUS.UNAUTHORIZED, "Session expired. Please login again.")
    }

    // 3. Is the user still allowed?
    const user = await User.findById(decoded.userId)
    if (
      !user ||
      user.isDeleted ||
      user.isBlocked ||
      !user.isActive ||
      user.tokenVersion !== decoded.tokenVersion
    ) {
      await authService.deleteRefreshToken(decoded.userId)
      return sendError(res, STATUS.UNAUTHORIZED, "Session expired. Please login again.")
    }

    // 4. New pair (rotation) -> old refresh token stops working
    const tokens = await authService.issueTokens(user)
    return sendSuccess(res, STATUS.OK, "Token refreshed.", tokens)
  }

  // ================= FORGOT PASSWORD =================
  forgotPassword = async (req, res) => {
    const { email } = req.body

    const user = await User.findOne({ email })

    // CHANGED: unregistered email -> error, no OTP (frontend stays on Forgot Password)
    if (!user || user.isDeleted) {
      return sendError(res, STATUS.NOT_FOUND, "This email is not registered. Please sign up first.", {
        code: "EMAIL_NOT_REGISTERED",
      })
    }

    // CHANGED: inactive / blocked account
    if (user.isBlocked || !user.isActive) {
      return sendError(res, STATUS.FORBIDDEN, "Your account is inactive. Please contact the admin.", {
        code: "ACCOUNT_DISABLED",
      })
    }

    const result = await authService.createAndSendOtp(user, OTP_TYPES.RESET_PASSWORD)
    if (!result.allowed) {
      return sendError(res, STATUS.TOO_MANY_REQUESTS, result.message, { retryAfter: result.retryAfter })
    }

    return sendSuccess(res, STATUS.OK, "OTP sent to your email.", { email, otpExpiresIn: OTP_EXPIRY_SECONDS })
  }

  // ================= RESET PASSWORD =================
  resetPassword = async (req, res) => {
    const { email, otp, newPassword } = req.body

    const user = await User.findOne({ email })
    if (!user || user.isDeleted) {
      return sendError(res, STATUS.BAD_REQUEST, "Invalid or expired OTP.")
    }

    const result = await authService.verifyOtp(email, otp, OTP_TYPES.RESET_PASSWORD)
    if (!result.success) {
      return sendError(res, STATUS.BAD_REQUEST, result.message, { attemptsLeft: result.attemptsLeft })
    }

    user.password = newPassword // pre("save") hashes it
    user.isEmailVerified = true // the OTP proved they own this email
    user.tokenVersion = user.tokenVersion + 1 // all old access tokens stop working
    await user.save()

    await authService.deleteRefreshToken(user._id) // log out everywhere
    await authService.clearLoginAttempts(email) // remove any login lock

    return sendSuccess(res, STATUS.OK, "Password reset successful. Please login with your new password.")
  }

  // ================= LOGOUT =================
  logoutUser = async (req, res) => {
    const refreshToken = req.body ? req.body.refreshToken : undefined

    if (refreshToken) {
      try {
        const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET)
        const isValid = await authService.isRefreshTokenValid(decoded.userId, refreshToken)
        if (isValid) {
          await authService.deleteRefreshToken(decoded.userId)
        }
      } catch (error) {
        // token already expired/invalid -> nothing to delete, still log out
        console.log("Logout with invalid token:", error.message)
      }
    }

    // always success, so your logoutFns clears the cookies
    return sendSuccess(res, STATUS.OK, "Logged out successfully.")
  }
}

module.exports = new AuthController()