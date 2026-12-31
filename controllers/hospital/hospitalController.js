const Hospital = require("../../models/hospital/Hospital")
const HospitalBed = require("../../models/hospital/HospitalBed") // CHANGED: to count ward beds
const User = require("../../models/user/User")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, APPROVAL_STATUS, NOT_SUBMITTED } = require("../../utils/constants.utils.js")
const fileUploadService = require("../../services/common/fileUploadService") // CHANGED
const { HOSPITAL_PHOTO_LIMIT } = require("../../middlewares/common/uploadMiddleware") // CHANGED: max photos
const authService = require("../../services/user/authService") // CHANGED: to remove the refresh token after password change

// CHANGED: same shape as HospitalPreferences in React
const getSettingsData = (hospital) => {
  return {
    slotMinutes: hospital.settings.slotMinutes,
    maxAppointmentsPerDay: hospital.settings.maxAppointmentsPerDay,
    onlineBooking: hospital.settings.onlineBooking,
    autoConfirm: hospital.settings.autoConfirm,
    language: hospital.settings.language,
  }
}

// Same shape as HospitalVerification in React
const getVerificationData = (hospital, user) => {
  return {
    status: user.approvalStatus,
    submittedOn: hospital.submittedOn,
    reviewedOn: hospital.reviewedOn,
    adminRemarks: user.rejectionReason, // reason shown when rejected
    details: {
      hospitalName: hospital.hospitalName,
      registrationNo: hospital.registrationNo,
      hospitalType: hospital.hospitalType,
      ownership: hospital.ownership,
      establishedYear: hospital.establishedYear,
      totalBeds: hospital.totalBeds,
      contactPerson: hospital.contactPerson,
      email: hospital.email,
      phone: hospital.phone,
      emergencyPhone: hospital.emergencyPhone,
      city: hospital.city,
      pincode: hospital.pincode,
      address: hospital.address,
    },
    documents: hospital.documents,
  }
}

// CHANGED: same keys as React; required ones must exist before sending
const DOCUMENT_KEYS = ["registrationCertificate", "nabhCertificate", "fireSafetyCertificate"]
const REQUIRED_DOCUMENTS = { registrationCertificate: "Registration certificate", fireSafetyCertificate: "Fire safety certificate" }

// CHANGED: first required document that is neither saved nor in this request
const getMissingDocument = (files, savedDocuments) => {
  const key = Object.keys(REQUIRED_DOCUMENTS).find((name) => !files?.[name]?.[0] && !savedDocuments?.[name]?.url)
  return key ? REQUIRED_DOCUMENTS[key] : ""
}

// CHANGED: every sent file -> Cloudinary -> { fileName, url, publicId, uploadedOn }
const uploadDocuments = async (files, userId) => {
  const documents = {}
  for (const key of DOCUMENT_KEYS) {
    const file = files?.[key]?.[0]
    if (!file) continue
    const { url, publicId } = await fileUploadService.uploadFile(file, `seva/hospitals/${userId}`)
    documents[key] = { fileName: file.originalname, url, publicId, uploadedOn: new Date() }
  }
  return documents
}

// CHANGED: same shape as HospitalProfileDetails in React
const getProfileData = (hospital) => {
  return {
    name: hospital.hospitalName,
    registrationNo: hospital.registrationNo,
    tagline: hospital.tagline,
    hospitalType: hospital.hospitalType,
    ownership: hospital.ownership,
    establishedYear: hospital.establishedYear,
    totalBeds: hospital.totalBeds,
    email: hospital.email,
    phone: hospital.phone,
    emergencyPhone: hospital.emergencyPhone,
    website: hospital.website,
    address: hospital.address,
    city: hospital.city,
    pincode: hospital.pincode,
    about: hospital.about,
    openingHours: hospital.openingHours,
    emergency24x7: hospital.emergency24x7,
    specialities: hospital.specialities,
    facilities: hospital.facilities,
    insurance: hospital.insurance,
    accreditations: hospital.accreditations,
    photos: hospital.photos.map((photo) => ({ id: photo._id, url: photo.url })), // publicId stays on the backend
  }
}

class HospitalController {
  // ================= GET VERIFICATION =================
  getVerification = async (req, res) => {
    const hospital = await Hospital.findOne({ userId: req.user._id })

    // No record yet -> React shows the empty form
    if (!hospital) {
      return sendSuccess(res, STATUS.OK, "Verification not submitted yet.", {
        verification: { status: NOT_SUBMITTED },
      })
    }

    return sendSuccess(res, STATUS.OK, "Verification fetched successfully.", {
      verification: getVerificationData(hospital, req.user),
    })
  }

  // ================= SUBMIT VERIFICATION (first time) =================
  submitVerification = async (req, res) => {
    const exists = await Hospital.findOne({ userId: req.user._id })
    if (exists) {
      return sendError(res, STATUS.CONFLICT, "Verification already submitted.")
    }

    // CHANGED: required PDFs must be sent
    const missing = getMissingDocument(req.files, null)
    if (missing) {
      return sendError(res, STATUS.BAD_REQUEST, `${missing} is required.`)
    }

    const documents = await uploadDocuments(req.files, req.user._id) // CHANGED

    const hospital = await Hospital.create({
      ...req.body,
      documents, // CHANGED
      userId: req.user._id,
      submittedOn: new Date(),
    })

    // findByIdAndUpdate, because req.user has no password selected and .save() could fail
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { approvalStatus: APPROVAL_STATUS.PENDING, rejectionReason: "" },
      { new: true },
    )

