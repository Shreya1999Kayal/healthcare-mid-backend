const Donor = require("../../models/donor/Donor")
const User = require("../../models/user/User")
const fileUploadService = require("../../services/common/fileUploadService")
const authService = require("../../services/user/authService")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, APPROVAL_STATUS, NOT_SUBMITTED, DONOR_RULES } = require("../../utils/constants.utils.js")

const DOCUMENT_KEYS = ["identityProof", "bloodGroupReport", "fitCertificate"] // CHANGED: + fitCertificate

// CHANGED: new, names for the "is required" message
const DOCUMENT_TITLES = {
  identityProof: "Identity proof",
  bloodGroupReport: "Blood group report",
  fitCertificate: "Fit certificate",
}

const EMPTY_DETAILS = {
  fullName: "", dateOfBirth: "", gender: "", bloodGroup: "", weight: "",
  phone: "", email: "", city: "", pincode: "", address: "",
}
const EMPTY_DOCUMENTS = {
  identityProof: { fileName: "", url: "", publicId: "", uploadedOn: null },
  bloodGroupReport: { fileName: "", url: "", publicId: "", uploadedOn: null },
  fitCertificate: { fileName: "", url: "", publicId: "", uploadedOn: null }, // CHANGED: new
}

const donorAge = (dateOfBirth) => {
  const birth = new Date(`${dateOfBirth}T00:00:00.000Z`)
  if (Number.isNaN(birth.getTime()) || birth.toISOString().slice(0, 10) !== dateOfBirth) return -1
  const today = new Date()
  let age = today.getUTCFullYear() - birth.getUTCFullYear()
  if (today.getUTCMonth() < birth.getUTCMonth() ||
      (today.getUTCMonth() === birth.getUTCMonth() && today.getUTCDate() < birth.getUTCDate())) age -= 1
  return age
}

const isEligibleAge = (dateOfBirth) => {
  const age = donorAge(dateOfBirth)
  return age >= DONOR_RULES.MIN_AGE && age <= DONOR_RULES.MAX_AGE
}

const uploadDocuments = async (files, userId) => {
  const documents = {}
  for (const key of DOCUMENT_KEYS) {
    const file = files?.[key]?.[0]
    if (!file) continue
    const { url, publicId } = await fileUploadService.uploadFile(file, `seva/donors/${userId}`)
    documents[key] = { fileName: file.originalname, url, publicId, uploadedOn: new Date() }
  }
  return documents
}

const verificationData = (donor, user) => ({
  status: donor ? user.approvalStatus : NOT_SUBMITTED,
  submittedOn: donor?.submittedOn ?? null,
  reviewedOn: donor?.reviewedOn ?? null,
  adminRemarks: donor ? (user.rejectionReason || "") : "",
  details: donor ? {
    fullName: donor.fullName,
    dateOfBirth: donor.dateOfBirth,
    gender: donor.gender,
    bloodGroup: donor.bloodGroup,
    weight: donor.weight,
    phone: donor.phone,
    email: donor.email,
    city: donor.city,
    pincode: donor.pincode,
    address: donor.address,
  } : { ...EMPTY_DETAILS },
  documents: donor ? donor.documents : JSON.parse(JSON.stringify(EMPTY_DOCUMENTS)),
})

class DonorController {
  getProfile = async (req, res) => {
    const donor = req.donor || await Donor.findOne({ userId: req.user._id })
    if (!donor) return sendError(res, STATUS.NOT_FOUND, "Submit your donor verification first.")
    return sendSuccess(res, STATUS.OK, "Donor profile fetched successfully.", {
      profile: this.profileData(donor),
    })
  }

  updateProfile = async (req, res) => {
    const donor = req.donor || await Donor.findOne({ userId: req.user._id })
    if (!donor) return sendError(res, STATUS.NOT_FOUND, "Submit your donor verification first.")
    const { fullName, city, phone, bio, available } = req.body
    if (typeof fullName !== "string" || !fullName.trim() || fullName.trim().length > 50) {
      return sendError(res, STATUS.BAD_REQUEST, "Name is required and must be 50 characters or fewer.")
    }
    if (typeof city !== "string" || !city.trim() || city.trim().length > 100) {
      return sendError(res, STATUS.BAD_REQUEST, "City is required and must be 100 characters or fewer.")
    }
    if (!/^[0-9]{10}$/.test(phone || "")) return sendError(res, STATUS.BAD_REQUEST, "Phone number must be exactly 10 digits.")
    if (typeof bio !== "string" || bio.length > 500) return sendError(res, STATUS.BAD_REQUEST, "Bio must be 500 characters or fewer.")

    donor.fullName = fullName.trim()
    donor.city = city.trim()
    donor.phone = phone
    donor.bio = bio.trim()
    donor.available = available === "true" || available === true
    await donor.save()
    return this.getProfile(req, res)
  }

