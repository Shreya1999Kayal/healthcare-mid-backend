const mongoose = require("mongoose")
const Feedback = require("../../models/patient/Feedback")
const Hospital = require("../../models/hospital/Hospital")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const {
  STATUS,
  APPROVAL_STATUS,
  ROLES,
  NOTIFICATION_TYPES,
  REVIEW_TARGETS,
  REVIEWER_ROLES, // CHANGED
} = require("../../utils/constants.utils.js")
const { createNotification } = require("../../services/common/notificationService")
const { updateDoctorRating } = require("../../services/doctor/ratingService")
const User = require("../../models/user/User")
const Doctor = require("../../models/doctor/Doctor")
const BloodBank = require("../../models/bloodBank/BloodBank")
const Donor = require("../../models/donor/Donor")

// CHANGED: every type that is NOT a doctor review (old rows with no targetType = doctor)
const NOT_DOCTOR_TYPES = [REVIEW_TARGETS.HOSPITAL, REVIEW_TARGETS.BLOOD_BANK, REVIEW_TARGETS.CAMP, REVIEW_TARGETS.DONOR]

class AdminFeedbackController {
  // ================= LIST (?status=pending &targetType=camp &search=kind) =================
  getFeedbacks = async (req, res) => {
    const { status, targetType, search } = req.query
    const filter = {}

    if (Object.values(APPROVAL_STATUS).includes(status)) {
      filter.status = status
    }

    // CHANGED: camp added
    if (targetType === REVIEW_TARGETS.HOSPITAL) {
      filter.targetType = REVIEW_TARGETS.HOSPITAL
    } else if (targetType === REVIEW_TARGETS.BLOOD_BANK) {
      filter.targetType = REVIEW_TARGETS.BLOOD_BANK
    } else if (targetType === REVIEW_TARGETS.CAMP) {
      filter.targetType = REVIEW_TARGETS.CAMP // CHANGED
    } else if (targetType === REVIEW_TARGETS.DONOR) {
      filter.targetType = REVIEW_TARGETS.DONOR
    } else if (targetType === REVIEW_TARGETS.DOCTOR) {
      filter.targetType = { $nin: NOT_DOCTOR_TYPES } // CHANGED: camp excluded too
    }

    if (search && search.trim()) {
      const text = search.trim()
      const users = await User.find({ name: { $regex: text, $options: "i" } }).select("_id")
      const userIds = users.map((user) => user._id)
      const doctors = await Doctor.find({ userId: { $in: userIds } }).select("_id")
      const hospitals = await Hospital.find({ hospitalName: { $regex: text, $options: "i" } }).select("_id")
      const banks = await BloodBank.find({ bankName: { $regex: text, $options: "i" } }).select("_id")
      const donors = await Donor.find({ fullName: { $regex: text, $options: "i" } }).select("_id")
      const bankIds = banks.map((bank) => bank._id)

      filter.$or = [
        { comment: { $regex: text, $options: "i" } },
        { patientId: { $in: userIds } }, // patient or donor name
        {
          targetType: { $nin: NOT_DOCTOR_TYPES }, // CHANGED
          doctorId: { $in: doctors.map((doctor) => doctor._id) },
        },
        { hospitalId: { $in: hospitals.map((hospital) => hospital._id) } },
        { bloodBankId: { $in: bankIds } }, // bank or camp organiser being reviewed
        { donorId: { $in: donors.map((donor) => donor._id) } },
        { reviewerBankId: { $in: bankIds } }, // CHANGED: bank that wrote a camp review
      ]
    }

    const feedbacks = await Feedback.find(filter)
      .populate("patientId", "name")
      .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "name" } })
      .populate("hospitalId", "hospitalName")
      .populate("bloodBankId", "bankName")
      .populate("donorId", "fullName")
      .populate("reviewerBankId", "bankName") // CHANGED: bank reviewer name
      .populate("bloodCampId", "title") // CHANGED: camp event title
      .sort({ createdAt: -1 })

    const toDay = (date) => (date ? date.toISOString().slice(0, 10) : "")

    const list = feedbacks.map((item) => {
      const type = item.targetType || REVIEW_TARGETS.DOCTOR
      let targetName = "Removed"
      let targetId = ""

      if (type === REVIEW_TARGETS.HOSPITAL && item.hospitalId) {
        targetName = item.hospitalId.hospitalName
        targetId = item.hospitalId._id.toString()
      } else if (type === REVIEW_TARGETS.BLOOD_BANK && item.bloodBankId) {
        targetName = item.bloodBankId.bankName
        targetId = item.bloodBankId._id.toString()
      } else if (type === REVIEW_TARGETS.CAMP && item.bloodBankId) {
        // CHANGED: "Organiser name - Camp title"
        const campTitle = item.bloodCampId ? " - " + item.bloodCampId.title : ""
        targetName = item.bloodBankId.bankName + campTitle
        targetId = item.bloodBankId._id.toString()
      } else if (type === REVIEW_TARGETS.DONOR && item.donorId) {
        targetName = item.donorId.fullName || "Donor"
        targetId = item.donorId._id.toString()
      } else if (type === REVIEW_TARGETS.DOCTOR && item.doctorId) {
        targetName = item.doctorId.userId ? "Dr. " + item.doctorId.userId.name : "Removed"
        targetId = item.doctorId._id.toString()
      }

      // CHANGED: reviewer = bank name for bank reviews, else user name (patient / donor)
      const authorRole = item.reviewerRole || REVIEWER_ROLES.PATIENT
      let author = item.patientId ? item.patientId.name : "Deleted user"
      if (authorRole === REVIEWER_ROLES.BLOOD_BANK) {
        author = item.reviewerBankId ? item.reviewerBankId.bankName : "Deleted blood bank"
      }

      return {
        id: item._id.toString(),
        author: author, // CHANGED
        authorRole: authorRole, // CHANGED: patient / donor / bloodBank
        target: type,
        targetId,
        targetName,
        rating: item.rating,
        comment: item.comment,
        postedOn: toDay(item.createdAt),
        status: item.status,
        reviewedOn: toDay(item.reviewedOn),
        adminRemarks: item.adminNote,
      }
    })

    const countOf = (value) => Feedback.countDocuments({ status: value })
    const stats = {
      pending: await countOf(APPROVAL_STATUS.PENDING),
      approved: await countOf(APPROVAL_STATUS.APPROVED),
      rejected: await countOf(APPROVAL_STATUS.REJECTED),
    }

    return sendSuccess(res, STATUS.OK, "Reviews fetched successfully.", { feedbacks: list, stats })
  }

  // ================= APPROVE / REJECT =================
  moderateFeedback = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, STATUS.NOT_FOUND, "Review not found.")
    }

    const feedback = await Feedback.findById(req.params.id)
    if (!feedback) {
      return sendError(res, STATUS.NOT_FOUND, "Review not found.")
    }

    if (feedback.status !== APPROVAL_STATUS.PENDING) {
      return sendError(res, STATUS.BAD_REQUEST, "This review is already " + feedback.status + ".")
    }

    feedback.status = req.body.status
    feedback.adminNote = req.body.adminNote
    feedback.reviewedOn = new Date()
    await feedback.save()

    // CHANGED: camp reviews skip the doctor rating too
    const isDoctorReview = !NOT_DOCTOR_TYPES.includes(feedback.targetType)
    if (isDoctorReview) {
      await updateDoctorRating(feedback.doctorId)
    }

    // CHANGED: notify the reviewer with their own role (patient / donor / bloodBank - same values as ROLES)
    const noteText =
      feedback.status === APPROVAL_STATUS.REJECTED && feedback.adminNote ? ` Reason: ${feedback.adminNote}` : ""
    await createNotification({
      userId: feedback.patientId,
      role: feedback.reviewerRole || ROLES.PATIENT, // CHANGED
      type: NOTIFICATION_TYPES.REVIEW,
      message: `Your review was ${feedback.status} by admin.${noteText}`,
      link: "reviews",
    })

    // CHANGED: approved doctor review -> notify the doctor (other roles already get this)
    if (isDoctorReview && feedback.status === APPROVAL_STATUS.APPROVED) {
      const doctor = await Doctor.findById(feedback.doctorId)
      if (doctor) {
        await createNotification({
          userId: doctor.userId,
          role: ROLES.DOCTOR,
          type: NOTIFICATION_TYPES.REVIEW,
          message: `New ${feedback.rating}-star review published on your profile.`,
          link: "reviews",
        })
      }
    }

    if (feedback.targetType === REVIEW_TARGETS.HOSPITAL && feedback.status === APPROVAL_STATUS.APPROVED) {
      const hospital = await Hospital.findById(feedback.hospitalId)
      if (hospital) {
        await createNotification({
          userId: hospital.userId,
          role: ROLES.HOSPITAL,
          type: NOTIFICATION_TYPES.REVIEW,
          message: `New ${feedback.rating}-star review published on your hospital.`,
          link: "reviews",
        })
      }
    }

    if (feedback.targetType === REVIEW_TARGETS.BLOOD_BANK && feedback.status === APPROVAL_STATUS.APPROVED) {
      const bank = await BloodBank.findById(feedback.bloodBankId)
      const bankUser = bank ? await User.findById(bank.userId).select("role") : null
      if (bankUser) {
        await createNotification({
          userId: bankUser._id,
          role: bankUser.role,
          type: NOTIFICATION_TYPES.REVIEW,
          message: `New ${feedback.rating}-star review published on your blood bank.`,
          link: "reviews",
        })
      }
    }

    // CHANGED: approved camp review -> notify the camp organiser
    if (feedback.targetType === REVIEW_TARGETS.CAMP && feedback.status === APPROVAL_STATUS.APPROVED) {
      const camp = await BloodBank.findById(feedback.bloodBankId)
      if (camp) {
        const from = feedback.reviewerRole === REVIEWER_ROLES.BLOOD_BANK ? "a blood bank" : "a donor"
        await createNotification({
          userId: camp.userId,
          role: ROLES.CAMP,
          type: NOTIFICATION_TYPES.REVIEW,
          message: `New ${feedback.rating}-star review from ${from} published on your camp.`,
          link: "reviews",
        })
      }
    }

    if (feedback.targetType === REVIEW_TARGETS.DONOR && feedback.status === APPROVAL_STATUS.APPROVED) {
      const donor = await Donor.findById(feedback.donorId)
      if (donor) {
        await createNotification({
          userId: donor.userId,
          role: ROLES.DONOR,
          type: NOTIFICATION_TYPES.REVIEW,
          message: `A patient review for your donation was approved.`,
          link: "reviews",
        })
      }
    }

    return sendSuccess(res, STATUS.OK, "Review " + feedback.status + " successfully.", {
      feedback: { _id: feedback._id, status: feedback.status, adminNote: feedback.adminNote },
    })
  }
}

module.exports = new AdminFeedbackController()
