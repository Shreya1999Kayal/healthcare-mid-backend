const HospitalDoctor = require("../../models/hospital/HospitalDoctor")
const Doctor = require("../../models/doctor/Doctor")
const User = require("../../models/user/User")
const Chamber = require("../../models/doctor/Chamber") // CHANGED
const Schedule = require("../../models/doctor/Schedule") // CHANGED
const SpecialSchedule = require("../../models/doctor/SpecialSchedule") // CHANGED
const Leave = require("../../models/doctor/Leave") // CHANGED
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, APPROVAL_STATUS, NOTIFICATION_TYPES, CHAMBER_TYPES } = require("../../utils/constants.utils.js") // CHANGED: CHAMBER_TYPES
const { countUpcomingBookings } = require("../../services/appointment/appointmentService") // CHANGED: block removal when booked
const { createNotification } = require("../../services/common/notificationService") // CHANGED: tell the doctor
// CHANGED: helpers moved to a service so the admin controller can use them too
const {
  VERIFIED_DOCTOR_USER,
  APPROVED_LINK,
  toDoctorData,
  toLinkData,
  findVerifiedDoctor,
  linksToRows,
} = require("../../services/hospital/hospitalDoctorService")

class HospitalDoctorController {
  // ================= MY DOCTORS (approved only) =================
  // CHANGED: only admin-approved links -> Appointments / Emergency / patient pages stay correct
  getHospitalDoctors = async (req, res) => {
    const links = await HospitalDoctor.find({ hospitalId: req.hospital._id, ...APPROVED_LINK }).sort({ createdAt: 1 })
    const doctors = await linksToRows(links, true)

    return sendSuccess(res, STATUS.OK, "Doctors fetched successfully.", { doctors })
  }

  // ================= REQUESTS (pending + rejected) =================
  // CHANGED: new - requests waiting for admin, and rejected ones with the reason
  getDoctorRequests = async (req, res) => {
    const links = await HospitalDoctor.find({
      hospitalId: req.hospital._id,
      status: { $in: [APPROVAL_STATUS.PENDING, APPROVAL_STATUS.REJECTED] },
    }).sort({ requestedOn: -1 })

    const requests = await linksToRows(links, false)

    return sendSuccess(res, STATUS.OK, "Doctor requests fetched successfully.", { requests })
  }

  // ================= VERIFIED DOCTORS (for "Add doctor") =================
  getVerifiedDoctors = async (req, res) => {
    const users = await User.find(VERIFIED_DOCTOR_USER).sort({ name: 1 })

    // CHANGED: leave out doctors that are pending or approved here; rejected ones show again (can resend)
    const links = await HospitalDoctor.find({
      hospitalId: req.hospital._id,
      status: { $ne: APPROVAL_STATUS.REJECTED },
    }).select("doctorId")

    const doctors = await Doctor.find({
      userId: { $in: users.map((user) => user._id) },
      _id: { $nin: links.map((link) => link.doctorId) },
    })

    const data = users
      .map((user) => {
        const doctor = doctors.find((item) => item.userId.toString() === user._id.toString())
        if (!doctor) return null
        return toDoctorData(doctor, user)
      })
      .filter(Boolean)

    return sendSuccess(res, STATUS.OK, "Verified doctors fetched successfully.", { doctors: data })
  }

  // ================= ADD = SEND REQUEST =================
  // CHANGED: saved as "pending"; the doctor joins only after admin approves
  addDoctor = async (req, res) => {
    const found = await findVerifiedDoctor(req.params.doctorId)
    if (!found) {
      return sendError(res, STATUS.NOT_FOUND, "Verified doctor not found.")
    }

    let link = await HospitalDoctor.findOne({ hospitalId: req.hospital._id, doctorId: found.doctor._id })

    // CHANGED: already waiting / already in the hospital
    if (link && link.status === APPROVAL_STATUS.PENDING) {
      return sendError(res, STATUS.CONFLICT, `Request for ${found.user.name} is already waiting for admin.`)
    }
    if (link && link.status === APPROVAL_STATUS.APPROVED) {
      return sendError(res, STATUS.CONFLICT, `${found.user.name} is already in your hospital.`)
    }

    if (link) {
      // CHANGED: rejected before -> resend on the same row
      link.status = APPROVAL_STATUS.PENDING
      link.rejectReason = ""
      link.requestedOn = new Date()
      link.reviewedOn = null
      await link.save()
    } else {
      link = await HospitalDoctor.create({
        hospitalId: req.hospital._id, // from logged in hospital, never from body
        doctorId: found.doctor._id,
        status: APPROVAL_STATUS.PENDING, // CHANGED
        requestedOn: new Date(),
      })
    }

    // CHANGED: tell the doctor (live through Socket.IO)
    await createNotification({
      userId: found.user._id,
      role: ROLES.DOCTOR,
      type: NOTIFICATION_TYPES.SYSTEM,
      message: `${req.hospital.hospitalName} added you as a doctor. Waiting for admin approval.`,
      link: "chambers",
    })

    return sendSuccess(res, STATUS.CREATED, `Request sent. ${found.user.name} joins after admin approval.`, {
      request: toLinkData(link, found.doctor, found.user),
    })
  }

  // ================= REMOVE / CANCEL REQUEST =================
  // CHANGED: one route for all 3: approved -> remove, pending -> cancel, rejected -> clear from the list
  removeDoctor = async (req, res) => {
    const link = await HospitalDoctor.findOne({ hospitalId: req.hospital._id, doctorId: req.params.doctorId })
    if (!link) {
      return sendError(res, STATUS.NOT_FOUND, "This doctor is not in your hospital.")
    }

    const oldStatus = link.status

    // CHANGED: check bookings BEFORE deleting anything
    let chamberIds = []
    if (oldStatus === APPROVAL_STATUS.APPROVED) {
      const chambers = await Chamber.find({
        doctorId: link.doctorId,
        hospitalId: req.hospital._id,
        chamberType: CHAMBER_TYPES.HOSPITAL,
      }).select("_id")
      chamberIds = chambers.map((chamber) => chamber._id)

      const bookings = await countUpcomingBookings(chamberIds)
      if (bookings > 0) {
        return sendError(
          res,
          STATUS.CONFLICT,
          `This doctor has ${bookings} upcoming booking(s) here. Ask the doctor to cancel or complete them first.`,
        )
      }
    }

    await link.deleteOne() // CHANGED: moved below the check

    // doctor left this hospital -> remove their chambers here
    if (oldStatus === APPROVAL_STATUS.APPROVED) {
      if (chamberIds.length > 0) {
        await Chamber.deleteMany({ _id: { $in: chamberIds } })
        await Schedule.deleteMany({ chamberId: { $in: chamberIds } })
        await SpecialSchedule.deleteMany({ chamberId: { $in: chamberIds } })
        await Leave.deleteMany({ chamberId: { $in: chamberIds } })
      }

      // tell the doctor
      const doctor = await Doctor.findById(link.doctorId).select("userId")
      if (doctor) {
        await createNotification({
          userId: doctor.userId,
          role: ROLES.DOCTOR,
          type: NOTIFICATION_TYPES.SYSTEM,
          message: `${req.hospital.hospitalName} removed you. Your chamber there was removed too.`,
          link: "chambers",
        })
      }
    }

    let message = "Doctor removed from your hospital."
    if (oldStatus === APPROVAL_STATUS.PENDING) message = "Request cancelled."
    if (oldStatus === APPROVAL_STATUS.REJECTED) message = "Request removed."

    return sendSuccess(res, STATUS.OK, message, { id: link.doctorId })
  }
}

module.exports = new HospitalDoctorController()
