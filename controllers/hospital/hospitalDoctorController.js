const HospitalDoctor = require("../../models/hospital/HospitalDoctor")
const Doctor = require("../../models/doctor/Doctor")
const User = require("../../models/user/User")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, APPROVAL_STATUS } = require("../../utils/constants.utils.js")

// CHANGED: new file, same flow as staffController

// A doctor account a hospital can use: approved by admin, active, not blocked, not deleted
const VERIFIED_DOCTOR_USER = {
  role: ROLES.DOCTOR,
  approvalStatus: APPROVAL_STATUS.APPROVED,
  isActive: true,
  isBlocked: false,
  isDeleted: false,
}

// What React gets for one doctor
const toDoctorData = (doctor, user, addedOn = null) => ({
  id: doctor._id, // add / remove use this id
  userId: user._id,
  name: user.name,
  email: user.email,
  phone: doctor.phone,
  doctorCode: doctor.doctorCode,
  specialisation: doctor.specialisation,
  qualification: doctor.qualification,
  experience: doctor.experience,
  photo: doctor.profilePhoto?.url || "",
  inPersonFee: doctor.inPersonFee,
  onlineFee: doctor.onlineFee,
  addedOn,
})

// doctorId -> { doctor, user } only when the doctor is verified
const findVerifiedDoctor = async (doctorId) => {
  const doctor = await Doctor.findById(doctorId)
  if (!doctor) return null

  const user = await User.findOne({ _id: doctor.userId, ...VERIFIED_DOCTOR_USER })
  if (!user) return null

  return { doctor, user }
}

class HospitalDoctorController {
  // ================= MY DOCTORS =================
  getHospitalDoctors = async (req, res) => {
    const links = await HospitalDoctor.find({ hospitalId: req.hospital._id }).sort({ createdAt: 1 })
    const doctors = await Doctor.find({ _id: { $in: links.map((link) => link.doctorId) } })
    const users = await User.find({ _id: { $in: doctors.map((doctor) => doctor.userId) }, ...VERIFIED_DOCTOR_USER })

    const data = links
      .map((link) => {
        const doctor = doctors.find((item) => item._id.toString() === link.doctorId.toString())
        if (!doctor) return null

        // inactive doctor is hidden; shows again when admin makes it active
        const user = users.find((item) => item._id.toString() === doctor.userId.toString())
        if (!user) return null

        return toDoctorData(doctor, user, link.createdAt)
      })
      .filter(Boolean)

    return sendSuccess(res, STATUS.OK, "Doctors fetched successfully.", { doctors: data })
  }

  // ================= VERIFIED DOCTORS (for "Add doctor") =================
  getVerifiedDoctors = async (req, res) => {
    const users = await User.find(VERIFIED_DOCTOR_USER).sort({ name: 1 })
    const links = await HospitalDoctor.find({ hospitalId: req.hospital._id }).select("doctorId")

    // leave out doctors already in this hospital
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

  // ================= ADD =================
  addDoctor = async (req, res) => {
    const found = await findVerifiedDoctor(req.params.doctorId)
    if (!found) {
      return sendError(res, STATUS.NOT_FOUND, "Verified doctor not found.")
    }

    const already = await HospitalDoctor.findOne({ hospitalId: req.hospital._id, doctorId: found.doctor._id })
    if (already) {
      return sendError(res, STATUS.CONFLICT, `${found.user.name} is already in your hospital.`)
    }

    const link = await HospitalDoctor.create({
      hospitalId: req.hospital._id, // from logged in hospital, never from body
      doctorId: found.doctor._id,
    })

    return sendSuccess(res, STATUS.CREATED, `${found.user.name} added to your hospital.`, {
      doctor: toDoctorData(found.doctor, found.user, link.createdAt),
    })
  }

  // ================= REMOVE =================
  // removes only the link; the doctor account stays
  removeDoctor = async (req, res) => {
    const link = await HospitalDoctor.findOne({ hospitalId: req.hospital._id, doctorId: req.params.doctorId })
    if (!link) {
      return sendError(res, STATUS.NOT_FOUND, "This doctor is not in your hospital.")
    }

    await link.deleteOne()

    return sendSuccess(res, STATUS.OK, "Doctor removed from your hospital.", { id: link.doctorId })
  }
}

module.exports = new HospitalDoctorController()
