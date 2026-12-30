const mongoose = require("mongoose")
const User = require("../../models/user/User")
const Doctor = require("../../models/doctor/Doctor")
const Chamber = require("../../models/doctor/Chamber")
const Hospital = require("../../models/hospital/Hospital") // CHANGED: needed to find which hospitals are visible
const Schedule = require("../../models/doctor/Schedule")
const Leave = require("../../models/doctor/Leave")
const SpecialSchedule = require("../../models/doctor/SpecialSchedule")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, APPROVAL_STATUS, CHAMBER_TYPES } = require("../../utils/constants.utils.js")
const { getTodayIso, getSlotPreview } = require("../../services/doctor/slotService")
const { getBookedTimes } = require("../../services/appointment/appointmentService") // CHANGED

const { getHospitalBookingProblem } = require("../../services/hospital/hospitalBookingService") // CHANGED

// CHANGED: new file, patient "Find Doctors" (same flow as patientController)

const PAGE_LIMIT = 9

// Only doctors the admin approved AND who can log in (inactive / blocked / deleted stay hidden)
const VISIBLE_DOCTOR_USER = {
  role: ROLES.DOCTOR,
  approvalStatus: APPROVAL_STATUS.APPROVED,
  isActive: true,
  isBlocked: false,
  isDeleted: false,
}

// CHANGED: same rule as doctors — only approved + active hospitals are shown to patients
const VISIBLE_HOSPITAL_USER = {
  role: ROLES.HOSPITAL,
  approvalStatus: APPROVAL_STATUS.APPROVED,
  isActive: true,
  isBlocked: false,
  isDeleted: false,
}

// CHANGED: Hospital _ids (as strings) whose login account is visible
const getVisibleHospitalIds = async () => {
  const users = await User.find(VISIBLE_HOSPITAL_USER).select("_id")
  const hospitals = await Hospital.find({ userId: { $in: users.map((user) => user._id) } }).select("_id")
  return hospitals.map((hospital) => String(hospital._id))
}

// CHANGED: clinic chamber -> always shown
// hospital chamber -> shown only if the hospital is visible (removed hospital = null -> hidden)
const isChamberVisible = (chamber, visibleHospitalIds) => {
  if (chamber.chamberType !== CHAMBER_TYPES.HOSPITAL) return true
  if (!chamber.hospitalId) return false
  return visibleHospitalIds.includes(String(chamber.hospitalId._id))
}

// CHANGED: keep only visible chambers
const filterVisibleChambers = (chambers, visibleHospitalIds) =>
  chambers.filter((chamber) => isChamberVisible(chamber, visibleHospitalIds))

// Hospital fields a chamber card needs (same as chamberController)
const HOSPITAL_FIELDS = { path: "hospitalId", select: "hospitalName address city pincode phone" }

// One chamber for React (hospital type reads name / address from the hospital)
const toChamberData = (chamber) => {
  const isHospital = chamber.chamberType === CHAMBER_TYPES.HOSPITAL
  const hospital = chamber.hospitalId // populated hospital, or null

  return {
    id: chamber._id,
    chamberType: chamber.chamberType,
    name: isHospital ? (hospital ? hospital.hospitalName : "Hospital removed") : chamber.clinicName,
    address: isHospital ? (hospital ? hospital.address : "") : chamber.address,
    city: isHospital ? (hospital ? hospital.city : "") : chamber.city,
    room: chamber.room,
    fee: chamber.fee,
    available: chamber.available,
  }
}

// Cities of all chambers, each city once
const getCities = (chambers) => {
  const cities = []
  chambers.forEach((chamber) => {
    const city = toChamberData(chamber).city
    if (city && !cities.includes(city)) cities.push(city)
  })
  return cities
}

// Doctor card on the list (no documents, registration no, date of birth...)
const toDoctorCard = (doctor, user, chambers) => ({
  id: doctor._id,
  name: user.name,
  photo: doctor.profilePhoto?.url || "",
  specialisation: doctor.specialisation,
  subSpeciality: doctor.subSpeciality,
  qualification: doctor.qualification,
  experience: doctor.experience,
  languages: doctor.languages,
  inPersonFee: doctor.inPersonFee,
  onlineFee: doctor.onlineFee,
  consultationType: doctor.consultationType,
  cities: getCities(chambers),
  chamberCount: chambers.length,
  averageRating: doctor.averageRating || 0,
  totalReviews: doctor.totalReviews || 0,
  // CHANGED: moved here from toDoctorDetails, so the list card gets them too
  email: "", // CHANGED: never shown to patients
  phone: "", // CHANGED: never shown to patients
})

