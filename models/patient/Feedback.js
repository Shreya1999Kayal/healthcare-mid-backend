const mongoose = require("mongoose")
const {
  APPROVAL_STATUS,
  REVIEW_RATING_MIN,
  REVIEW_RATING_MAX,
  REVIEW_COMMENT_MAX,
  REVIEW_TARGETS,
  REVIEWER_ROLES, // CHANGED
} = require("../../utils/constants.utils.js")

// one review = one completed appointment + one target (doctor or hospital), or one delivered blood request (blood bank)
// CHANGED: or one camp donation (donor) / one accepted camp handover (blood bank) -> camp review
const feedbackSchema = new mongoose.Schema(
  {
    // CHANGED: the reviewer's user id for ALL review types (patient, donor or blood bank user)
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

    // CHANGED: who wrote it (old reviews have no value = patient)
    reviewerRole: { type: String, enum: Object.values(REVIEWER_ROLES), default: REVIEWER_ROLES.PATIENT },

    // CHANGED: only when a blood bank writes a camp review (its own BloodBank record)
    reviewerBankId: { type: mongoose.Schema.Types.ObjectId, ref: "BloodBank", default: null, index: true },

    targetType: { type: String, enum: Object.values(REVIEW_TARGETS), default: REVIEW_TARGETS.DOCTOR },

    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", default: null, index: true },
    donorId: { type: mongoose.Schema.Types.ObjectId, ref: "Donor", default: null, index: true },
    donorBloodTargetId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientBloodTarget", default: null, index: true },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", default: null, index: true },
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", default: null },

    // blood bank review: the bank | CHANGED: camp review: the camp organiser (camp lives in BloodBank collection)
    bloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: "BloodBank", default: null, index: true },
    bloodRequestId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientBloodRequest", default: null },

    // CHANGED: camp review only
    bloodCampId: { type: mongoose.Schema.Types.ObjectId, ref: "BloodCamp", default: null }, // the camp event
    campRegistrationId: { type: mongoose.Schema.Types.ObjectId, ref: "CampRegistration", default: null }, // donor proof
    campCollectionId: { type: mongoose.Schema.Types.ObjectId, ref: "CampCollection", default: null }, // bank proof

    rating: { type: Number, required: true, min: REVIEW_RATING_MIN, max: REVIEW_RATING_MAX },
    comment: { type: String, required: true, trim: true, maxlength: REVIEW_COMMENT_MAX },

    status: { type: String, enum: Object.values(APPROVAL_STATUS), default: APPROVAL_STATUS.PENDING },
    adminNote: { type: String, trim: true, maxlength: 200, default: "" },
    reviewedOn: { type: Date, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

feedbackSchema.index(
  { appointmentId: 1, targetType: 1 },
  { unique: true, partialFilterExpression: { appointmentId: { $type: "objectId" } } },
)

feedbackSchema.index(
  { bloodRequestId: 1, targetType: 1 },
  { unique: true, partialFilterExpression: { bloodRequestId: { $type: "objectId" } } },
)

feedbackSchema.index(
  { donorBloodTargetId: 1 },
  { unique: true, partialFilterExpression: { donorBloodTargetId: { $type: "objectId" } } },
)

// CHANGED: one review per camp donation
feedbackSchema.index(
  { campRegistrationId: 1 },
  { unique: true, partialFilterExpression: { campRegistrationId: { $type: "objectId" } } },
)

// CHANGED: one review per camp handover
feedbackSchema.index(
  { campCollectionId: 1 },
  { unique: true, partialFilterExpression: { campCollectionId: { $type: "objectId" } } },
)

module.exports = mongoose.model("Feedback", feedbackSchema)
