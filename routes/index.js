const express = require("express")
const router = express.Router()

const authRoutes = require("./user/authRoutes")
const userRoutes = require("./user/userRoutes")
const adminAuthRoutes = require("./admin/adminAuthRoutes")

// app.js adds "/api" in front of all of these
router.use("/auth", authRoutes) // /api/auth/...
router.use("/user", userRoutes) // /api/user/...
router.use("/admin/auth", adminAuthRoutes) // /api/admin/auth/...

module.exports = router