// CHANGED: new file - helpers shared by the hospital and admin doctor controllers (were inside hospitalDoctorController)
const Doctor = require("../../models/doctor/Doctor")
const User = require("../../models/user/User")
const { ROLES, APPROVAL_STATUS } = require("../../utils/constants.utils.js")

// A doctor account a hospital can use: approved by admin, active, not blocked, not deleted
const VERIFIED_DOCTOR_USER = {
  role: ROLES.DOCTOR,
  approvalStatus: APPROVAL_STATUS.APPROVED,
  isActive: true,
  isBlocked: false,
  isDeleted: false,
}

// Approved links only. Old links have no status field, so "not pending and not rejected" also matches them
const APPROVED_LINK = { status: { $nin: [APPROVAL_STATUS.PENDING, APPROVAL_STATUS.REJECTED] } }

// What React gets for one doctor (Add doctor list)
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

// Doctor + link status (My doctors, Requests, admin Doctors tab)
const toLinkData = (link, doctor, user) => ({
  ...toDoctorData(doctor, user, link.reviewedOn || link.createdAt),
  linkId: link._id, // admin approve / reject use this id
  status: link.status,
  rejectReason: link.rejectReason || "",
  requestedOn: link.requestedOn || link.createdAt,
  reviewedOn: link.reviewedOn || null,
})

// doctorId -> { doctor, user } only when the doctor is verified
const findVerifiedDoctor = async (doctorId) => {
  const doctor = await Doctor.findById(doctorId)
  if (!doctor) return null

  const user = await User.findOne({ _id: doctor.userId, ...VERIFIED_DOCTOR_USER })
  if (!user) return null

  return { doctor, user }
}

// links -> rows for React (2 queries, not one per link)
// onlyVerified = true -> inactive / blocked doctors are hidden
const linksToRows = async (links, onlyVerified) => {
  const doctors = await Doctor.find({ _id: { $in: links.map((link) => link.doctorId) } })
  const userFilter = onlyVerified ? VERIFIED_DOCTOR_USER : { isDeleted: false }
  const users = await User.find({ _id: { $in: doctors.map((doctor) => doctor.userId) }, ...userFilter })

  return links
    .map((link) => {
      const doctor = doctors.find((item) => item._id.toString() === link.doctorId.toString())
      if (!doctor) return null

      const user = users.find((item) => item._id.toString() === doctor.userId.toString())
      if (!user) return null

      return toLinkData(link, doctor, user)
    })
    .filter(Boolean)
}

module.exports = {
  VERIFIED_DOCTOR_USER,
  APPROVED_LINK,
  toDoctorData,
  toLinkData,
  findVerifiedDoctor,
  linksToRows,
}
