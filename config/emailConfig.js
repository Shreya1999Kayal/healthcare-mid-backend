
const nodemailer = require("nodemailer");

// Validate required environment variables
const requiredEnv = [
  "EMAIL_HOST",
  "EMAIL_PORT",
  "EMAIL_USER",
  "EMAIL_PASS",
];

for (const key of requiredEnv) {
  if (!process.env[key]) {
    throw new Error(`${key} is missing from environment variables`);
  }
}

const port = Number(process.env.EMAIL_PORT);

if (![465, 587].includes(port)) {
  throw new Error("EMAIL_PORT must be either 465 or 587");
}

// Create SMTP transporter
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port,
  secure: port === 465,

  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },

  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 20000,

  pool: false, // CHANGED: was true. Vercel pauses the function between requests,
               // so pooled SMTP connections go stale and the next email times out
  // CHANGED: removed maxConnections and maxMessages (they only apply to pool)
});

// Verify SMTP connection
const verifyEmailConnection = async () => {
  try {
    await transporter.verify();
    console.log("Email server connected successfully");
  } catch (error) {
    console.error("Email connection failed:", error.message);
    throw error;
  }
};

module.exports = {
  transporter,
  verifyEmailConnection,
};
