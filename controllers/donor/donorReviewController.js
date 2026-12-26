const Feedback = require("../../models/patient/Feedback")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, APPROVAL_STATUS, REVIEW_TARGETS } = require("../../utils/constants.utils.js")

const getMyReviews = async (req, res) => {
  try {
    const feedbacks = await Feedback.find({
      donorId: req.donor._id,
      targetType: REVIEW_TARGETS.DONOR,
      status: APPROVAL_STATUS.APPROVED,
    })
      .populate("patientId", "name")
      .sort({ reviewedOn: -1, createdAt: -1 })
      .lean()

    const reviews = feedbacks.map((feedback) => ({
      id: String(feedback._id),
      patientName: feedback.patientId ? feedback.patientId.name : "Patient",
      rating: feedback.rating,
      comment: feedback.comment,
      reviewedOn: feedback.reviewedOn || feedback.createdAt,
    }))

    return sendSuccess(res, STATUS.OK, "Donor reviews fetched successfully.", { reviews })
  } catch (error) {
    console.log("Error in getMyReviews - ", error)
    return sendError(res, STATUS.SERVER_ERROR, "Could not load donor reviews.")
  }
}

module.exports = { getMyReviews }