  updateProfilePhoto = async (req, res) => {
    if (!req.file) return sendError(res, STATUS.BAD_REQUEST, "Please choose a photo.")
    const donor = req.donor
    const oldPublicId = donor.profilePhoto?.publicId
    const { url, publicId } = await fileUploadService.uploadFile(req.file, `seva/donors/${req.user._id}/photo`)
    donor.profilePhoto = { fileName: req.file.originalname, url, publicId, uploadedOn: new Date() }
    await donor.save()
    if (oldPublicId) await fileUploadService.deleteFile(oldPublicId)
    return sendSuccess(res, STATUS.OK, "Profile photo updated successfully.", {
      profile: this.profileData(donor),
    })
  }

  deleteProfilePhoto = async (req, res) => {
    const donor = req.donor
    if (!donor.profilePhoto?.url) return sendError(res, STATUS.BAD_REQUEST, "No profile photo to delete.")
    if (donor.profilePhoto.publicId) await fileUploadService.deleteFile(donor.profilePhoto.publicId)
    donor.profilePhoto = {}
    await donor.save()
    return sendSuccess(res, STATUS.OK, "Profile photo deleted successfully.", { profile: this.profileData(donor) })
  }

  profileData = (donor) => ({
    fullName: donor.fullName,
    bloodGroup: donor.bloodGroup,
    city: donor.city,
    phone: donor.phone,
    bio: donor.bio || "",
    available: donor.available !== false,
    photoUrl: donor.profilePhoto?.url || "",
  })

  getVerification = async (req, res) => {
    const donor = await Donor.findOne({ userId: req.user._id })
    return sendSuccess(res, STATUS.OK, "Donor verification fetched successfully.", {
      verification: verificationData(donor, req.user),
    })
  }

  submitVerification = async (req, res) => {
    if (await Donor.exists({ userId: req.user._id })) {
      return sendError(res, STATUS.CONFLICT, "Donor verification already exists.")
    }
    if (!isEligibleAge(req.body.dateOfBirth)) {
      return sendError(res, STATUS.BAD_REQUEST, `Donors must be ${DONOR_RULES.MIN_AGE} to ${DONOR_RULES.MAX_AGE} years old.`)
    }
    const missing = DOCUMENT_KEYS.find((key) => !req.files?.[key]?.[0])
    // CHANGED: title from DOCUMENT_TITLES. Why: the old line knew only 2 documents
    if (missing) return sendError(res, STATUS.BAD_REQUEST, `${DOCUMENT_TITLES[missing]} is required.`)

    const documents = await uploadDocuments(req.files, req.user._id)
    const donor = await Donor.create({ ...req.body, documents, userId: req.user._id, submittedOn: new Date() })
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { approvalStatus: APPROVAL_STATUS.PENDING, rejectionReason: "" },
      { new: true },
    )
    return sendSuccess(res, STATUS.CREATED, "Verification submitted. Please wait for admin approval.", {
      verification: verificationData(donor, user),
    })
  }

  updateVerification = async (req, res) => {
    const donor = await Donor.findOne({ userId: req.user._id })
    if (!donor) return sendError(res, STATUS.NOT_FOUND, "Submit your donor verification first.")
    if (req.user.approvalStatus !== APPROVAL_STATUS.REJECTED) {
      return sendError(res, STATUS.FORBIDDEN, "You can resubmit verification only after rejection.")
    }
    if (!isEligibleAge(req.body.dateOfBirth)) {
      return sendError(res, STATUS.BAD_REQUEST, `Donors must be ${DONOR_RULES.MIN_AGE} to ${DONOR_RULES.MAX_AGE} years old.`)
    }
    const missing = DOCUMENT_KEYS.find((key) => !req.files?.[key]?.[0] && !donor.documents?.[key]?.url)
    // CHANGED: title from DOCUMENT_TITLES. Why: the old line knew only 2 documents
    if (missing) return sendError(res, STATUS.BAD_REQUEST, `${DOCUMENT_TITLES[missing]} is required.`)

    const uploaded = await uploadDocuments(req.files, req.user._id)
    const oldPublicIds = []
    donor.set(req.body)
    for (const key of Object.keys(uploaded)) {
      if (donor.documents[key]?.publicId) oldPublicIds.push(donor.documents[key].publicId)
      donor.set(`documents.${key}`, uploaded[key])
    }
    donor.submittedOn = new Date()
    donor.reviewedOn = null
    await donor.save()
    for (const publicId of oldPublicIds) await fileUploadService.deleteFile(publicId)

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { approvalStatus: APPROVAL_STATUS.PENDING, rejectionReason: "" },
      { new: true },
    )
    return sendSuccess(res, STATUS.OK, "Verification resubmitted. Please wait for admin approval.", {
      verification: verificationData(donor, user),
    })
  }

  changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body
    const user = await User.findById(req.user._id).select("+password")
    if (!user) return sendError(res, STATUS.NOT_FOUND, "Account not found.")

    const isPasswordCorrect = await user.comparePassword(currentPassword)
    if (!isPasswordCorrect) return sendError(res, STATUS.BAD_REQUEST, "Current password is incorrect.")

    user.password = newPassword
    user.tokenVersion += 1
    await user.save()
    await authService.deleteRefreshToken(user._id)

    return sendSuccess(res, STATUS.OK, "Password changed successfully. Please login again.")
  }
}

module.exports = new DonorController()
