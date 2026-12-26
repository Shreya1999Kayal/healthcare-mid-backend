const BloodBank = require("../../models/bloodBank/BloodBank")
const User = require("../../models/user/User")
const Hospital = require("../../models/hospital/Hospital") // CHANGED: linked hospital dropdown
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, APPROVAL_STATUS, NOT_SUBMITTED } = require("../../utils/constants.utils.js")
const fileUploadService = require("../../services/common/fileUploadService")
const authService = require("../../services/user/authService") // CHANGED: to remove the refresh token after password change

// CHANGED: same shape as BloodBankVerification in React
const getVerificationData = (bank, user) => {
  return {
    status: user.approvalStatus,
    submittedOn: bank.submittedOn,
    reviewedOn: bank.reviewedOn,
    adminRemarks: user.rejectionReason,
    details: {
      bankName: bank.bankName,
      licenceNo: bank.licenceNo,
      bankType: bank.bankType,
      linkedHospital: bank.linkedHospital,
      establishedYear: bank.establishedYear,
      medicalOfficer: bank.medicalOfficer,
      officerRegNo: bank.officerRegNo,
      email: bank.email,
      phone: bank.phone,
      city: bank.city,
      pincode: bank.pincode,
      address: bank.address,
    },
    documents: bank.documents,
  }
}

// CHANGED: same keys as React; nbtcCertificate is optional
const DOCUMENT_KEYS = ["licence", "registrationCertificate", "addressProof", "nbtcCertificate"]
const REQUIRED_DOCUMENTS = {
  licence: "Blood bank licence",
  registrationCertificate: "Registration certificate",
  addressProof: "Address proof",
}

// first required document that is neither saved nor in this request
const getMissingDocument = (files, savedDocuments) => {
  const key = Object.keys(REQUIRED_DOCUMENTS).find((name) => !files?.[name]?.[0] && !savedDocuments?.[name]?.url)
  return key ? REQUIRED_DOCUMENTS[key] : ""
}

// every sent file -> Cloudinary -> { fileName, url, publicId, uploadedOn }
const uploadDocuments = async (files, userId) => {
  const documents = {}
  for (const key of DOCUMENT_KEYS) {
    const file = files?.[key]?.[0]
    if (!file) continue
    const { url, publicId } = await fileUploadService.uploadFile(file, `seva/bloodBanks/${userId}`)
    documents[key] = { fileName: file.originalname, url, publicId, uploadedOn: new Date() }
  }
  return documents
}

// CHANGED: same shape as BloodBankProfile in React (publicId stays on the backend)
const getProfileData = (bank) => {
  return {
    bankName: bank.bankName,
    bankType: bank.bankType,
    linkedHospital: bank.linkedHospital,
    phone: bank.phone,
    email: bank.email,
    timings: bank.timings,
    city: bank.city,
    address: bank.address,
    about: bank.about,
    photoUrl: bank.profilePhoto?.url || "",
  }
}

class BloodBankController {
  // ================= HOSPITALS FOR THE "LINKED HOSPITAL" DROPDOWN ================= // CHANGED
  getHospitalOptions = async (req, res) => {
    const users = await User.find({
      role: ROLES.HOSPITAL,
      approvalStatus: APPROVAL_STATUS.APPROVED,
      isActive: true,
      isBlocked: false,
    }).select("_id")

    const userIds = users.map((user) => user._id)
    const hospitals = await Hospital.find({ userId: { $in: userIds } })
      .select("hospitalName city")
      .sort({ hospitalName: 1 })

    return sendSuccess(res, STATUS.OK, "Hospitals fetched successfully.", {
      hospitals: hospitals.map((hospital) => ({
        id: hospital._id,
        name: hospital.hospitalName,
        city: hospital.city,
      })),
    })
  }

  // ================= GET VERIFICATION =================
  getVerification = async (req, res) => {
    const bank = await BloodBank.findOne({ userId: req.user._id })

    // No record yet -> React shows the empty form
    if (!bank) {
      return sendSuccess(res, STATUS.OK, "Verification not submitted yet.", {
        verification: { status: NOT_SUBMITTED },
      })
    }

    return sendSuccess(res, STATUS.OK, "Verification fetched successfully.", {
      verification: getVerificationData(bank, req.user),
    })
  }

