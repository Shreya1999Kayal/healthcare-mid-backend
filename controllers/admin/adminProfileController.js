const Admin = require("../../models/admin/Admin")
const User = require("../../models/user/User")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")
const fileUploadService = require("../../services/common/fileUploadService")
const authService = require("../../services/user/authService")

// CHANGED: new file. Same shape as AdminProfile in React
// admin = null -> no photo uploaded yet
const getProfileData = (admin, user) => {
  return {
    name: user.name,
    email: user.email,
    phone: user.phone,
    photo: admin?.profilePhoto?.url || "",
  }
}

class AdminProfileController {
  // ================= GET PROFILE =================
  getProfile = async (req, res) => {
    const user = await User.findById(req.user._id)
    if (!user) {
      return sendError(res, STATUS.NOT_FOUND, "Account not found.")
    }

    const admin = await Admin.findOne({ user: req.user._id }) // may be null

    return sendSuccess(res, STATUS.OK, "Profile fetched successfully.", {
      profile: getProfileData(admin, user),
    })
  }

  // ================= UPDATE NAME =================
  updateProfile = async (req, res) => {
    const user = await User.findById(req.user._id)
    if (!user) {
      return sendError(res, STATUS.NOT_FOUND, "Account not found.")
    }

    user.name = req.body.name
    await user.save()

    const admin = await Admin.findOne({ user: req.user._id })

    return sendSuccess(res, STATUS.OK, "Profile updated", {
      profile: getProfileData(admin, user),
    })
  }

  // ================= UPLOAD / CHANGE PHOTO =================
  updateProfilePhoto = async (req, res) => {
    if (!req.file) {
      return sendError(res, STATUS.BAD_REQUEST, "Please choose a photo.")
    }

    const user = await User.findById(req.user._id)
    if (!user) {
      return sendError(res, STATUS.NOT_FOUND, "Account not found.")
    }

    // first photo -> Admin profile does not exist yet, so create it
    let admin = await Admin.findOne({ user: req.user._id })
    if (!admin) {
      admin = await Admin.create({ user: req.user._id })
    }

    const oldPublicId = admin.profilePhoto?.publicId // removed after the new one is saved

    const { url, publicId } = await fileUploadService.uploadFile(req.file, `seva/admin/${req.user._id}/photo`)
    admin.profilePhoto = { fileName: req.file.originalname, url, publicId, uploadedOn: new Date() }
    await admin.save()

    await fileUploadService.deleteFile(oldPublicId) // nothing happens if there was no photo

    return sendSuccess(res, STATUS.OK, "Profile photo updated successfully.", {
      profile: getProfileData(admin, user),
    })
  }

  // ================= DELETE PHOTO =================
  deleteProfilePhoto = async (req, res) => {
    const user = await User.findById(req.user._id)
    if (!user) {
      return sendError(res, STATUS.NOT_FOUND, "Account not found.")
    }

    const admin = await Admin.findOne({ user: req.user._id })
    if (!admin?.profilePhoto?.url) {
      return sendError(res, STATUS.BAD_REQUEST, "No profile photo to delete.")
    }

    await fileUploadService.deleteFile(admin.profilePhoto.publicId)
    admin.profilePhoto = {} // back to the empty default
    await admin.save()

    return sendSuccess(res, STATUS.OK, "Profile photo deleted successfully.", {
      profile: getProfileData(admin, user),
    })
  }

  // ================= CHANGE PASSWORD ================= (same as patient)
  changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body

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

module.exports = new AdminProfileController()
