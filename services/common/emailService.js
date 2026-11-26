
const {transporter} = require("../../config/emailConfig");
const { OTP_EXPIRY_SECONDS } = require("../../utils/constants.utils.js");

// OTP expiration in minutes
const minutes = OTP_EXPIRY_SECONDS / 60;

// Escape HTML to prevent HTML injection
const escapeHTML = (value = "") => {
  return String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char];
  });
};

// Reusable OTP email template
const otpTemplate = (name, otp, message) => {
  const safeName = escapeHTML(name);
  const safeOtp = escapeHTML(otp);
  const safeMessage = escapeHTML(message);

  const html = `
    <div style="
      font-family: Arial, sans-serif;
      max-width: 480px;
      margin: 20px auto;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      padding: 24px;
      color: #374151;
    ">
      <h2 style="color: #2A7B9B; margin-top: 0;">
        Seva Health Care
      </h2>

      <p>Hi ${safeName},</p>

      <p>${safeMessage}</p>

      <h1 style="
        letter-spacing: 8px;
        text-align: center;
        background: #f1f7fa;
        color: #2A7B9B;
        padding: 16px;
        border-radius: 6px;
      ">
        ${safeOtp}
      </h1>

      <p>
        This code is valid for
        <b>${minutes} minutes</b>.
        Do not share it with anyone.
      </p>

      <p style="color: #6b7280; font-size: 13px;">
        If you did not request this, you can safely ignore this email.
      </p>

      <hr style="border: 0; border-top: 1px solid #e5e7eb;">

      <p style="color: #9ca3af; font-size: 12px;">
        Seva Health Care | Automated Email
      </p>
    </div>
  `;

  const text = `
Seva Health Care

Hi ${name},

${message}

Your OTP is: ${otp}

This code is valid for ${minutes} minutes.
Do not share it with anyone.

If you did not request this, ignore this email.
  `.trim();

  return { html, text };
};

class EmailService {
  // Generic email sender
  async sendMail(to, subject, html, text) {
    try {
      const info = await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to,
        subject,
        html,
        text,
      });

      console.log("Email sent successfully:", info.messageId);

      return info;
    } catch (error) {
      console.error("Email sending failed:", error.message);
      throw error;
    }
  }

  // Send email verification OTP
  async sendOTPEmail(email, name, otp) {
    const { html, text } = otpTemplate(
      name,
      otp,
      "Use the code below to verify your email address."
    );

    return this.sendMail(
      email,
      "Verify your email - Seva Health Care",
      html,
      text
    );
  }

  // Send password reset OTP
  async sendResetPasswordEmail(email, name, otp) {
    const { html, text } = otpTemplate(
      name,
      otp,
      "Use the code below to reset your password."
    );

    return this.sendMail(
      email,
      "Reset your password - Seva Health Care",
      html,
      text
    );
  }
}

module.exports = new EmailService();
