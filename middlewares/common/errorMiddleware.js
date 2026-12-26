
const { sendError } = require("../../utils/response.utils.js");
const { STATUS } = require("../../utils/constants.utils.js");

// Handle unknown routes
const notFound = (req, res, next) => {
  return sendError(
    res,
    STATUS.NOT_FOUND,
    `Route not found: ${req.method} ${req.originalUrl}`,
    { code: "ROUTE_NOT_FOUND" }
  );
};

// Centralized error handler
const errorHandler = (error, req, res, next) => {
  // Log complete error on server
  console.error("Error:", {
    message: error.message,
    stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    method: req.method,
    url: req.originalUrl,
  });

  // Prevent sending multiple responses
  if (res.headersSent) {
    return next(error);
  }

  // Invalid JSON
  if (error.type === "entity.parse.failed") {
    return sendError(
      res,
      STATUS.BAD_REQUEST,
      "Invalid JSON in request body.",
      { code: "INVALID_JSON" }
    );
  }

  // Request body too large
  if (error.type === "entity.too.large") {
    return sendError(
      res,
      STATUS.BAD_REQUEST,
      "Request body is too large.",
      { code: "PAYLOAD_TOO_LARGE" }
    );
  }

    // file upload errors (multer)
  if (error.code === "INVALID_FILE_TYPE") {
    return sendError(res, STATUS.BAD_REQUEST, error.message, { code: "INVALID_FILE_TYPE" });
  }

  if (error.code === "LIMIT_FILE_SIZE") {
    // CHANGED: no number here, because the limit is 4 MB or 2 MB depending on the form
    return sendError(res, STATUS.BAD_REQUEST, "File is too large. Please upload a smaller file.", { code: "FILE_TOO_LARGE" })
  }

  if (error.name === "MulterError") {
    return sendError(res, STATUS.BAD_REQUEST, "Invalid file upload.", { code: "UPLOAD_ERROR" });
  }

  // MongoDB duplicate key
  if (error.code === 11000) {
    const fields = Object.keys(error.keyPattern || {});

    const message = fields.includes("email")
      ? "Email is already registered."
      : fields.includes("phone")
        ? "Phone number is already registered."
        : "This record already exists.";

    return sendError(
      res,
      STATUS.CONFLICT,
      message,
      { code: "DUPLICATE_ENTRY" }
    );
  }

  // Mongoose validation error
  if (error.name === "ValidationError") {
    const errors = Object.values(error.errors).map((err) => ({
      field: err.path,
      message: err.message,
    }));

    return sendError(
      res,
      STATUS.BAD_REQUEST,
      "Database validation failed.",
      { code: "VALIDATION_ERROR", errors }
    );
  }

  // Invalid MongoDB ObjectId
  if (error.name === "CastError") {
    return sendError(
      res,
      STATUS.BAD_REQUEST,
      "Invalid resource ID.",
      { code: "INVALID_ID" }
    );
  }

  // JWT errors
  if (error.name === "JsonWebTokenError") {
    return sendError(
      res,
      STATUS.UNAUTHORIZED,
      "Invalid token.",
      { code: "TOKEN_INVALID" }
    );
  }

  if (error.name === "TokenExpiredError") {
    return sendError(
      res,
      STATUS.UNAUTHORIZED,
      "Session expired.",
      { code: "TOKEN_EXPIRED" }
    );
  }

    // our own errors with a status (e.g. refund failed)
  if (error.statusCode && error.statusCode < 500) {
    return sendError(res, error.statusCode, error.message, { code: "REQUEST_FAILED" })
  }

  // Generic server error
  return sendError(
    res,
    STATUS.SERVER_ERROR,
    "Something went wrong. Please try again.",
    { code: "INTERNAL_SERVER_ERROR" }
  );
};

module.exports = {
  notFound,
  errorHandler,
};

