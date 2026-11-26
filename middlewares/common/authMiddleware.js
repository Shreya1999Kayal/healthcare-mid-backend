
const jwt = require("jsonwebtoken");

const User = require("../../models/user/User");
const { sendError } = require("../../utils/response.utils.js");
const { STATUS } = require("../../utils/constants.utils.js");

const authMiddleware = async (req, res, next) => {
  try {
    // 1. Extract authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return sendError(
        res,
        STATUS.UNAUTHORIZED,
        "Please login to continue.",
        { code: "TOKEN_MISSING" }
      );
    }

    const token = authHeader.slice(7).trim();

    if (!token) {
      return sendError(
        res,
        STATUS.UNAUTHORIZED,
        "Access token is missing.",
        { code: "TOKEN_MISSING" }
      );
    }

    // 2. Verify JWT
    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET, {
        algorithms: ["HS256"],
      });
    } catch (error) {
      if (error.name === "TokenExpiredError") {
        return sendError(
          res,
          STATUS.UNAUTHORIZED,
          "Session expired.",
          { code: "TOKEN_EXPIRED" }
        );
      }

      return sendError(
        res,
        STATUS.UNAUTHORIZED,
        "Invalid token. Please login again.",
        { code: "TOKEN_INVALID" }
      );
    }

    // 3. Validate JWT payload
    if (
      !decoded.userId ||
      !Number.isInteger(decoded.tokenVersion)
    ) {
      return sendError(
        res,
        STATUS.UNAUTHORIZED,
        "Invalid token payload.",
        { code: "TOKEN_INVALID" }
      );
    }

    // 4. Find user in database
    const user = await User.findById(decoded.userId);

    if (!user || user.isDeleted) {
      return sendError(
        res,
        STATUS.UNAUTHORIZED,
        "Account not found.",
        { code: "ACCOUNT_NOT_FOUND" }
      );
    }

    // 5. Check account status
    if (user.isBlocked || !user.isActive) {
      return sendError(
        res,
        STATUS.FORBIDDEN,
        "Your account has been disabled.",
        { code: "ACCOUNT_DISABLED" }
      );
    }

    // 6. Check account approval
    if (user.approvalStatus !== "approved") {
      return sendError(
        res,
        STATUS.FORBIDDEN,
        "Your account is awaiting approval.",
        { code: "ACCOUNT_NOT_APPROVED" }
      );
    }

    // 7. Check token version
    if (user.tokenVersion !== decoded.tokenVersion) {
      return sendError(
        res,
        STATUS.UNAUTHORIZED,
        "Session expired. Please login again.",
        { code: "SESSION_REVOKED" }
      );
    }

    // 8. Attach user to request
    req.user = user;

    next();

  } catch (error) {
    console.error("Authentication middleware error:", error);

    return sendError(
      res,
      STATUS.INTERNAL_SERVER_ERROR,
      "Authentication failed. Please try again."
    );
  }
};

module.exports = authMiddleware;
