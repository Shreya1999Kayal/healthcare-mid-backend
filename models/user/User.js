
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const { ROLES, REGISTER_ROLES } = require("../../utils/constants.utils.js");

const userSchema = new mongoose.Schema(
    {
        // Basic information
        name: {
            type: String,
            required: [true, "Name is required"],
            trim: true,
            minlength: [2, "Name must be at least 2 characters"],
            maxlength: [50, "Name cannot exceed 50 characters"],
        },

        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            trim: true,
            lowercase: true,
            maxlength: 254,
            match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please provide a valid email"],
        },

        phone: {
            type: String,
            required: [true, "Phone number is required"],
            unique: true,
            trim: true,
            validate: {
                validator: function (value) {
                    return !isNaN(value) // false = not a number -> error
                },
                message: "Phone number must be a number",
            },
            match: [/^[0-9]{10}$/, "Phone number must be exactly 10 digits"],
        },

        city: {
            type: String,
            trim: true,
            required: [true, "City is required"],
            maxlength: 100,
        },

        // Authentication
        password: {
            type: String,
            required: [true, "Password is required"],
            select: false,
            minlength: [8, "Password must be at least 8 characters"],
        },

        // Authorization
        role: {
            type: String,
            enum: [...REGISTER_ROLES, ROLES.ADMIN],
            default: ROLES.PATIENT,
            required: true,
        },

        // Account approval
        approvalStatus: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending",
        },

        rejectionReason: {
            type: String,
            default: "",
            trim: true,
            maxlength: 500,
        },

        // Account verification
        isEmailVerified: {
            type: Boolean,
            default: false,
        },

        // Account management
        isActive: {
            type: Boolean,
            default: true,
        },

        isBlocked: {
            type: Boolean,
            default: false,
        },

        isDeleted: {
            type: Boolean,
            default: false,
        },

        // JWT invalidation
        tokenVersion: {
            type: Number,
            default: 0,
            min: 0,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

// Hash password before saving
userSchema.pre("save", async function () {
    if (!this.isModified("password")) return;

    this.password = await bcrypt.hash(this.password, 12);
});

// Compare entered password with hashed password
userSchema.methods.comparePassword = async function (plainPassword) {
    if (!this.password) {
        throw new Error("Password was not selected. Use .select('+password')");
    }

    return bcrypt.compare(plainPassword, this.password);
};

// Increment token version to invalidate existing JWTs
userSchema.methods.invalidateTokens = async function () {
    this.tokenVersion += 1;
    await this.save();
};

module.exports = mongoose.model("User", userSchema);
