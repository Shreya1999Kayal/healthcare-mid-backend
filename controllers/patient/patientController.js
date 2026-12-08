const Patient = require("../../models/patient/Patient")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")
const fileUploadService = require("../../services/common/fileUploadService")
const User = require("../../models/user/User") // CHANGED: to check and change the password
const authService = require("../../services/user/authService") // CHANGED: to remove the refresh token after password change

// CHANGED: same shape as PatientSettings in React
const getSettingsData = (patient) => {
  return {
    language: patient.settings.language,
    shareRecordsWithDoctor: patient.settings.shareRecordsWithDoctor,
  }
}

// Same shape as ApiPatientProfile in React
// name / email / phone from User (read-only), the rest from Patient
// patient = null -> not added yet, React shows "Add profile"
const getProfileData = (patient, user) => {
  return {
    isAdded: Boolean(patient),
    name: user.name,
    email: user.email,
    phone: user.phone,
    photo: patient?.profilePhoto?.url || "",
    age: patient ? patient.age : 0,
    gender: patient ? patient.gender : "",
    bloodGroup: patient ? patient.bloodGroup : "",
    address: patient ? patient.address : "",
    emergencyName: patient ? patient.emergencyName : "",
    emergencyPhone: patient ? patient.emergencyPhone : "",
  }
}

class PatientController {
  // ================= GET PROFILE =================
  getProfile = async (req, res) => {
    const patient = await Patient.findOne({ userId: req.user._id })

    // Not added yet is NOT an error -> 200 with isAdded false
    const message = patient ? "Profile fetched successfully." : "Profile not added yet."

    return sendSuccess(res, STATUS.OK, message, {
      profile: getProfileData(patient, req.user),
    })
  }

  // ================= ADD PROFILE (first time) =================
  createProfile = async (req, res) => {
    const exists = await Patient.findOne({ userId: req.user._id })
    if (exists) {
      return sendError(res, STATUS.CONFLICT, "Profile already added. Please edit it instead.")
    }

    const patient = await Patient.create({ ...req.body, userId: req.user._id })

    return sendSuccess(res, STATUS.CREATED, "Profile added successfully.", {
      profile: getProfileData(patient, req.user),
    })
  }

  // ================= EDIT PROFILE =================
  updateProfile = async (req, res) => {
    const patient = await Patient.findOne({ userId: req.user._id })
    if (!patient) {
      return sendError(res, STATUS.NOT_FOUND, "Please add your profile first.")
    }

    patient.set(req.body) // only profile fields reach here (validator strips the rest)
    await patient.save()

    return sendSuccess(res, STATUS.OK, "Profile updated successfully.", {
      profile: getProfileData(patient, req.user),
    })
  }

  // ================= DELETE PROFILE =================
  deleteProfile = async (req, res) => {
    const patient = await Patient.findOne({ userId: req.user._id })
    if (!patient) {
      return sendError(res, STATUS.NOT_FOUND, "Profile not found.")
    }

    await fileUploadService.deleteFile(patient.profilePhoto?.publicId) // nothing happens if no photo
    await Patient.deleteOne({ _id: patient._id })

    // Send the empty profile back so React shows "Add profile" again
    return sendSuccess(res, STATUS.OK, "Profile deleted successfully.", {
      profile: getProfileData(null, req.user),
    })
  }

  // ================= UPLOAD / CHANGE PHOTO =================
  updateProfilePhoto = async (req, res) => {
    if (!req.file) {
      return sendError(res, STATUS.BAD_REQUEST, "Please choose a photo.")
    }

    const patient = await Patient.findOne({ userId: req.user._id })
    if (!patient) {
      return sendError(res, STATUS.NOT_FOUND, "Please add your profile first.")
    }

    const oldPublicId = patient.profilePhoto?.publicId // removed after the new one is saved

    const { url, publicId } = await fileUploadService.uploadFile(req.file, `seva/patients/${req.user._id}/photo`)
    patient.profilePhoto = { fileName: req.file.originalname, url, publicId, uploadedOn: new Date() }
    await patient.save()

    await fileUploadService.deleteFile(oldPublicId)

    return sendSuccess(res, STATUS.OK, "Profile photo updated successfully.", {
      profile: getProfileData(patient, req.user),
    })
  }

  // ================= DELETE PHOTO =================
  deleteProfilePhoto = async (req, res) => {
    const patient = await Patient.findOne({ userId: req.user._id })
    if (!patient) {
      return sendError(res, STATUS.NOT_FOUND, "Profile not found.")
    }

    if (!patient.profilePhoto?.url) {
      return sendError(res, STATUS.BAD_REQUEST, "No profile photo to delete.")
    }

    await fileUploadService.deleteFile(patient.profilePhoto.publicId)
    patient.profilePhoto = {} // back to the empty default
    await patient.save()

    return sendSuccess(res, STATUS.OK, "Profile photo deleted successfully.", {
      profile: getProfileData(patient, req.user),
    })
  }

  // ================= CHANGE PASSWORD =================  // CHANGED: same as doctor changePassword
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

  // ================= GET SETTINGS =================  // CHANGED
  getSettings = async (req, res) => {
    const patient = await Patient.findOne({ userId: req.user._id })
    // CHANGED: settings are saved inside Patient, so the profile must exist first
    if (!patient) {
      return sendError(res, STATUS.NOT_FOUND, "Please add your profile first to set preferences.")
    }

    return sendSuccess(res, STATUS.OK, "Settings fetched successfully.", {
      settings: getSettingsData(patient),
    })
  }

  // ================= UPDATE SETTINGS =================  // CHANGED
  updateSettings = async (req, res) => {
    const patient = await Patient.findOne({ userId: req.user._id })
    if (!patient) {
      return sendError(res, STATUS.NOT_FOUND, "Please add your profile first to set preferences.")
    }

    // set one key at a time, so the settings that were not sent stay the same
    for (const key of Object.keys(req.body)) {
      patient.set(`settings.${key}`, req.body[key])
    }
    await patient.save()

    return sendSuccess(res, STATUS.OK, "Settings updated successfully.", {
      settings: getSettingsData(patient),
    })
  }
}

module.exports = new PatientController()
