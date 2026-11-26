
const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    // Check if MongoDB URL exists
    const mongoUrl = process.env.MONGO_URL;

    if (!mongoUrl) {
      throw new Error("MONGO_URL is not defined in environment variables");
    }

    // Connect to MongoDB
    await mongoose.connect(mongoUrl, {
      serverSelectionTimeoutMS: 5000,
    });

    console.log(`MongoDB connected successfully: ${mongoose.connection.host}`);

  } catch (error) {
    console.error("MongoDB connection error:", error.message);

    // Exit process if database connection fails
    process.exit(1);
  }
};

module.exports = connectDB;
