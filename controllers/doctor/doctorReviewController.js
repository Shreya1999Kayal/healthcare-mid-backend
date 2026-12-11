const Feedback = require("../../models/patient/Feedback")
const { sendSuccess } = require("../../utils/response.utils.js")
const { STATUS, APPROVAL_STATUS, REVIEW_TARGETS } = require("../../utils/constants.utils.js")

// CHANGED: new file, same as hospitalReviewController
// doctor sees only his own admin-approved reviews (read-only)
// req.doctor comes from loadDoctor
class DoctorReviewController {
  // ================= LIST =================
  getDoctorReviews = async (req, res) => {
    const feedbacks = await Feedback.find({
      doctorId: req.doctor._id,
      targetType: { $ne: REVIEW_TARGETS.HOSPITAL }, // CHANGED: old reviews have no targetType = doctor review
      status: APPROVAL_STATUS.APPROVED, // CHANGED: pending / rejected never reach the doctor
    })
      .populate("patientId", "name")
      // CHANGED: Feedback has no chamberId, so take it from the appointment
      .populate({
        path: "appointmentId",
        select: "chamberId",
        populate: {
          path: "chamberId",
          select: "chamberType clinicName hospitalId",
          populate: { path: "hospitalId", select: "hospitalName" },
        },
      })
      .sort({ createdAt: -1 })

    // CHANGED: same field names as DoctorReview in React
    const reviews = feedbacks.map((item) => {
      const appointment = item.appointmentId
      const chamber = appointment ? appointment.chamberId : null

      let chamberName = "Chamber"
      if (chamber && chamber.hospitalId) {
        chamberName = chamber.hospitalId.hospitalName // hospital chamber
      } else if (chamber && chamber.clinicName) {
        chamberName = chamber.clinicName // own clinic
      }

      return {
        id: String(item._id),
        patient: item.patientId ? item.patientId.name : "Patient",
        chamberId: chamber ? String(chamber._id) : "",
        chamberName: chamberName,
        rating: item.rating,
        comment: item.comment,
        date: item.createdAt.toISOString().slice(0, 10), // CHANGED: "yyyy-mm-dd" for formatIsoDate
      }
    })

    return sendSuccess(res, STATUS.OK, "Reviews fetched successfully.", { reviews: reviews })
  }
}

module.exports = new DoctorReviewController()
