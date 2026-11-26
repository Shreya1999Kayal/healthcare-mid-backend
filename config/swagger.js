const path = require("path") // built into Node, builds file paths that work on Windows and Linux
const swaggerJsDoc = require("swagger-jsdoc")

// Re-usable error response for the docs
const errorResponse = (description) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/ErrorResponse" },
    },
  },
})

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Seva Health Care API",
      version: "1.0.0",
      description: "Authentication APIs for the Seva Health Care app",
    },
    servers: [{ url: "http://localhost:5000", description: "Local" }],
    tags: [{ name: "Auth", description: "Register, OTP, login, password reset" }],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
      schemas: {
        RegisterRequest: {
          type: "object",
          required: ["role", "name", "email", "phone", "city", "password"],
          properties: {
            role: { type: "string", enum: ["patient", "doctor", "hospital", "bloodBank", "camp", "donor"], example: "doctor" },
            name: { type: "string", example: "Riya Sen" },
            email: { type: "string", example: "riya@gmail.com" },
            phone: { type: "string", example: "9876543210" },
            city: { type: "string", example: "Kolkata" },
            password: { type: "string", example: "Riya@1234" },
          },
        },
        VerifyEmailRequest: {
          type: "object",
          required: ["email", "otp"],
          properties: {
            email: { type: "string", example: "riya@gmail.com" },
            otp: { type: "string", example: "482915" },
          },
        },
        EmailRequest: {
          type: "object",
          required: ["email"],
          properties: { email: { type: "string", example: "riya@gmail.com" } },
        },
        LoginRequest: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", example: "riya@gmail.com" },
            password: { type: "string", example: "Riya@1234" },
          },
        },
        ResetPasswordRequest: {
          type: "object",
          required: ["email", "otp", "newPassword", "confirmPassword"],
          properties: {
            email: { type: "string", example: "riya@gmail.com" },
            otp: { type: "string", example: "482915" },
            newPassword: { type: "string", example: "NewPass@123" },
            confirmPassword: { type: "string", example: "NewPass@123" },
          },
        },
        RefreshTokenRequest: {
          type: "object",
          required: ["refreshToken"],
          properties: { refreshToken: { type: "string" } },
        },
        AuthUser: {
          type: "object",
          properties: {
            id: { type: "string" },
            name: { type: "string" },
            email: { type: "string" },
            phone: { type: "string" },
            city: { type: "string" },
            role: { type: "string" },
            approvalStatus: { type: "string", example: "pending" },
          },
        },
        LoginResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            message: { type: "string", example: "Login successful." },
            data: {
              type: "object",
              properties: {
                accessToken: { type: "string" },
                refreshToken: { type: "string" },
                user: { $ref: "#/components/schemas/AuthUser" },
              },
            },
          },
        },
        SuccessResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            message: { type: "string" },
            data: { type: "object" },
          },
        },
        ErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            message: { type: "string" },
            attemptsLeft: { type: "number" },
            retryAfter: { type: "number", description: "Seconds to wait" },
            code: { type: "string" },
            errors: {
              type: "array",
              items: {
                type: "object",
                properties: { field: { type: "string" }, message: { type: "string" } },
              },
            },
          },
        },
      },
      responses: {
        BadRequest: errorResponse("Validation failed or wrong OTP"),
        Unauthorized: errorResponse("Not logged in / wrong credentials / token expired"),
        Forbidden: errorResponse("Account disabled or email not verified"),
        Conflict: errorResponse("Email or phone already registered"),
        TooManyRequests: errorResponse("Too many attempts, wait and retry"),
      },
    },
  },
  // Files that contain the @swagger comments
  apis: [
    path.join(__dirname, "../routes/user/authRoutes.js"),
    path.join(__dirname, "../routes/user/userRoutes.js"),
    path.join(__dirname, "../routes/admin/adminAuthRoutes.js"),
  ],
}

module.exports = swaggerJsDoc(options)