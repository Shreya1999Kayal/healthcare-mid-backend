const rateLimit = require("express-rate-limit")

// All routes: max 10 requests per 15 minutes per IP
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit:2000,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many requests. Please try again later." },
})

// Auth routes: max 10 requests per 15 minutes per IP
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many attempts. Please try again later." },
})

// CHANGED: public driver link - phone sends every 15s (~60 per 15 min), extra room for page reloads
const trackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many updates. Please wait a moment." },
})

module.exports = { globalLimiter, authLimiter, trackLimiter } // CHANGED
