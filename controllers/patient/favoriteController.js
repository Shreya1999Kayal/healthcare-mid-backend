const mongoose = require("mongoose")
const Favorite = require("../../models/patient/Favorite")
const User = require("../../models/user/User")
const Doctor = require("../../models/doctor/Doctor")
const Hospital = require("../../models/hospital/Hospital")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, APPROVAL_STATUS, FAVORITE_TYPES } = require("../../utils/constants.utils.js")

// CHANGED: same rule as Find Doctors / Find Hospitals (approved + can log in)
const VISIBLE_USER = {
  approvalStatus: APPROVAL_STATUS.APPROVED,
  isActive: true,
  isBlocked: false,
  isDeleted: false,
}

// Visible doctor -> { doctor, user }, otherwise null
const findVisibleDoctor = async (doctorId) => {
  const doctor = await Doctor.findById(doctorId)
  if (!doctor) return null

  const user = await User.findOne({ _id: doctor.userId, role: ROLES.DOCTOR, ...VISIBLE_USER }).select("name")
  if (!user) return null

  return { doctor, user }
}

// Visible hospital -> hospital, otherwise null
const findVisibleHospital = async (hospitalId) => {
  const hospital = await Hospital.findById(hospitalId)
  if (!hospital) return null

  const user = await User.findOne({ _id: hospital.userId, role: ROLES.HOSPITAL, ...VISIBLE_USER }).select("_id")
  if (!user) return null

  return hospital
}

// One saved item -> card data for React (null = doctor / hospital is hidden now)
const toFavoriteData = async (favorite) => {
  if (favorite.favoriteType === FAVORITE_TYPES.DOCTOR) {
    const found = await findVisibleDoctor(favorite.itemId)
    if (!found) return null

    return {
      id: favorite._id,
      favoriteType: favorite.favoriteType,
      itemId: favorite.itemId,
      name: found.user.name,
      detail: found.doctor.specialisation,
      phone: found.doctor.settings?.showPhone ? found.doctor.phone : "", // only when the doctor allows it
      photo: found.doctor.profilePhoto?.url || "",
    }
  }

  const hospital = await findVisibleHospital(favorite.itemId)
  if (!hospital) return null

  return {
    id: favorite._id,
    favoriteType: favorite.favoriteType,
    itemId: favorite.itemId,
    name: hospital.hospitalName,
    detail: hospital.city,
    phone: hospital.phone,
    photo: "",
  }
}

// CHANGED: new file, patient Saved section
class PatientFavoriteController {
  // ================= SAVE =================
  addFavorite = async (req, res) => {
    const { favoriteType, itemId } = req.body

    // 1. doctor / hospital must be visible to patients
    let found = null
    if (favoriteType === FAVORITE_TYPES.DOCTOR) {
      found = await findVisibleDoctor(itemId)
    } else {
      found = await findVisibleHospital(itemId)
    }

    if (!found) {
      return sendError(res, STATUS.NOT_FOUND, "This doctor or hospital is not available.")
    }

    // 2. saved already?
    const exists = await Favorite.findOne({ patientId: req.user._id, favoriteType: favoriteType, itemId: itemId })
    if (exists) {
      return sendError(res, STATUS.CONFLICT, "Already saved.")
    }

    // 3. save
    const favorite = await Favorite.create({
      patientId: req.user._id,
      favoriteType: favoriteType,
      itemId: itemId,
    })

    return sendSuccess(res, STATUS.CREATED, "Saved successfully.", {
      favorite: { id: favorite._id, favoriteType: favorite.favoriteType, itemId: favorite.itemId },
    })
  }

  // ================= MY SAVED LIST (Saved page) =================
  getMyFavorites = async (req, res) => {
    const filter = { patientId: req.user._id }
    if (req.query.type) filter.favoriteType = req.query.type

    const favorites = await Favorite.find(filter).sort({ createdAt: -1 })

    // hidden (inactive / deleted) doctors and hospitals are left out
    const result = []
    for (const favorite of favorites) {
      const data = await toFavoriteData(favorite)
      if (data) result.push(data)
    }

    return sendSuccess(res, STATUS.OK, "Saved items fetched successfully.", { favorites: result })
  }

  // ================= ONLY IDS (heart buttons) =================
  getSavedIds = async (req, res) => {
    const favorites = await Favorite.find({ patientId: req.user._id }).select("favoriteType itemId")

    const saved = favorites.map((favorite) => ({
      id: favorite._id,
      favoriteType: favorite.favoriteType,
      itemId: favorite.itemId,
    }))

    return sendSuccess(res, STATUS.OK, "Saved ids fetched successfully.", { saved: saved })
  }

  // ================= REMOVE =================
  removeFavorite = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, STATUS.NOT_FOUND, "Saved item not found.")
    }

    const favorite = await Favorite.findOne({ _id: req.params.id, patientId: req.user._id })
    if (!favorite) {
      return sendError(res, STATUS.NOT_FOUND, "Saved item not found.")
    }

    await favorite.deleteOne()

    return sendSuccess(res, STATUS.OK, "Removed from saved.")
  }
}

module.exports = new PatientFavoriteController()
