const jwt = require("jsonwebtoken")
const { ACCESS_TOKEN_EXPIRES_IN, REFRESH_TOKEN_SECONDS } = require("./constants.utils.js")

class GenerateToken {
  // Short token (15 min) sent with every protected request
  static generateAccessToken(user) {
    return jwt.sign(
      {
        userId: user._id.toString(),
        role: user.role,
        tokenVersion: user.tokenVersion,
      },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: ACCESS_TOKEN_EXPIRES_IN },
    )
  }

  // Long token (7 days) used only to get a new access token
  static generateRefreshToken(user) {
    return jwt.sign(
      {
        userId: user._id.toString(),
        tokenVersion: user.tokenVersion,
      },
      process.env.JWT_REFRESH_SECRET,
      { expiresIn: REFRESH_TOKEN_SECONDS },
    )
  }
}

module.exports = GenerateToken