require("dotenv").config() // CHANGED: only needed for local "vercel dev"; on Vercel the env vars come from settings

const app = require("../app")
const connectDB = require("../config/db")

// CHANGED: Vercel calls this function for every request instead of running app.listen
module.exports = async (req, res) => {
  try {
    await connectDB()
    return app(req, res)
  } catch (error) {
    console.error("Startup error:", error.message)
    return res.status(500).json({ success: false, message: "Database connection failed" })
  }
}
