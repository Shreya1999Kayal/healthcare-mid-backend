require("dotenv").config()
const mongoose = require("mongoose")
const User = require("./models/user/User")
const { ROLES, APPROVAL_STATUS } = require("./utils/constants.utils.js")

// Run once: npm run seed
const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URL)

    const email = process.env.ADMIN_EMAIL.toLowerCase()
    const existingAdmin = await User.findOne({ email })

    if (existingAdmin) {
      console.log("Admin already exists:", email)
    } else {
      await User.create({
        name: process.env.ADMIN_NAME,
        email,
        password: process.env.ADMIN_PASSWORD, // pre("save") hashes it
        role: ROLES.ADMIN,
        phone: process.env.ADMIN_PHONE,
        city: process.env.ADMIN_CITY,
        approvalStatus: APPROVAL_STATUS.APPROVED,
        isEmailVerified: true,
      })
      console.log("Admin created:", email)
    }
  } catch (error) {
    console.error("Seed failed:", error.message)
  } finally {
    await mongoose.disconnect()
  }
}

seedAdmin()