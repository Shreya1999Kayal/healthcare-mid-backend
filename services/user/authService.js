const redis = require("../../config/redis")
const emailService = require("../common/emailService")
const GenerateToken = require("../../utils/generateToken.utils.js")
const { generateOtp, hashValue } = require("../../utils/helpers.utils.js")
const {
  OTP_TYPES,
  OTP_EXPIRY_SECONDS,
  OTP_MAX_ATTEMPTS,
  OTP_COOLDOWN_SECONDS,
  OTP_MAX_PER_HOUR,
  LOGIN_MAX_ATTEMPTS,
  LOGIN_LOCK_SECONDS,
  REFRESH_TOKEN_SECONDS,
} = require("../../utils/constants.utils.js")

class AuthService {
  // ================= REDIS KEY NAMES =================
  // e.g. otp:VERIFY_EMAIL:riya@gmail.com
  otpKey(type, email) {
    return `otp:${type}:${email}`
  }
  otpCooldownKey(type, email) {
    return `otp:cooldown:${type}:${email}`
  }
  otpHourKey(type, email) {
    return `otp:hour:${type}:${email}`
  }
  loginAttemptKey(email) {
    return `login:attempts:${email}`
  }
  refreshTokenKey(userId) {
    return `refresh_token:${userId}`
  }

  // ================= OTP =================

  // Can we send another OTP now?
  async checkOtpLimit(type, email) {
    // ttl = seconds left before the key disappears (-2 if it doesn't exist)
    const cooldownLeft = await redis.ttl(this.otpCooldownKey(type, email))
    if (cooldownLeft > 0) {
      return {
        allowed: false,
        retryAfter: cooldownLeft,
        message: `Please wait ${cooldownLeft} seconds before requesting a new OTP.`,
      }
    }

    const sentCount = Number(await redis.get(this.otpHourKey(type, email))) // null -> 0
    if (sentCount >= OTP_MAX_PER_HOUR) {
      const hourLeft = await redis.ttl(this.otpHourKey(type, email))
      return {
        allowed: false,
        retryAfter: hourLeft,
        message: "OTP limit reached. Please try again later.",
      }
    }

    return { allowed: true }
  }

  // Create OTP -> save hash in Redis -> email it -> start cooldown
  async createAndSendOtp(user, type) {
    const email = user.email

    const limit = await this.checkOtpLimit(type, email)
    if (!limit.allowed) return limit

    const otp = generateOtp()
    const otpData = {
      userId: user._id.toString(),
      otpHash: hashValue(otp), // never store the real OTP
      attempts: 0,
    }
    // "EX" = expire after N seconds. A new OTP overwrites the old one,
    // so the old OTP stops working automatically.
    await redis.set(this.otpKey(type, email), JSON.stringify(otpData), "EX", OTP_EXPIRY_SECONDS)

    if (type === OTP_TYPES.VERIFY_EMAIL) {
      await emailService.sendOTPEmail(email, user.name, otp)
    } else {
      await emailService.sendResetPasswordEmail(email, user.name, otp)
    }

    // Only after the email really went out: start 60s cooldown + count it
    await redis.set(this.otpCooldownKey(type, email), "1", "EX", OTP_COOLDOWN_SECONDS)
    const sentCount = await redis.incr(this.otpHourKey(type, email)) // +1
    if (sentCount === 1) {
      await redis.expire(this.otpHourKey(type, email), 60 * 60) // counter lives 1 hour
    }

    return { allowed: true }
  }

  // Check the OTP the user typed
  async verifyOtp(email, otp, type) {
    const key = this.otpKey(type, email)
    const savedData = await redis.get(key)

    if (!savedData) {
      return { success: false, message: "OTP has expired. Please request a new one." }
    }

    const otpData = JSON.parse(savedData)

    if (otpData.otpHash !== hashValue(otp)) {
      otpData.attempts = otpData.attempts + 1

      if (otpData.attempts >= OTP_MAX_ATTEMPTS) {
        await redis.del(key) // too many wrong tries -> OTP is dead
        return { success: false, message: "Too many wrong attempts. Please request a new OTP." }
      }

      // "KEEPTTL" = save new attempts but keep the same expiry time
      await redis.set(key, JSON.stringify(otpData), "KEEPTTL")
      return {
        success: false,
        message: "Invalid OTP.",
        attemptsLeft: OTP_MAX_ATTEMPTS - otpData.attempts,
      }
    }

    await redis.del(key) // correct OTP can be used only once
    return { success: true, userId: otpData.userId }
  }

  // ================= LOGIN LOCK =================

  async checkLoginLock(email) {
    const key = this.loginAttemptKey(email)
    const attempts = Number(await redis.get(key))

    if (attempts < LOGIN_MAX_ATTEMPTS) return { locked: false }

    const retryAfter = await redis.ttl(key)
    return {
      locked: true,
      retryAfter,
      message: `Too many failed attempts. Try again in ${Math.ceil(retryAfter / 60)} minute(s).`,
    }
  }

  async recordFailedLogin(email) {
    const key = this.loginAttemptKey(email)
    const attempts = await redis.incr(key)

    if (attempts === 1) {
      await redis.expire(key, LOGIN_LOCK_SECONDS)
    }

    if (attempts >= LOGIN_MAX_ATTEMPTS) {
      await redis.expire(key, LOGIN_LOCK_SECONDS) // full 5 min lock starts now
      return this.checkLoginLock(email)
    }

    return { locked: false, attemptsLeft: LOGIN_MAX_ATTEMPTS - attempts }
  }

  async clearLoginAttempts(email) {
    await redis.del(this.loginAttemptKey(email))
  }

  // ================= TOKENS =================

  // Make both tokens and remember the refresh token (as a hash) in Redis
  async issueTokens(user) {
    const accessToken = GenerateToken.generateAccessToken(user)
    const refreshToken = GenerateToken.generateRefreshToken(user)

    await redis.set(this.refreshTokenKey(user._id), hashValue(refreshToken), "EX", REFRESH_TOKEN_SECONDS)

    return { accessToken, refreshToken }
  }

  async isRefreshTokenValid(userId, refreshToken) {
    const savedHash = await redis.get(this.refreshTokenKey(userId))
    return savedHash === hashValue(refreshToken)
  }

  async deleteRefreshToken(userId) {
    await redis.del(this.refreshTokenKey(userId))
  }
}

module.exports = new AuthService()