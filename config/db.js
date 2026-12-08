const mongoose = require("mongoose")

let connectionPromise = null // CHANGED: keep one connection between requests

const connectDB = async () => {
  // CHANGED: already connected -> don't connect again on every request
  if (mongoose.connection.readyState === 1) return

  const mongoUrl = process.env.MONGO_URL
  if (!mongoUrl) {
    throw new Error("MONGO_URL is not defined in environment variables")
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(mongoUrl, { serverSelectionTimeoutMS: 5000 })
  }

  try {
    await connectionPromise
    console.log(`MongoDB connected successfully: ${mongoose.connection.host}`)
  } catch (error) {
    connectionPromise = null // CHANGED: let the next request try again
    console.error("MongoDB connection error:", error.message)
    throw error // CHANGED: was process.exit(1), which kills the Vercel function
  }
}

module.exports = connectDB
