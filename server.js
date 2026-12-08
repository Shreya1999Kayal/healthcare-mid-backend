require("dotenv").config() // MUST be the first line, so every file can read .env

const app = require("./app")
const connectDB = require("./config/db")
const redis = require("./config/redis")

const PORT = process.env.PORT || 5000

const startServer = async () => {
  try {
    await connectDB() // CHANGED: db.js now throws, so catch it here
  } catch (error) {
    process.exit(1)
  }

  try {
    await redis.ping() // check Redis is running before we start
  } catch (error) {
    console.error("Redis is not running. Start Redis and try again.")
    process.exit(1)
  }

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`)
    console.log(`Swagger docs on http://localhost:${PORT}/api-docs`)
  })
}

startServer()