  // ================= SUBMIT VERIFICATION (first time) =================
  submitVerification = async (req, res) => {
    const exists = await BloodBank.findOne({ userId: req.user._id })
    if (exists) {
      return sendError(res, STATUS.CONFLICT, "Verification already submitted.")
    }

    const missing = getMissingDocument(req.files, null)
    if (missing) {
      return sendError(res, STATUS.BAD_REQUEST, `${missing} is required.`)
    }

    const documents = await uploadDocuments(req.files, req.user._id)

    const bank = await BloodBank.create({
      ...req.body,
      documents,
      userId: req.user._id,
      submittedOn: new Date(),
    })

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { approvalStatus: APPROVAL_STATUS.PENDING, rejectionReason: "" },
      { new: true },
    )

    return sendSuccess(res, STATUS.CREATED, "Verification submitted. Please wait for admin approval.", {
      verification: getVerificationData(bank, user),
    })
  }

  // ================= UPDATE VERIFICATION (only after rejection) =================
  updateVerification = async (req, res) => {
    const bank = await BloodBank.findOne({ userId: req.user._id })
    if (!bank) {
      return sendError(res, STATUS.NOT_FOUND, "Please submit your verification first.")
    }

    if (req.user.approvalStatus !== APPROVAL_STATUS.REJECTED) {
      return sendError(res, STATUS.FORBIDDEN, "You can edit the form only after it is rejected.", {
        approvalStatus: req.user.approvalStatus,
      })
    }

    const missing = getMissingDocument(req.files, bank.documents)
    if (missing) {
      return sendError(res, STATUS.BAD_REQUEST, `${missing} is required.`)
    }

    const newDocuments = await uploadDocuments(req.files, req.user._id)
    const oldPublicIds = []

    bank.set(req.body)
    for (const key of Object.keys(newDocuments)) {
      if (bank.documents[key]?.publicId) oldPublicIds.push(bank.documents[key].publicId)
      bank.set(`documents.${key}`, newDocuments[key])
    }
    bank.submittedOn = new Date()
    bank.reviewedOn = null
    await bank.save()

    // delete the old PDFs only after the new ones are saved
    for (const publicId of oldPublicIds) {
      await fileUploadService.deleteFile(publicId)
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { approvalStatus: APPROVAL_STATUS.PENDING, rejectionReason: "" },
      { new: true },
    )

    return sendSuccess(res, STATUS.OK, "Verification sent again. Please wait for admin approval.", {
      verification: getVerificationData(bank, user),
    })
  }

  // ================= GET PROFILE ================= // CHANGED
  getProfile = async (req, res) => {
    return sendSuccess(res, STATUS.OK, "Profile fetched successfully.", {
      profile: getProfileData(req.bloodBank),
    })
  }

  // ================= UPDATE PROFILE ================= // CHANGED
  updateProfile = async (req, res) => {
    const bank = req.bloodBank
    bank.set(req.body) // only the fields allowed by bloodBankProfileSchema
    await bank.save()

    return sendSuccess(res, STATUS.OK, "Profile updated successfully.", {
      profile: getProfileData(bank),
    })
  }

  // ================= UPDATE PROFILE PHOTO ================= // CHANGED
  updateProfilePhoto = async (req, res) => {
    if (!req.file) {
      return sendError(res, STATUS.BAD_REQUEST, "Please choose a photo.")
    }

    const bank = req.bloodBank
    const oldPublicId = bank.profilePhoto?.publicId // removed after the new one is saved

    const { url, publicId } = await fileUploadService.uploadFile(req.file, `seva/bloodBanks/${req.user._id}/photo`)
    bank.profilePhoto = { fileName: req.file.originalname, url, publicId, uploadedOn: new Date() }
    await bank.save()

    await fileUploadService.deleteFile(oldPublicId)

    return sendSuccess(res, STATUS.OK, "Profile photo updated successfully.", {
      profile: getProfileData(bank),
    })
  }

  // ================= DELETE PROFILE PHOTO ================= // CHANGED
  deleteProfilePhoto = async (req, res) => {
    const bank = req.bloodBank

    if (!bank.profilePhoto?.url) {
      return sendError(res, STATUS.BAD_REQUEST, "No profile photo to delete.")
    }

    await fileUploadService.deleteFile(bank.profilePhoto.publicId)
    bank.profilePhoto = {} // back to the empty default
    await bank.save()

    return sendSuccess(res, STATUS.OK, "Profile photo deleted successfully.", {
      profile: getProfileData(bank),
    })
  }

  // ================= CHANGE PASSWORD ================= // CHANGED: same as hospital / doctor / patient changePassword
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
}

module.exports = new BloodBankController()
