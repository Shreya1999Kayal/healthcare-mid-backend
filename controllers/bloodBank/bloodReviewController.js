const Feedback = require("../../models/patient/Feedback")
const { sendSuccess } = require("../../utils/response.utils.js")
const {
  STATUS,
  ROLES, // CHANGED
  APPROVAL_STATUS,
  REVIEW_TARGETS,
  REVIEWER_ROLES, // CHANGED
} = require("../../utils/constants.utils.js")

// blood bank / camp sees only its own admin-approved reviews (read-only)
// req.bloodBank comes from loadBloodBank
class BloodReviewController {
  // CHANGED: average + star counts moved here (bank and camp both use it)
  buildSummary = (feedbacks) => {
    const starCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    let total = 0
    for (const item of feedbacks) {
      starCounts[item.rating] = starCounts[item.rating] + 1
      total = total + item.rating
    }
    const averageRating = feedbacks.length > 0 ? Math.round((total / feedbacks.length) * 10) / 10 : 0
    return { averageRating: averageRating, totalReviews: feedbacks.length, starCounts: starCounts }
  }

  // ================= LIST + SUMMARY =================
  getBloodBankReviews = async (req, res) => {
    // CHANGED: camp login -> camp reviews
    if (req.user.role === ROLES.CAMP) {
      return this.getCampReviews(req, res)
    }

    // blood bank login: same as before
    const feedbacks = await Feedback.find({
      bloodBankId: req.bloodBank._id,
      targetType: REVIEW_TARGETS.BLOOD_BANK,
      status: APPROVAL_STATUS.APPROVED,
    })
      .populate("patientId", "name")
      .populate("bloodRequestId", "group units")
      .sort({ createdAt: -1 })

    const reviews = feedbacks.map((item) => ({
      _id: item._id,
      patientName: item.patientId ? item.patientId.name : "Patient",
      group: item.bloodRequestId ? item.bloodRequestId.group : "",
      units: item.bloodRequestId ? item.bloodRequestId.units : 0,
      rating: item.rating,
      comment: item.comment,
      createdAt: item.createdAt,
    }))

    return sendSuccess(res, STATUS.OK, "Reviews fetched successfully.", {
      targetType: REVIEW_TARGETS.BLOOD_BANK, // CHANGED: lets React know which card to show
      reviews: reviews,
      summary: this.buildSummary(feedbacks), // CHANGED
    })
  }

  // ================= CAMP: APPROVED REVIEWS FROM DONORS + BANKS =================
  // CHANGED: new
  getCampReviews = async (req, res) => {
    const feedbacks = await Feedback.find({
      bloodBankId: req.bloodBank._id, // this camp organiser
      targetType: REVIEW_TARGETS.CAMP,
      status: APPROVAL_STATUS.APPROVED,
    })
      .populate("patientId", "name") // donor name
      .populate("reviewerBankId", "bankName") // bank name
      .populate("bloodCampId", "title date") // camp event
      .sort({ createdAt: -1 })

    const reviews = feedbacks.map((item) => {
      const isBank = item.reviewerRole === REVIEWER_ROLES.BLOOD_BANK
      let reviewerName = "Donor"
      if (isBank) {
        reviewerName = item.reviewerBankId ? item.reviewerBankId.bankName : "Blood bank"
      } else if (item.patientId) {
        reviewerName = item.patientId.name
      }

      return {
        _id: item._id,
        reviewerName: reviewerName,
        reviewerRole: item.reviewerRole, // "donor" or "bloodBank"
        campTitle: item.bloodCampId ? item.bloodCampId.title : "",
        campDate: item.bloodCampId ? item.bloodCampId.date : "",
        rating: item.rating,
        comment: item.comment,
        createdAt: item.createdAt,
      }
    })

    return sendSuccess(res, STATUS.OK, "Reviews fetched successfully.", {
      targetType: REVIEW_TARGETS.CAMP,
      reviews: reviews,
      summary: this.buildSummary(feedbacks),
    })
  }
}

module.exports = new BloodReviewController()
