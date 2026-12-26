const mongoose = require("mongoose")
const { CAMP_STATUS } = require("../../utils/constants.utils.js")

// CHANGED: one document = one donation camp event of a camp organiser
const bloodCampSchema = new mongoose.Schema(
  {
    // the organiser's own record (camp uses the BloodBank collection, same as loadBloodBank)
    campId: { type: mongoose.Schema.Types.ObjectId, ref: "BloodBank", required: true, index: true },
    title: { type: String, required: true, trim: true },
    date: { type: String, required: true }, // "yyyy-mm-dd" (text, so time zone can't change the day)
    startTime: { type: String, required: true }, // "HH:mm"
    endTime: { type: String, required: true },
    venue: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    address: { type: String, default: "", trim: true },
    note: { type: String, default: "", trim: true },
    targetUnits: { type: Number, required: true, min: 1 },
    partnerBankId: { type: mongoose.Schema.Types.ObjectId, ref: "BloodBank", required: true },
    status: { type: String, enum: Object.values(CAMP_STATUS), default: CAMP_STATUS.SCHEDULED },
    cancelReason: { type: String, default: "" },
    cancelledAt: { type: Date, default: null },
    registrations: { type: Number, default: 0 }, // donor side fills this later
  },
  { timestamps: true },
)

module.exports = mongoose.model("BloodCamp", bloodCampSchema)
