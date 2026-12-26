const Feedback = require("../../models/patient/Feedback")
const CampRegistration = require("../../models/bloodBank/CampRegistration")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, CAMP_REG_STATUS, REVIEW_TARGETS, REVIEWER_ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file - donor reviews camps it donated at
// req.donor comes from loadDonor

// same shape for every "My reviews" card
const toReviewData = (feedback) => ({
  _id: feedback._id,
  campName: feedback.bloodBankId ? feedback.bloodBankId.bankName : "", // organiser
  campTitle: feedback.bloodCampId ? feedback.bloodCampId.title : "", // event
  campDate: feedback.bloodCampId ? feedback.bloodCampId.date : "",
  rating: feedback.rating,
  comment: feedback.comment,
  status: feedback.status,
  adminNote: feedback.adminNote,
  createdAt: feedback.createdAt,
})

class DonorCampReviewController {
  // ================= CAMPS I CAN REVIEW =================
  getReviewableCamps = async (req, res) => {
    // 1. my camp donations
    const registrations = await CampRegistration.find({
      donorUserId: req.user._id,
      status: CAMP_REG_STATUS.DONATED,
    })
      .populate("bloodCampId", "title date venue city")
      .populate("campId", "bankName")
      .sort({ donatedAt: -1 })

    // 2. donations already reviewed
    const reviewed = await Feedback.find({ patientId: req.user._id, targetType: REVIEW_TARGETS.CAMP }).select(
      "campRegistrationId",
    )
    const reviewedIds = reviewed.map((item) => (item.campRegistrationId ? item.campRegistrationId.toString() : ""))

    // 3. keep only the not-reviewed ones
    const camps = []
    for (const reg of registrations) {
      if (reviewedIds.includes(reg._id.toString())) continue
      camps.push({
        campRegistrationId: reg._id,
        campName: reg.campId ? reg.campId.bankName : "",
        campTitle: reg.bloodCampId ? reg.bloodCampId.title : "",
        date: reg.bloodCampId ? reg.bloodCampId.date : "",
        venue: reg.bloodCampId ? reg.bloodCampId.venue : "",
        city: reg.bloodCampId ? reg.bloodCampId.city : "",
        unitsDonated: reg.unitsDonated,
      })
    }

    return sendSuccess(res, STATUS.OK, "Camps to review fetched successfully.", { camps: camps })
  }

  // ================= CREATE =================
  createReview = async (req, res) => {
    const { campRegistrationId, rating, comment } = req.body

    // 1. must be MY donation at that camp
    const reg = await CampRegistration.findOne({
      _id: campRegistrationId,
      donorUserId: req.user._id,
      status: CAMP_REG_STATUS.DONATED,
    })
    if (!reg) {
      return sendError(res, STATUS.BAD_REQUEST, "You can review a camp only after you donated there.")
    }

    // 2. one review per donation
    const exists = await Feedback.findOne({ campRegistrationId: campRegistrationId })
    if (exists) {
      return sendError(res, STATUS.CONFLICT, "You already reviewed this camp.")
    }

    // 3. save as pending (admin approves later)
    const feedback = await Feedback.create({
      patientId: req.user._id, // reviewer user
      reviewerRole: REVIEWER_ROLES.DONOR,
      targetType: REVIEW_TARGETS.CAMP,
      bloodBankId: reg.campId, // camp organiser
      bloodCampId: reg.bloodCampId,
      campRegistrationId: reg._id,
      rating: rating,
      comment: comment,
    })
    await feedback.populate("bloodBankId", "bankName")
    await feedback.populate("bloodCampId", "title date")

    return sendSuccess(res, STATUS.CREATED, "Review submitted. It will show after admin approval.", {
      feedback: toReviewData(feedback),
    })
  }

  // ================= MY REVIEWS (all statuses, read-only) =================
  getMyReviews = async (req, res) => {
    const feedbacks = await Feedback.find({
      patientId: req.user._id,
      reviewerRole: REVIEWER_ROLES.DONOR,
      targetType: REVIEW_TARGETS.CAMP,
    })
      .populate("bloodBankId", "bankName")
      .populate("bloodCampId", "title date")
      .sort({ createdAt: -1 })

    return sendSuccess(res, STATUS.OK, "Reviews fetched successfully.", { feedbacks: feedbacks.map(toReviewData) })
  }
}

module.exports = new DonorCampReviewController()