// Doctor details page = card + more profile + chambers
// email / phone only when the doctor turned them on in Settings
const toDoctorDetails = (doctor, user, chambers) => ({
  ...toDoctorCard(doctor, user, chambers), // CHANGED: email and phone now come from here
  gender: doctor.gender,
  medicalCollege: doctor.medicalCollege,
  bio: doctor.bio,
  expertise: doctor.expertise,
  awards: doctor.awards,
  certifications: doctor.certifications,
  // CHANGED: removed email and phone lines (already in the card)
  acceptNewPatients: doctor.settings ? doctor.settings.acceptNewPatients : true,
  chambers: chambers.map(toChamberData),
})

// One visible doctor by Doctor _id (wrong id / not approved / inactive -> null)
const findVisibleDoctor = async (doctorId) => {
  if (!mongoose.Types.ObjectId.isValid(doctorId)) return null

  const doctor = await Doctor.findById(doctorId)
  if (!doctor) return null

  const user = await User.findOne({ _id: doctor.userId, ...VISIBLE_DOCTOR_USER }).select("name email")
  if (!user) return null

  return { doctor, user }
}

// CHANGED: new, weekly hours + coming special days + coming leaves of one chamber
const toChamberTimings = (chamber, schedules, specials, leaves) => {
  const chamberId = String(chamber._id)
  const schedule = schedules.find((item) => String(item.chamberId) === chamberId)

  return {
    // null = doctor has not set weekly hours yet
    weekly: schedule ? { days: schedule.days, start: schedule.start, end: schedule.end } : null,
    specialDays: specials
      .filter((item) => String(item.chamberId) === chamberId)
      .map((item) => ({ id: item._id, date: item.date, start: item.start, end: item.end, note: item.note })),
    // chamberId null = leave for all chambers
    leaves: leaves
      .filter((item) => !item.chamberId || String(item.chamberId) === chamberId)
      .map((item) => ({ id: item._id, from: item.from, to: item.to })),
  }
}

