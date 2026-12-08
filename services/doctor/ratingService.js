const Feedback = require("../../models/patient/Feedback")
const Doctor = require("../../models/doctor/Doctor")
const { APPROVAL_STATUS, REVIEW_TARGETS } = require("../../utils/constants.utils.js") // CHANGED

// recount the doctor's rating from approved doctor reviews only
const updateDoctorRating = async (doctorId) => {
  const approved = await Feedback.find({
    doctorId: doctorId,
    targetType: { $ne: REVIEW_TARGETS.HOSPITAL }, // CHANGED: hospital reviews don't change the doctor's rating
    status: APPROVAL_STATUS.APPROVED,
  })

  let total = 0
  for (const review of approved) {
    total = total + review.rating
  }

  const average = approved.length > 0 ? Math.round((total / approved.length) * 10) / 10 : 0

  await Doctor.findByIdAndUpdate(doctorId, {
    averageRating: average,
    totalReviews: approved.length,
  })
}

module.exports = { updateDoctorRating }
