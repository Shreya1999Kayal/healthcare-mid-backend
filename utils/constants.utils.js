// All fixed values in one place, so you change them here only

const ROLES = {
  PATIENT: "patient",
  DOCTOR: "doctor",
  HOSPITAL: "hospital",
  BLOOD_BANK: "bloodBank",
  CAMP: "camp",
  DONOR: "donor",
  ADMIN: "admin",
}

// Roles a user can pick in the Sign Up form (admin is NOT allowed)
const REGISTER_ROLES = [
  ROLES.PATIENT,
  ROLES.DOCTOR,
  ROLES.HOSPITAL,
  ROLES.BLOOD_BANK,
  ROLES.CAMP,
  ROLES.DONOR,
]

const APPROVAL_STATUS = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
}

const OTP_TYPES = {
  VERIFY_EMAIL: "VERIFY_EMAIL",
  RESET_PASSWORD: "RESET_PASSWORD",
}

// Time values are in seconds (Redis uses seconds)
const OTP_EXPIRY_SECONDS = 2 * 60 // OTP works for 2 minutes
const OTP_MAX_ATTEMPTS = 3 // 3 wrong OTPs and it is deleted
const OTP_COOLDOWN_SECONDS = 60 // wait 1 minute between OTP emails
const OTP_MAX_PER_HOUR = 5 // max 5 OTP emails in 1 hour

const LOGIN_MAX_ATTEMPTS = 3 // 3 wrong passwords and login is locked
const LOGIN_LOCK_SECONDS = 2 * 60 // locked for 2 minutes

const ACCESS_TOKEN_EXPIRES_IN = "15m"
const REFRESH_TOKEN_SECONDS = 7 * 24 * 60 * 60 // 7 days

const STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  TOO_MANY_REQUESTS: 429,
  SERVER_ERROR: 500,
}

module.exports = {
  ROLES,
  REGISTER_ROLES,
  APPROVAL_STATUS,
  OTP_TYPES,
  OTP_EXPIRY_SECONDS,
  OTP_MAX_ATTEMPTS,
  OTP_COOLDOWN_SECONDS,
  OTP_MAX_PER_HOUR,
  LOGIN_MAX_ATTEMPTS,
  LOGIN_LOCK_SECONDS,
  ACCESS_TOKEN_EXPIRES_IN,
  REFRESH_TOKEN_SECONDS,
  STATUS,
}