class PatientDoctorController {
  // ================= ALL VERIFIED DOCTORS (search + filters + pages) =================
  getAllDoctors = async (req, res) => {
    const search = (req.query.search || "").trim().toLowerCase()
    const specialisation = req.query.specialisation || ""
    const city = req.query.city || ""
    const language = req.query.language || ""
    const page = Number(req.query.page) || 1

    // 1. approved + active doctor accounts
    const users = await User.find(VISIBLE_DOCTOR_USER).select("name email")
    const userIds = users.map((user) => user._id)

    // 2. their doctor profiles (dropdown filters run in MongoDB)
    const filter = { userId: { $in: userIds } }
    if (specialisation) filter.specialisation = specialisation
    if (language) filter.languages = language // matches one item of the array

    const doctors = await Doctor.find(filter).sort({ createdAt: -1 })

    // 3. all their chambers in ONE query
    const chambers = await Chamber.find({ doctorId: { $in: doctors.map((doctor) => doctor._id) } }).populate(
      HOSPITAL_FIELDS,
    )
    const visibleHospitalIds = await getVisibleHospitalIds() // CHANGED: hide inactive / unapproved hospitals
    const visibleChambers = filterVisibleChambers(chambers, visibleHospitalIds) // CHANGED

    // 4. join user + chambers, then search and city filter
    const result = []
    doctors.forEach((doctor) => {
      const user = users.find((item) => String(item._id) === String(doctor.userId))
      if (!user) return

      // CHANGED: visibleChambers instead of chambers, so cities and chamberCount count only visible ones
      const myChambers = visibleChambers.filter((chamber) => String(chamber.doctorId) === String(doctor._id))
      const card = toDoctorCard(doctor, user, myChambers)

      if (search) {
        const text = `${card.name} ${card.specialisation}`.toLowerCase()
        if (!text.includes(search)) return
      }
      if (city && !card.cities.includes(city)) return

      result.push(card)
    })

    // 5. pages
    const total = result.length
    const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT))
    const start = (page - 1) * PAGE_LIMIT

    return sendSuccess(res, STATUS.OK, "Doctors fetched successfully.", {
      doctors: result.slice(start, start + PAGE_LIMIT),
      total,
      page,
      totalPages,
    })
  }

  // ================= DROPDOWN OPTIONS =================
  getFilterOptions = async (req, res) => {
    const users = await User.find(VISIBLE_DOCTOR_USER).select("_id")
    const doctors = await Doctor.find({ userId: { $in: users.map((user) => user._id) } }).select("specialisation languages")
    const chambers = await Chamber.find({ doctorId: { $in: doctors.map((doctor) => doctor._id) } }).populate(
      HOSPITAL_FIELDS,
    )

    const specialisations = []
    const languages = []
    doctors.forEach((doctor) => {
      if (doctor.specialisation && !specialisations.includes(doctor.specialisation)) {
        specialisations.push(doctor.specialisation)
      }
      doctor.languages.forEach((language) => {
        if (!languages.includes(language)) languages.push(language)
      })
    })

    const visibleHospitalIds = await getVisibleHospitalIds() // CHANGED: city dropdown shouldn't list hidden hospitals' cities

    return sendSuccess(res, STATUS.OK, "Filter options fetched successfully.", {
      specialisations: specialisations.sort(),
      cities: getCities(filterVisibleChambers(chambers, visibleHospitalIds)).sort(), // CHANGED
      languages: languages.sort(),
    })
  }

  // ================= ONE DOCTOR =================
  getDoctorById = async (req, res) => {
    const found = await findVisibleDoctor(req.params.doctorId)
    if (!found) {
      return sendError(res, STATUS.NOT_FOUND, "Doctor not found.")
    }

    const chambers = await Chamber.find({ doctorId: found.doctor._id }).populate(HOSPITAL_FIELDS)
    const visibleHospitalIds = await getVisibleHospitalIds()
    const visibleChambers = filterVisibleChambers(chambers, visibleHospitalIds) // CHANGED

    // CHANGED: timings of this doctor, past dates hidden
    const doctorId = found.doctor._id
    const today = getTodayIso()
    const schedules = await Schedule.find({ doctorId })
    const specials = await SpecialSchedule.find({ doctorId, date: { $gte: today } }).sort({ date: 1 })
    const leaves = await Leave.find({ doctorId, to: { $gte: today } }).sort({ from: 1 })

    const doctor = toDoctorDetails(found.doctor, found.user, visibleChambers)
    // CHANGED: each chamber also gets its timings
    doctor.chambers = visibleChambers.map((chamber) => ({
      ...toChamberData(chamber),
      timings: toChamberTimings(chamber, schedules, specials, leaves),
    }))

    return sendSuccess(res, STATUS.OK, "Doctor fetched successfully.", { doctor })
  }

  // ================= SLOTS OF ONE CHAMBER ON ONE DATE =================
  // Same slot logic as the doctor's own Schedule page (slotService)
  getSlots = async (req, res) => {
    const found = await findVisibleDoctor(req.params.doctorId)
    if (!found) {
      return sendError(res, STATUS.NOT_FOUND, "Doctor not found.")
    }

    const { chamberId } = req.query
    const date = req.query.date || getTodayIso()

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return sendError(res, STATUS.BAD_REQUEST, "Date must be yyyy-mm-dd.")
    }
    if (date < getTodayIso()) {
      return sendError(res, STATUS.BAD_REQUEST, "Date can't be in the past.")
    }
    if (!mongoose.Types.ObjectId.isValid(chamberId)) {
      return sendError(res, STATUS.NOT_FOUND, "Chamber not found.")
    }

    // chamber must belong to THIS doctor
    // CHANGED: populate added so isChamberVisible can read hospitalId._id (same as the other methods)
    const chamber = await Chamber.findOne({ _id: chamberId, doctorId: found.doctor._id }).populate(HOSPITAL_FIELDS)
    if (!chamber) {
      return sendError(res, STATUS.NOT_FOUND, "Chamber not found.")
    }

    // CHANGED: hidden hospital's chamber -> same 404, so the slots URL can't be opened directly
    const visibleHospitalIds = await getVisibleHospitalIds()
    if (!isChamberVisible(chamber, visibleHospitalIds)) {
      return sendError(res, STATUS.NOT_FOUND, "Chamber not found.")
    }

    const schedule = await Schedule.findOne({ chamberId: chamber._id })
    const leave = await Leave.findOne({
      doctorId: found.doctor._id,
      chamberId: { $in: [chamber._id, null] },
      from: { $lte: date },
      to: { $gte: date },
    })
    const special = await SpecialSchedule.findOne({ chamberId: chamber._id, date })

    // Appointment model is empty for now, so nothing is booked yet
    const bookedTimes = await getBookedTimes(chamber._id, date) // CHANGED: real booked slots

    const preview = getSlotPreview({ chamber, schedule, leave, special, date, bookedTimes })

    // CHANGED: patient sees the reason before paying, with no slots
    const problem = preview.status === "open" ? await getHospitalBookingProblem(chamber, date) : ""
    if (problem) {
      return sendSuccess(res, STATUS.OK, "Slots fetched successfully.", {
        date,
        status: "paused",
        label: problem,
        hours: "",
        slots: [],
      })
    }

    return sendSuccess(res, STATUS.OK, "Slots fetched successfully.", { date, ...preview })
  }
}

module.exports = new PatientDoctorController()
