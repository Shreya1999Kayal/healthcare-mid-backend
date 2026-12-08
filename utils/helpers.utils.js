const crypto = require("crypto") // built into Node, no install needed
const { ROLES, APPROVAL_STATUS } = require("./constants.utils.js")

// Makes a 6 digit OTP like "482915"
// crypto.randomInt is safer than Math.random
const generateOtp = () => {
  return crypto.randomInt(100000, 1000000).toString()
}

// One-way hash (SHA-256). The same input always gives the same output,
// but nobody can turn the output back into the input.
// Used for OTPs and refresh tokens before saving them in Redis.
const hashValue = (value) => {
  return crypto.createHash("sha256").update(value).digest("hex")
}

// Patient can use everything at once, other roles wait for admin approval
const getApprovalStatus = (role) => {
  if (role === ROLES.PATIENT) return APPROVAL_STATUS.APPROVED
  return APPROVAL_STATUS.PENDING
}

// What we send to the frontend about a user (never the password)
const getUserData = (user) => {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    city: user.city,
    role: user.role,
    approvalStatus: user.approvalStatus,
  }
}

module.exports = {
  generateOtp,
  hashValue,
  getApprovalStatus,
  getUserData,
}
