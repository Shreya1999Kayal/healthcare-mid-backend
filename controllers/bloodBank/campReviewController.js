const Feedback = require("../../models/patient/Feedback")
const CampCollection = require("../../models/bloodBank/CampCollection")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, COLLECTION_STATUS, REVIEW_TARGETS, REVIEWER_ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file - blood bank reviews camps whose handover it accepted
// req.bloodBank comes from loadBloodBank

const toReviewData = (feedback) => ({
  _id: feedback._id,
  campName: feedback.bloodBankId ? feedback.bloodBankId.bankName : "",
  campTitle: feedback.bloodCampId ? feedback.bloodCampId.title : "",
  campDate: feedback.bloodCampId ? feedback.bloodCampId.date : "",
  rating: feedback.rating,
  comment: feedback.comment,
  status: feedback.status,
  adminNote: feedback.adminNote,
  createdAt: feedback.createdAt,
})

class BankCampReviewController {
  // ================= HANDOVERS I CAN REVIEW =================
  getReviewableHandovers = async (req, res) => {
    // 1. handovers this bank accepted
    const collections = await CampCollection.find({
      bankId: req.bloodBank._id,
      status: COLLECTION_STATUS.ACCEPTED,
    })
      .populate("bloodCampId", "title date venue city")
      .populate("campId", "bankName")
      .sort({ acceptedAt: -1 })

    // 2. already reviewed
    const reviewed = await Feedback.find({
      reviewerBankId: req.bloodBank._id,
      targetType: REVIEW_TARGETS.CAMP,
    }).select("campCollectionId")
    const reviewedIds = reviewed.map((item) => (item.campCollectionId ? item.campCollectionId.toString() : ""))

    // 3. keep only the not-reviewed ones
    const handovers = []
    for (const item of collections) {
      if (reviewedIds.includes(item._id.toString())) continue
      handovers.push({
        campCollectionId: item._id,
        campName: item.campId ? item.campId.bankName : "",
        campTitle: item.bloodCampId ? item.bloodCampId.title : "",
        date: item.bloodCampId ? item.bloodCampId.date : "",
        venue: item.bloodCampId ? item.bloodCampId.venue : "",
        city: item.bloodCampId ? item.bloodCampId.city : "",
        totalUnits: item.totalUnits,
        acceptedAt: item.acceptedAt,
      })
    }

    return sendSuccess(res, STATUS.OK, "Handovers to review fetched successfully.", { handovers: handovers })
  }

  // ================= CREATE =================
  createReview = async (req, res) => {
    const { campCollectionId, rating, comment } = req.body

    // 1. must be a handover THIS bank accepted
    const collection = await CampCollection.findOne({
      _id: campCollectionId,
      bankId: req.bloodBank._id,
      status: COLLECTION_STATUS.ACCEPTED,
    })
    if (!collection) {
      return sendError(res, STATUS.BAD_REQUEST, "You can review a camp only after you accepted its handover.")
    }

    // 2. one review per handover
    const exists = await Feedback.findOne({ campCollectionId: campCollectionId })
    if (exists) {
      return sendError(res, STATUS.CONFLICT, "You already reviewed this camp.")
    }

    // 3. save as pending
    const feedback = await Feedback.create({
      patientId: req.user._id, // reviewer user (bank login)
      reviewerRole: REVIEWER_ROLES.BLOOD_BANK,
      reviewerBankId: req.bloodBank._id,
      targetType: REVIEW_TARGETS.CAMP,
      bloodBankId: collection.campId, // camp organiser
      bloodCampId: collection.bloodCampId,
      campCollectionId: collection._id,
      rating: rating,
      comment: comment,
    })
    await feedback.populate("bloodBankId", "bankName")
    await feedback.populate("bloodCampId", "title date")

    return sendSuccess(res, STATUS.CREATED, "Review submitted. It will show after admin approval.", {
      feedback: toReviewData(feedback),
    })
  }

  // ================= MY CAMP REVIEWS (read-only) =================
  getMyReviews = async (req, res) => {
    const feedbacks = await Feedback.find({
      reviewerBankId: req.bloodBank._id,
      targetType: REVIEW_TARGETS.CAMP,
    })
      .populate("bloodBankId", "bankName")
      .populate("bloodCampId", "title date")
      .sort({ createdAt: -1 })

    return sendSuccess(res, STATUS.OK, "Reviews fetched successfully.", { feedbacks: feedbacks.map(toReviewData) })
  }
}

module.exports = new BankCampReviewController()
