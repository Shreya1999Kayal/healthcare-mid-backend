const Doctor = require("../../models/doctor/Doctor")
const User = require("../../models/user/User")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, APPROVAL_STATUS, NOT_SUBMITTED } = require("../../utils/constants.utils.js")
const fileUploadService = require("../../services/common/fileUploadService")
const authService = require("../../services/user/authService") // CHANGED: to remove the refresh token after password change

// Same shape as DoctorApplication in React
const getVerificationData = (doctor, user) => {
  return {
    status: user.approvalStatus,
    submittedOn: doctor.submittedOn,
    reviewedOn: doctor.reviewedOn,
    adminRemarks: user.rejectionReason, // reason shown when rejected
    details: {
      doctorCode: doctor.doctorCode,
      registrationNo: doctor.registrationNo,
      medicalCouncil: doctor.medicalCouncil,
      specialisation: doctor.specialisation,
      qualification: doctor.qualification,
      medicalCollege: doctor.medicalCollege,
      passoutYear: doctor.passoutYear,
      experience: doctor.experience,
      currentHospital: doctor.currentHospital,
      phone: doctor.phone,
      gender: doctor.gender,
      dateOfBirth: doctor.dateOfBirth,
      bloodGroup: doctor.bloodGroup,
      idProofType: doctor.idProofType,
      address: doctor.address,
    },
    documents: doctor.documents,
  }
}

// Same keys as React; required ones must exist before sending
const DOCUMENT_KEYS = ["registrationCertificate", "identityProof", "experienceCertificate"]
const REQUIRED_DOCUMENTS = { registrationCertificate: "Doctor certificate", identityProof: "Identity proof" }

// First required document that is neither saved nor in this request
const getMissingDocument = (files, savedDocuments) => {
  const key = Object.keys(REQUIRED_DOCUMENTS).find((name) => !files?.[name]?.[0] && !savedDocuments?.[name]?.url)
  return key ? REQUIRED_DOCUMENTS[key] : ""
}

// Every sent file -> Cloudinary -> { fileName, url, publicId, uploadedOn }
const uploadDocuments = async (files, userId) => {
  const documents = {}
  for (const key of DOCUMENT_KEYS) {
    const file = files?.[key]?.[0]
    if (!file) continue
    const { url, publicId } = await fileUploadService.uploadFile(file, `seva/doctors/${userId}`)
    documents[key] = { fileName: file.originalname, url, publicId, uploadedOn: new Date() }
  }
  return documents
}

// CHANGED: same shape as DoctorProfileDetails in React
// name/email from User, verified fields from the Application (read-only here)
const getProfileData = (doctor, user) => {
  return {
    name: user.name,
    email: user.email,
    phone: doctor.phone,
    photo: doctor.profilePhoto?.url || "",
    speciality: doctor.specialisation,
    registrationNo: doctor.registrationNo,
    experience: doctor.experience,
    qualifications: [`${doctor.qualification}, ${doctor.medicalCollege} (${doctor.passoutYear})`],

    // editable profile fields
    subSpeciality: doctor.subSpeciality,
    bio: doctor.bio,
    languages: doctor.languages,
    inPersonFee: doctor.inPersonFee,
    onlineFee: doctor.onlineFee,
    consultationType: doctor.consultationType,
    expertise: doctor.expertise,
    awards: doctor.awards,
    certifications: doctor.certifications,

    // CHANGED: real rating, already saved when admin approves a review
    rating: doctor.averageRating,
    reviewsCount: doctor.totalReviews,
  }
}

// CHANGED: same shape as DoctorSettings in React
const getSettingsData = (doctor) => {
  return {
    emailNotifications: doctor.settings.emailNotifications,
    smsNotifications: doctor.settings.smsNotifications,
    appointmentReminders: doctor.settings.appointmentReminders,
    acceptNewPatients: doctor.settings.acceptNewPatients,
    slotDuration: doctor.settings.slotDuration,
    showPhone: doctor.settings.showPhone,
    showEmail: doctor.settings.showEmail,
    language: doctor.settings.language,
  }
}

