// Every API reply has the same shape: { success, message, data }
// React ApiResponse interface expects exactly this.

const sendSuccess = (res, statusCode, message, data) => {
  const body = { success: true, message }
  if (data) body.data = data
  return res.status(statusCode).json(body)
}

// extra = more fields, e.g. { attemptsLeft: 3 } or { retryAfter: 60 }
const sendError = (res, statusCode, message, extra = {}) => {
  return res.status(statusCode).json({ success: false, message, ...extra })
}

module.exports = { sendSuccess, sendError }