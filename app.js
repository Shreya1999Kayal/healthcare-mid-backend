const express = require("express")
const cors = require("cors")
const helmet = require("helmet")
const swaggerUi = require("swagger-ui-express")

const swaggerSpec = require("./config/swagger")
const routes = require("./routes") // loads routes/index.js
const { globalLimiter } = require("./utils/limiter.utils.js")
const { notFound, errorHandler } = require("./middlewares/common/errorMiddleware")

const app = express()

// CHANGED: Vercel sits in front of your app as a proxy. Without this, express-rate-limit
// sees one shared IP, so ALL users would share the same 200-request limit
app.set("trust proxy", 1)

// Security headers (CSP off so the Swagger page can load its scripts)
app.use(helmet({ contentSecurityPolicy: false }))

// Only your React app may call this API from the browser
// app.use(
//   cors({
//     origin: [process.env.FRONTEND_URL, "http://localhost:5173"], // CHANGED: live frontend + local Vite
//     credentials: true,
//   }),
// )

app.use(
  cors({
    origin: (origin, callback) => {
      const allowed =
        !origin || // Postman, server-to-server
        origin === process.env.FRONTEND_URL ||
        origin === "http://localhost:5173" ||
        /^https:\/\/healthcare-mid-frontend-[a-z0-9-]+\.vercel\.app$/.test(origin) // CHANGED: Vercel preview links
      callback(null, allowed)
    },
    credentials: true,
  }),
)

app.use(express.json()) // read JSON bodies into req.body
app.use(globalLimiter)

app.get("/", (req, res) => {
  res.json({ success: true, message: "Seva Health Care API is running" })
})

// API docs only while developing
// if (process.env.NODE_ENV !== "production") {
//   app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec))
// }
// CHANGED: Vercel can't serve swagger-ui's own CSS/JS files, so load them from a CDN
const SWAGGER_CDN = "https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14"

// CHANGED: removed the NODE_ENV check so the docs also show on Vercel
app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customCssUrl: `${SWAGGER_CDN}/swagger-ui.min.css`, // CHANGED
    customJs: [
      `${SWAGGER_CDN}/swagger-ui-bundle.min.js`, // CHANGED
      `${SWAGGER_CDN}/swagger-ui-standalone-preset.min.js`, // CHANGED
    ],
  }),
)

app.use("/api", routes)

// These two must be LAST
app.use(notFound)
app.use(errorHandler)

module.exports = app