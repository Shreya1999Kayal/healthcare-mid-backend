const mongoose = require("mongoose")
const {
  BLOOD_GROUPS,
  DONOR_GENDERS,
  CAMP_DONOR_TYPES,
  CAMP_REG_SOURCES,
  CAMP_REG_STATUS,
} = require("../../utils/constants.utils.js")

// CHANGED: outsider = walk-in donor with no Seva account
const outsiderSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    bloodGroup: { type: String, enum: [...BLOOD_GROUPS, ""], default: "" },
    age: { type: Number, default: null },
    gender: { type: String, enum: [...DONOR_GENDERS, ""], default: "" },
  },
  { _id: false },
)

// CHANGED: one document = one donor in one camp
const campRegistrationSchema = new mongoose.Schema(
  {
    bloodCampId: { type: mongoose.Schema.Types.ObjectId, ref: "BloodCamp", required: true, index: true }, // the camp event
    campId: { type: mongoose.Schema.Types.ObjectId, ref: "BloodBank", required: true, index: true }, // the organiser (same name as BloodCamp.campId)
    donorType: { type: String, enum: Object.values(CAMP_DONOR_TYPES), required: true },
    donorUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // seva only
    outsider: { type: outsiderSchema, default: () => ({}) }, // outsider only
    source: { type: String, enum: Object.values(CAMP_REG_SOURCES), required: true },
    status: { type: String, enum: Object.values(CAMP_REG_STATUS), required: true },
    deferReason: { type: String, trim: true, default: "" },
    unitsDonated: { type: Number, default: 0 },
    invitedAt: { type: Date, default: null },
    respondedAt: { type: Date, default: null },
    attendedAt: { type: Date, default: null },
    donatedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
)

// CHANGED: same Seva donor only once per camp
campRegistrationSchema.index(
  { bloodCampId: 1, donorUserId: 1 },
  { unique: true, partialFilterExpression: { donorType: CAMP_DONOR_TYPES.SEVA } },
)
// CHANGED: same outsider phone only once per camp
campRegistrationSchema.index(
  { bloodCampId: 1, "outsider.phone": 1 },
  { unique: true, partialFilterExpression: { donorType: CAMP_DONOR_TYPES.OUTSIDER } },
)

module.exports = mongoose.model("CampRegistration", campRegistrationSchema)
