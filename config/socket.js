const { Server } = require("socket.io")
const jwt = require("jsonwebtoken")

// CHANGED: new file - keeps "io" in one place so services can emit without requiring server.js
let io = null

const initSocket = (httpServer) => {
  // CHANGED: same origins as app.js cors (docs used localhost:3000, Vite uses 5173)
  io = new Server(httpServer, {
    cors: {
      origin: [process.env.FRONTEND_URL, "http://localhost:5173"],
      credentials: true,
    },
  })

  // CHANGED: check the access token before connecting (same secret as authMiddleware)
  io.use((socket, next) => {
    const token = socket.handshake.auth.token
    if (!token) {
      return next(new Error("TOKEN_MISSING"))
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET, { algorithms: ["HS256"] })
      socket.userId = decoded.userId
      next()
    } catch (error) {
      next(new Error("TOKEN_INVALID"))
    }
  })

  // CHANGED: one room per user -> each blood bank gets only its own notifications
  io.on("connection", (socket) => {
    socket.join(socket.userId)
  })

  return io
}

const getIO = () => io

module.exports = { initSocket, getIO }
