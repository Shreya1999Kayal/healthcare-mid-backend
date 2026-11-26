
const { sendError } = require("../../utils/response.utils.js");
const { STATUS } = require("../../utils/constants.utils.js");

// Usage: authorizeRoles(ROLES.DOCTOR, ROLES.ADMIN)
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    // Ensure roles are configured
    if (allowedRoles.length === 0) {
      console.error("authorizeRoles: No roles provided");

      return sendError(
        res,
        STATUS.INTERNAL_SERVER_ERROR,
        "Authorization configuration error."
      );
    }

    // Check authentication
    if (!req.user) {
      return sendError(
        res,
        STATUS.UNAUTHORIZED,
        "Please login to continue.",
        { code: "UNAUTHORIZED" }
      );
    }

    // Check user permissions
    if (!allowedRoles.includes(req.user.role)) {
      return sendError(
        res,
        STATUS.FORBIDDEN,
        "You are not allowed to access this resource.",
        { code: "FORBIDDEN" }
      );
    }

    next();
  };
};

module.exports = authorizeRoles;
