
const Joi = require("joi");
const { REGISTER_ROLES } = require("../../utils/constants.utils.js");

// Reusable email validation
const emailRule = Joi.string()
  .trim()
  .lowercase()
  .email({ tlds: { allow: false } })
  .max(254)
  .required()
  .messages({
    "string.empty": "Email is required",
    "string.email": "Please enter a valid email",
    "string.max": "Email is too long",
    "any.required": "Email is required",
  });

// Reusable password validation
const passwordRule = Joi.string()
  .min(8)
  .max(32)
  .pattern(/[0-9]/).message("Password must contain at least one digit") // CHANGED
  .pattern(/[A-Z]/).message("Password must contain at least one capital letter") // CHANGED
  .pattern(/[a-z]/).message("Password must contain at least one small letter") // CHANGED
  .pattern(/[^A-Za-z0-9\s]/).message("Password must contain at least one special character") // CHANGED
  .pattern(/^\S*$/).message("Password cannot contain spaces") // CHANGED
  .required()
  .messages({
    "string.empty": "Password is required",
    "string.min": "Password must be at least 8 characters",
    "string.max": "Password cannot exceed 32 characters",
    "any.required": "Password is required",
  });

// Reusable OTP validation
const otpRule = Joi.string()
  .trim()
  .pattern(/^[0-9]{6}$/)
  .required()
  .messages({
    "string.empty": "OTP is required",
    "string.pattern.base": "OTP must be exactly 6 digits",
    "any.required": "OTP is required",
  });

// Reusable name validation
const nameRule = Joi.string()
  .trim()
  .min(2)
  .max(60)
  .required()
  .messages({
    "string.empty": "Name is required",
    "string.min": "Name must be at least 2 characters",
    "string.max": "Name cannot exceed 60 characters",
    "any.required": "Name is required",
  });

// Reusable phone validation
const phoneRule = Joi.string()
  .trim()
  .pattern(/^[0-9]{10}$/)
  .required()
  .messages({
    "string.empty": "Phone number is required",
    "string.pattern.base": "Phone number must be exactly 10 digits",
    "any.required": "Phone number is required",
  });

// Reusable city validation
const cityRule = Joi.string()
  .trim()
  .min(2)
  .max(60)
  .required()
  .messages({
    "string.empty": "City is required",
    "string.min": "City must be at least 2 characters",
    "string.max": "City cannot exceed 60 characters",
    "any.required": "City is required",
  });

// Registration validation
const registerSchema = Joi.object({
  role: Joi.string()
    .valid(...REGISTER_ROLES)
    .required()
    .messages({
      "any.only": "Please choose a valid role",
      "any.required": "Role is required",
    }),

  name: nameRule,
  email: emailRule,
  phone: phoneRule,
  city: cityRule,
  password: passwordRule,
});

// Email verification validation
const verifyEmailSchema = Joi.object({
  email: emailRule,
  otp: otpRule,
});

// Resend OTP / Forgot password validation
const emailSchema = Joi.object({
  email: emailRule,
});

// Login validation
const loginSchema = Joi.object({
  email: emailRule,

  password: Joi.string()
    .required()
    .messages({
      "string.empty": "Password is required",
      "any.required": "Password is required",
    }),
});

// Reset password validation
const resetPasswordSchema = Joi.object({
  email: emailRule,
  otp: otpRule,
  newPassword: passwordRule,

  confirmPassword: Joi.string()
    .valid(Joi.ref("newPassword"))
    .required()
    .messages({
      "any.only": "Passwords do not match",
      "string.empty": "Confirm password is required",
      "any.required": "Confirm password is required",
    }),
});

// Refresh token validation
const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string()
    .trim()
    .required()
    .messages({
      "string.empty": "Refresh token is required",
      "any.required": "Refresh token is required",
    }),
});

// Export all schemas
module.exports = {
  registerSchema,
  verifyEmailSchema,
  emailSchema,
  loginSchema,
  resetPasswordSchema,
  refreshTokenSchema,
  passwordRule, // CHANGED: reused by doctor change password
};
