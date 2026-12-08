const Feedback = require("../../models/patient/Feedback")
const { sendSuccess } = require("../../utils/response.utils.js")
const { STATUS, APPROVAL_STATUS, REVIEW_TARGETS } = require("../../utils/constants.utils.js")

// CHANGED: new file - hospital sees only its own admin-approved reviews (read-only)
// req.hospital comes from loadHospital
class HospitalReviewController {
  // ================= LIST + SUMMARY =================
  getHospitalReviews = async (req, res) => {
    const feedbacks = await Feedback.find({
      hospitalId: req.hospital._id,
      targetType: REVIEW_TARGETS.HOSPITAL,
      status: APPROVAL_STATUS.APPROVED,
    })
      .populate("patientId", "name")
      .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "name" } })
      .sort({ createdAt: -1 })

    const reviews = feedbacks.map((item) => ({
      _id: item._id,
      patientName: item.patientId ? item.patientId.name : "",
      doctorName: item.doctorId && item.doctorId.userId ? item.doctorId.userId.name : "",
      rating: item.rating,
      comment: item.comment,
      createdAt: item.createdAt,
    }))

    // average + count of each star
    const starCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    let total = 0
    for (const item of feedbacks) {
      starCounts[item.rating] = starCounts[item.rating] + 1
      total = total + item.rating
    }
    const averageRating = feedbacks.length > 0 ? Math.round((total / feedbacks.length) * 10) / 10 : 0

    return sendSuccess(res, STATUS.OK, "Reviews fetched successfully.", {
      reviews: reviews,
      summary: {
        averageRating: averageRating,
        totalReviews: feedbacks.length,
        starCounts: starCounts,
      },
    })
  }
}

module.exports = new HospitalReviewController()
