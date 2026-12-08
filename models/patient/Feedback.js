const mongoose = require("mongoose")
const {
  APPROVAL_STATUS,
  REVIEW_RATING_MIN,
  REVIEW_RATING_MAX,
  REVIEW_COMMENT_MAX,
  REVIEW_TARGETS, // CHANGED
} = require("../../utils/constants.utils.js")

// one review = one completed appointment + one target (doctor or hospital)
const feedbackSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

    // CHANGED: doctor review or hospital review (old reviews have no value = doctor)
    targetType: { type: String, enum: Object.values(REVIEW_TARGETS), default: REVIEW_TARGETS.DOCTOR },

    // for a hospital review this is the doctor seen at that visit
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true, index: true },

    // CHANGED: only for hospital reviews
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", default: null, index: true },

    // CHANGED: "unique" removed here, see the index below
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: true },

    rating: { type: Number, required: true, min: REVIEW_RATING_MIN, max: REVIEW_RATING_MAX },
    comment: { type: String, required: true, trim: true, maxlength: REVIEW_COMMENT_MAX },

    // admin approves / rejects (admin can't edit the text)
    status: { type: String, enum: Object.values(APPROVAL_STATUS), default: APPROVAL_STATUS.PENDING },
    adminNote: { type: String, trim: true, maxlength: 200, default: "" },
    reviewedOn: { type: Date, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

// CHANGED: one doctor review + one hospital review per appointment
feedbackSchema.index({ appointmentId: 1, targetType: 1 }, { unique: true })

module.exports = mongoose.model("Feedback", feedbackSchema)