class DoctorController {
  // ================= GET APPLICATION =================
  getVerification = async (req, res) => {
    const doctor = await Doctor.findOne({ userId: req.user._id })

    // No record yet -> React shows the empty form
    if (!doctor) {
      return sendSuccess(res, STATUS.OK, "Application not submitted yet.", {
        verification: { status: NOT_SUBMITTED },
      })
    }

    return sendSuccess(res, STATUS.OK, "Application fetched successfully.", {
      verification: getVerificationData(doctor, req.user),
    })
  }

  // ================= SUBMIT APPLICATION (first time) =================
  submitVerification = async (req, res) => {
    const exists = await Doctor.findOne({ userId: req.user._id })
    if (exists) {
      return sendError(res, STATUS.CONFLICT, "Application already submitted.")
    }

    // Doctor ID and registration number must not belong to another doctor
    const duplicate = await Doctor.findOne({
      $or: [{ doctorCode: req.body.doctorCode }, { registrationNo: req.body.registrationNo }],
    })
    if (duplicate) {
      return sendError(res, STATUS.CONFLICT, "Doctor ID or registration number is already used.")
    }

    const missing = getMissingDocument(req.files, null)
    if (missing) {
      return sendError(res, STATUS.BAD_REQUEST, `${missing} is required.`)
    }

    const documents = await uploadDocuments(req.files, req.user._id)

    const doctor = await Doctor.create({
      ...req.body,
      documents,
      userId: req.user._id,
      submittedOn: new Date(),
    })

    // findByIdAndUpdate, because req.user has no password selected and .save() could fail
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { approvalStatus: APPROVAL_STATUS.PENDING, rejectionReason: "" },
      { new: true },
    )