    return sendSuccess(res, STATUS.CREATED, "Verification submitted. Please wait for admin approval.", {
      verification: getVerificationData(hospital, user),
    })
  }

  // ================= UPDATE VERIFICATION (only after rejection) =================
  updateVerification = async (req, res) => {
    const hospital = await Hospital.findOne({ userId: req.user._id })
    if (!hospital) {
      return sendError(res, STATUS.NOT_FOUND, "Please submit your verification first.")
    }

    if (req.user.approvalStatus !== APPROVAL_STATUS.REJECTED) {
      return sendError(res, STATUS.FORBIDDEN, "You can edit the form only after it is rejected.", {
        approvalStatus: req.user.approvalStatus,
      })
    }

    // CHANGED: a required PDF must be saved already or sent now
    const missing = getMissingDocument(req.files, hospital.documents)
    if (missing) {
      return sendError(res, STATUS.BAD_REQUEST, `${missing} is required.`)
    }

    const newDocuments = await uploadDocuments(req.files, req.user._id) // CHANGED
    const oldPublicIds = [] // CHANGED: replaced files, removed from Cloudinary after saving

    hospital.set(req.body) // copies the new form values
    for (const key of Object.keys(newDocuments)) {
      if (hospital.documents[key]?.publicId) oldPublicIds.push(hospital.documents[key].publicId)
      hospital.set(`documents.${key}`, newDocuments[key]) // CHANGED
    }
    hospital.submittedOn = new Date()
    hospital.reviewedOn = null
    await hospital.save()

    // CHANGED: delete the old PDFs only after the new ones are saved
    for (const publicId of oldPublicIds) {
      await fileUploadService.deleteFile(publicId)
    }

    // Sent again -> back to pending, old reason cleared
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { approvalStatus: APPROVAL_STATUS.PENDING, rejectionReason: "" },
      { new: true },
    )

    return sendSuccess(res, STATUS.OK, "Verification sent again. Please wait for admin approval.", {
      verification: getVerificationData(hospital, user),
    })
  }

  // ================= GET PROFILE ================= // CHANGED
  getProfile = async (req, res) => {
    return sendSuccess(res, STATUS.OK, "Profile fetched successfully.", {
      profile: getProfileData(req.hospital),
    })
  }

  // ================= UPDATE PROFILE ================= // CHANGED
  updateProfile = async (req, res) => {
    const hospital = req.hospital

    // CHANGED: total beds can't go below the beds already added in wards
    const wards = await HospitalBed.find({ hospitalId: hospital._id })
    const usedBeds = wards.reduce((sum, ward) => sum + ward.total, 0)
    if (req.body.totalBeds < usedBeds) {
      return sendError(res, STATUS.BAD_REQUEST, `${usedBeds} beds are already added in wards. Total beds can't be less than that.`)
    }

    hospital.set(req.body) // Joi already removed hospitalName / registrationNo
    await hospital.save()

    return sendSuccess(res, STATUS.OK, "Profile updated successfully.", {
      profile: getProfileData(hospital),
    })
  }

  // ================= ADD PHOTOS ================= // CHANGED
  addProfilePhotos = async (req, res) => {
    if (!req.files || req.files.length === 0) {
      return sendError(res, STATUS.BAD_REQUEST, "Please choose at least one photo.")
    }

    const hospital = req.hospital
    if (hospital.photos.length + req.files.length > HOSPITAL_PHOTO_LIMIT) {
      return sendError(res, STATUS.BAD_REQUEST, `You can keep only ${HOSPITAL_PHOTO_LIMIT} photos. Delete some first.`)
    }

    for (const file of req.files) {
      const { url, publicId } = await fileUploadService.uploadFile(file, `seva/hospitals/${req.user._id}/photos`)
      hospital.photos.push({ fileName: file.originalname, url, publicId, uploadedOn: new Date() })
    }
    await hospital.save()

    return sendSuccess(res, STATUS.OK, "Photos added successfully.", {
      profile: getProfileData(hospital),
    })
  }

  // ================= DELETE ONE PHOTO ================= // CHANGED
  deleteProfilePhoto = async (req, res) => {
    const hospital = req.hospital
    const photo = hospital.photos.id(req.params.photoId)
    if (!photo) {
      return sendError(res, STATUS.NOT_FOUND, "Photo not found.")
    }

    const publicId = photo.publicId
    hospital.photos.pull(req.params.photoId)
    await hospital.save()
    await fileUploadService.deleteFile(publicId) // removed from Cloudinary only after saving (same as verification)

    return sendSuccess(res, STATUS.OK, "Photo deleted successfully.", {
      profile: getProfileData(hospital),
    })
  }

  // ================= CHANGE PASSWORD =================  // CHANGED: same as patient / doctor changePassword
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

    await authService.deleteRefreshToken(user._id) // log out everywhere

    return sendSuccess(res, STATUS.OK, "Password changed successfully. Please login again.")
  }

  // ================= GET SETTINGS =================  // CHANGED: req.hospital comes from loadHospital
  getSettings = async (req, res) => {
    return sendSuccess(res, STATUS.OK, "Settings fetched successfully.", {
      settings: getSettingsData(req.hospital),
    })
  }

  // ================= UPDATE SETTINGS =================  // CHANGED: same as patient updateSettings
  updateSettings = async (req, res) => {
    const hospital = req.hospital

    // set one key at a time, so the settings that were not sent stay the same
    for (const key of Object.keys(req.body)) {
      hospital.set(`settings.${key}`, req.body[key])
    }
    await hospital.save()

    return sendSuccess(res, STATUS.OK, "Settings updated successfully.", {
      settings: getSettingsData(hospital),
    })
  }
}

module.exports = new HospitalController()