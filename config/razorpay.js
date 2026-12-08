const Razorpay = require("razorpay")

// CHANGED: new file, one Razorpay instance, keys come from .env (same idea as cloudinary.js)
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
})

module.exports = razorpay