    return sendSuccess(res, STATUS.CREATED, "Application submitted. Please wait for admin approval.", {
      verification: getVerificationData(doctor, user),
    })
  }

  // ================= UPDATE APPLICATION (only after rejection) =================
  updateVerification = async (req, res) => {
    const doctor = await Doctor.findOne({ userId: req.user._id })
    if (!doctor) {
      return sendError(res, STATUS.NOT_FOUND, "Please submit your application first.")
    }

    if (req.user.approvalStatus !== APPROVAL_STATUS.REJECTED) {
      return sendError(res, STATUS.FORBIDDEN, "You can edit the application only after it is rejected.", {
        approvalStatus: req.user.approvalStatus,
      })
    }

    // Doctor ID / registration number must not belong to ANOTHER doctor
    const duplicate = await Doctor.findOne({
      _id: { $ne: doctor._id },
      $or: [{ doctorCode: req.body.doctorCode }, { registrationNo: req.body.registrationNo }],
    })
    if (duplicate) {
      return sendError(res, STATUS.CONFLICT, "Doctor ID or registration number is already used.")
    }

    // A required PDF must be saved already or sent now
    const missing = getMissingDocument(req.files, doctor.documents)
    if (missing) {
      return sendError(res, STATUS.BAD_REQUEST, `${missing} is required.`)
    }

    const newDocuments = await uploadDocuments(req.files, req.user._id)
    const oldPublicIds = [] // replaced files, removed from Cloudinary after saving

    doctor.set(req.body) // copies the new form values
    for (const key of Object.keys(newDocuments)) {
      if (doctor.documents[key]?.publicId) oldPublicIds.push(doctor.documents[key].publicId)
      doctor.set(`documents.${key}`, newDocuments[key])
    }
    doctor.submittedOn = new Date()
    doctor.reviewedOn = null
    await doctor.save()

    // Delete the old PDFs only after the new ones are saved
    for (const publicId of oldPublicIds) {
      await fileUploadService.deleteFile(publicId)
    }

    // Sent again -> back to pending, old reason cleared
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { approvalStatus: APPROVAL_STATUS.PENDING, rejectionReason: "" },
      { new: true },
    )

    return sendSuccess(res, STATUS.OK, "Application sent again. Please wait for admin approval.", {
      verification: getVerificationData(doctor, user),
    })
  }

  // ================= GET PROFILE =================  // CHANGED
  getProfile = async (req, res) => {
    const doctor = await Doctor.findOne({ userId: req.user._id })
    if (!doctor) {
      return sendError(res, STATUS.NOT_FOUND, "Doctor profile not found.")
    }

    return sendSuccess(res, STATUS.OK, "Profile fetched successfully.", {
      profile: getProfileData(doctor, req.user),
    })
  }

  // ================= UPDATE PROFILE (text fields) =================  // CHANGED
  updateProfile = async (req, res) => {
    const doctor = await Doctor.findOne({ userId: req.user._id })
    if (!doctor) {
      return sendError(res, STATUS.NOT_FOUND, "Doctor profile not found.")
    }

    doctor.set(req.body) // only profile fields reach here (validator strips the rest)
    await doctor.save()

    return sendSuccess(res, STATUS.OK, "Profile updated successfully.", {
      profile: getProfileData(doctor, req.user),
    })
  }

  // ================= UPLOAD / CHANGE PHOTO =================  // CHANGED
  updateProfilePhoto = async (req, res) => {
    if (!req.file) {
      return sendError(res, STATUS.BAD_REQUEST, "Please choose a photo.")
    }

    const doctor = await Doctor.findOne({ userId: req.user._id })
    if (!doctor) {
      return sendError(res, STATUS.NOT_FOUND, "Doctor profile not found.")
    }

    const oldPublicId = doctor.profilePhoto?.publicId // removed after the new one is saved

    const { url, publicId } = await fileUploadService.uploadFile(req.file, `seva/doctors/${req.user._id}/photo`)
    doctor.profilePhoto = { fileName: req.file.originalname, url, publicId, uploadedOn: new Date() }
    await doctor.save()

    await fileUploadService.deleteFile(oldPublicId)

    return sendSuccess(res, STATUS.OK, "Profile photo updated successfully.", {
      profile: getProfileData(doctor, req.user),
    })
  }

  // ================= DELETE PHOTO =================  // CHANGED
  deleteProfilePhoto = async (req, res) => {
    const doctor = await Doctor.findOne({ userId: req.user._id })
    if (!doctor) {
      return sendError(res, STATUS.NOT_FOUND, "Doctor profile not found.")
    }

    if (!doctor.profilePhoto?.url) {
      return sendError(res, STATUS.BAD_REQUEST, "No profile photo to delete.")
    }

    await fileUploadService.deleteFile(doctor.profilePhoto.publicId)
    doctor.profilePhoto = {} // back to the empty default
    await doctor.save()

    return sendSuccess(res, STATUS.OK, "Profile photo deleted successfully.", {
      profile: getProfileData(doctor, req.user),
    })
  }

  // ================= CHANGE PASSWORD =================  // CHANGED
  changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body

    // req.user has no password, so read the user again with the password
    const user = await User.findById(req.user._id).select("+password")
    if (!user) {
      return sendError(res, STATUS.NOT_FOUND, "Account not found.")
    }

    const isPasswordCorrect = await user.comparePassword(currentPassword)
    if (!isPasswordCorrect) {
      return sendError(res, STATUS.BAD_REQUEST, "Current password is incorrect.")
    }

    user.password = newPassword // pre("save") hashes it
    user.tokenVersion = user.tokenVersion + 1 // all old access tokens stop working
    await user.save()

    await authService.deleteRefreshToken(user._id) // log out everywhere (same as reset password)

    return sendSuccess(res, STATUS.OK, "Password changed successfully. Please login again.")
  }

  // ================= GET SETTINGS =================  // CHANGED
  getSettings = async (req, res) => {
    const doctor = await Doctor.findOne({ userId: req.user._id })
    if (!doctor) {
      return sendError(res, STATUS.NOT_FOUND, "Doctor profile not found.")
    }

    // never saved before -> model defaults are returned
    return sendSuccess(res, STATUS.OK, "Settings fetched successfully.", {
      settings: getSettingsData(doctor),
    })
  }

  // ================= UPDATE SETTINGS =================  // CHANGED
  updateSettings = async (req, res) => {
    const doctor = await Doctor.findOne({ userId: req.user._id })
    if (!doctor) {
      return sendError(res, STATUS.NOT_FOUND, "Doctor profile not found.")
    }

    // set one key at a time, so the settings that were not sent stay the same
    for (const key of Object.keys(req.body)) {
      doctor.set(`settings.${key}`, req.body[key])
    }
    await doctor.save()

    return sendSuccess(res, STATUS.OK, "Settings updated successfully.", {
      settings: getSettingsData(doctor),
    })
  }
}

module.exports = new DoctorController()
