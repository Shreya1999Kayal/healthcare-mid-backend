// CHANGED: new file - admin approves / rejects a hospital's "add doctor" requests
// req.hospital + req.hospitalUser come from loadHospitalForAdmin (URL :userId)
const HospitalDoctor = require("../../models/hospital/HospitalDoctor")
const Doctor = require("../../models/doctor/Doctor")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, APPROVAL_STATUS, NOTIFICATION_TYPES } = require("../../utils/constants.utils.js")
const { createNotification } = require("../../services/common/notificationService")
const { findVerifiedDoctor, linksToRows } = require("../../services/hospital/hospitalDoctorService")

// Link of THIS hospital only
const findLink = (req) => HospitalDoctor.findOne({ _id: req.params.linkId, hospitalId: req.hospital._id })

// What React gets after approve / reject (React updates the row by linkId)
const toReviewData = (link) => ({
  linkId: link._id,
  status: link.status,
  rejectReason: link.rejectReason,
  reviewedOn: link.reviewedOn,
})

class AdminHospitalDoctorController {
  // ================= LIST (pending, approved, rejected) =================
  getHospitalDoctorLinks = async (req, res) => {
    const links = await HospitalDoctor.find({ hospitalId: req.hospital._id }).sort({ requestedOn: -1 })
    const doctors = await linksToRows(links, false)

    return sendSuccess(res, STATUS.OK, "Hospital doctors fetched successfully.", { doctors })
  }

  // ================= APPROVE =================
  approveHospitalDoctor = async (req, res) => {
    const link = await findLink(req)
    if (!link) {
      return sendError(res, STATUS.NOT_FOUND, "Request not found.")
    }
    if (link.status !== APPROVAL_STATUS.PENDING) {
      return sendError(res, STATUS.BAD_REQUEST, `This request is already ${link.status}.`)
    }

    // doctor may have been made inactive / deleted while waiting
    const found = await findVerifiedDoctor(link.doctorId)
    if (!found) {
      return sendError(res, STATUS.BAD_REQUEST, "This doctor is no longer verified or active, so it can't be approved.")
    }

    link.status = APPROVAL_STATUS.APPROVED
    link.rejectReason = ""
    link.reviewedOn = new Date()
    await link.save()

    await createNotification({
      userId: req.hospitalUser._id,
      role: ROLES.HOSPITAL,
      type: NOTIFICATION_TYPES.SYSTEM,
      message: `Admin approved ${found.user.name}. The doctor is now in your hospital.`,
      link: "doctors",
    })
    await createNotification({
      userId: found.user._id,
      role: ROLES.DOCTOR,
      type: NOTIFICATION_TYPES.SYSTEM,
      message: `You are now a doctor at ${req.hospital.hospitalName}.`,
      link: "chambers",
    })

    return sendSuccess(res, STATUS.OK, `${found.user.name} approved for ${req.hospital.hospitalName}.`, toReviewData(link))
  }

  // ================= REJECT =================
  rejectHospitalDoctor = async (req, res) => {
    const link = await findLink(req)
    if (!link) {
      return sendError(res, STATUS.NOT_FOUND, "Request not found.")
    }
    if (link.status !== APPROVAL_STATUS.PENDING) {
      return sendError(res, STATUS.BAD_REQUEST, `This request is already ${link.status}.`)
    }

    link.status = APPROVAL_STATUS.REJECTED
    link.rejectReason = req.body.reason // checked by rejectSchema
    link.reviewedOn = new Date()
    await link.save()

    await createNotification({
      userId: req.hospitalUser._id,
      role: ROLES.HOSPITAL,
      type: NOTIFICATION_TYPES.SYSTEM,
      message: `Admin rejected your doctor request: ${req.body.reason}`,
      link: "doctors",
    })

    // tell the doctor too (if the account still exists)
    const doctor = await Doctor.findById(link.doctorId).select("userId")
    if (doctor) {
      await createNotification({
        userId: doctor.userId,
        role: ROLES.DOCTOR,
        type: NOTIFICATION_TYPES.SYSTEM,
        message: `${req.hospital.hospitalName}'s request to add you was not approved.`,
        link: "dashboard",
      })
    }

    return sendSuccess(res, STATUS.OK, "Request rejected.", toReviewData(link))
  }
}

module.exports = new AdminHospitalDoctorController()
