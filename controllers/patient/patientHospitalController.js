const mongoose = require("mongoose")
const User = require("../../models/user/User")
const Hospital = require("../../models/hospital/Hospital")
const Department = require("../../models/hospital/Department")
const Branch = require("../../models/hospital/Branch")
const HospitalBed = require("../../models/hospital/HospitalBed")
const HospitalDoctor = require("../../models/hospital/HospitalDoctor")
const Feedback = require("../../models/patient/Feedback") // CHANGED: for patient reviews
const { APPROVED_LINK } = require("../../services/hospital/hospitalDoctorService") // CHANGED
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, APPROVAL_STATUS, DEPARTMENT_STATUS, BRANCH_STATUS, REVIEW_TARGETS } = require("../../utils/constants.utils.js") // CHANGED: REVIEW_TARGETS

// CHANGED: new file, patient "Find Hospitals" (same flow as patientDoctorController)

const PAGE_LIMIT = 9

// Only hospitals the admin approved AND that can log in
const VISIBLE_HOSPITAL_USER = {
  role: ROLES.HOSPITAL,
  approvalStatus: APPROVAL_STATUS.APPROVED,
  isActive: true,
  isBlocked: false,
  isDeleted: false,
}

// Same rule for doctors shown inside a hospital
const VISIBLE_DOCTOR_USER = {
  role: ROLES.DOCTOR,
  approvalStatus: APPROVAL_STATUS.APPROVED,
  isActive: true,
  isBlocked: false,
  isDeleted: false,
}

// Same id check for every list
const sameId = (a, b) => String(a) === String(b)

// ER is open if any active branch is 24x7
const hasOpenEmergency = (branches) => branches.some((branch) => branch.emergency24x7)

// free beds = total - occupied of every ward
const countFreeBeds = (wards) => wards.reduce((sum, ward) => sum + Math.max(0, ward.total - ward.occupied), 0)

// Hospital card on the list (no documents, registration no...)
const toHospitalCard = (hospital, departments, branches, wards) => ({
  id: hospital._id,
  name: hospital.hospitalName,
  hospitalType: hospital.hospitalType,
  ownership: hospital.ownership,
  city: hospital.city,
  address: hospital.address,
  totalBeds: hospital.totalBeds,
  departments: departments.map((department) => department.name),
  branchCount: branches.length,
  emergency: hasOpenEmergency(branches),
  freeBeds: countFreeBeds(wards),
})

// CHANGED: also sends cheapest price and ventilators
const groupBedsByCategory = (wards) => {
  const groups = []
  wards.forEach((ward) => {
    let group = groups.find((item) => item.category === ward.category)
    if (!group) {
      group = { category: ward.category, total: 0, free: 0, priceFrom: ward.pricePerDay, ventilators: 0 } // CHANGED
      groups.push(group)
    }
    group.total += ward.total
    group.free += Math.max(0, ward.total - ward.occupied)
    group.ventilators += ward.ventilators // CHANGED
    if (ward.pricePerDay < group.priceFrom) group.priceFrom = ward.pricePerDay // CHANGED: cheapest ward
  })
  return groups
}

// One visible hospital by Hospital _id (wrong id / not approved / inactive -> null)
const findVisibleHospital = async (hospitalId) => {
  if (!mongoose.Types.ObjectId.isValid(hospitalId)) return null

  const hospital = await Hospital.findById(hospitalId)
  if (!hospital) return null

  const user = await User.findOne({ _id: hospital.userId, ...VISIBLE_HOSPITAL_USER }).select("_id")
  if (!user) return null

  return hospital
}

class PatientHospitalController {
  // ================= ALL VERIFIED HOSPITALS (search + filters + pages) =================
  getAllHospitals = async (req, res) => {
    const search = (req.query.search || "").trim().toLowerCase()
    const city = req.query.city || ""
    const department = req.query.department || ""
    const emergency = req.query.emergency === "true"
    const bedsAvailable = req.query.bedsAvailable === "true"
    const page = Number(req.query.page) || 1

    // 1. approved + active hospital accounts
    const users = await User.find(VISIBLE_HOSPITAL_USER).select("_id")

    // 2. their hospital profiles (city filter runs in MongoDB)
    const filter = { userId: { $in: users.map((user) => user._id) } }
    if (city) filter.city = city

    const hospitals = await Hospital.find(filter).sort({ createdAt: -1 })
    const hospitalIds = hospitals.map((hospital) => hospital._id)

    // 3. departments / branches / wards of all of them (one query each)
    const departments = await Department.find({ hospitalId: { $in: hospitalIds }, status: DEPARTMENT_STATUS.OPEN }).select("hospitalId name")
    const branches = await Branch.find({ hospitalId: { $in: hospitalIds }, status: BRANCH_STATUS.ACTIVE }).select("hospitalId emergency24x7")
    const wards = await HospitalBed.find({ hospitalId: { $in: hospitalIds } }).select("hospitalId total occupied")

    // 4. join, then search + department + emergency + beds filters
    const result = []
    hospitals.forEach((hospital) => {
      const card = toHospitalCard(
        hospital,
        departments.filter((item) => sameId(item.hospitalId, hospital._id)),
        branches.filter((item) => sameId(item.hospitalId, hospital._id)),
        wards.filter((item) => sameId(item.hospitalId, hospital._id)),
      )

      if (search) {
        const text = `${card.name} ${card.city} ${card.departments.join(" ")}`.toLowerCase()
        if (!text.includes(search)) return
      }
      if (department && !card.departments.includes(department)) return
      if (emergency && !card.emergency) return
      if (bedsAvailable && card.freeBeds === 0) return

      result.push(card)
    })

    // 5. pages
    const total = result.length
    const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT))
    const start = (page - 1) * PAGE_LIMIT

    return sendSuccess(res, STATUS.OK, "Hospitals fetched successfully.", {
      hospitals: result.slice(start, start + PAGE_LIMIT),
      total,
      page,
      totalPages,
    })
  }

  // ================= DROPDOWN OPTIONS =================
  getFilterOptions = async (req, res) => {
    const users = await User.find(VISIBLE_HOSPITAL_USER).select("_id")
    const hospitals = await Hospital.find({ userId: { $in: users.map((user) => user._id) } }).select("city")
    const hospitalIds = hospitals.map((hospital) => hospital._id)

    const cities = []
    hospitals.forEach((hospital) => {
      if (hospital.city && !cities.includes(hospital.city)) cities.push(hospital.city)
    })

    const departments = await Department.distinct("name", { hospitalId: { $in: hospitalIds }, status: DEPARTMENT_STATUS.OPEN })

    return sendSuccess(res, STATUS.OK, "Filter options fetched successfully.", {
      cities: cities.sort(),
      departments: departments.sort(),
    })
  }

  // ================= ONE HOSPITAL =================
  getHospitalById = async (req, res) => {
    const hospital = await findVisibleHospital(req.params.hospitalId)
    if (!hospital) {
      return sendError(res, STATUS.NOT_FOUND, "Hospital not found.")
    }

    const departments = await Department.find({ hospitalId: hospital._id, status: DEPARTMENT_STATUS.OPEN })
      .select("name head floor phone opdTimings services")
      .sort({ name: 1 })
    const branches = await Branch.find({ hospitalId: hospital._id, status: BRANCH_STATUS.ACTIVE })
      .select("name city address pincode phone emergency24x7 isMain lat lng") // CHANGED: lat lng
      .sort({ isMain: -1, name: 1 })
    const wards = await HospitalBed.find({ hospitalId: hospital._id })
      .select("name category floor total occupied pricePerDay ventilators facilities") // CHANGED: facilities
      .sort({ category: 1, name: 1 }) // CHANGED

    // doctors this hospital added, only admin-approved + active ones
    // CHANGED: pending / rejected doctors are not shown to patients
    const links = await HospitalDoctor.find({ hospitalId: hospital._id, ...APPROVED_LINK }).populate(
      "doctorId",
      "userId specialisation qualification experience profilePhoto inPersonFee",
    )
    const linkedDoctors = links.map((link) => link.doctorId).filter(Boolean) // removed doctor = null
    const doctorUsers = await User.find({
      _id: { $in: linkedDoctors.map((doctor) => doctor.userId) },
      ...VISIBLE_DOCTOR_USER,
    }).select("name")

    const doctors = []
    linkedDoctors.forEach((doctor) => {
      const user = doctorUsers.find((item) => sameId(item._id, doctor.userId))
      if (!user) return
      doctors.push({
        id: doctor._id, // Doctor _id -> same id Find Doctors uses
        name: user.name,
        photo: doctor.profilePhoto?.url || "",
        specialisation: doctor.specialisation,
        qualification: doctor.qualification,
        experience: doctor.experience,
        inPersonFee: doctor.inPersonFee,
      })
    })

    // CHANGED: only admin-approved reviews of this hospital, newest first
    const feedbacks = await Feedback.find({
      hospitalId: hospital._id,
      targetType: REVIEW_TARGETS.HOSPITAL,
      status: APPROVAL_STATUS.APPROVED,
    })
      .populate("patientId", "name")
      .sort({ createdAt: -1 })

    const ratingSum = feedbacks.reduce((sum, item) => sum + item.rating, 0)
    const averageRating = feedbacks.length > 0 ? Math.round((ratingSum / feedbacks.length) * 10) / 10 : 0

    return sendSuccess(res, STATUS.OK, "Hospital fetched successfully.", {
      hospital: {
        ...toHospitalCard(hospital, departments, branches, wards),
        establishedYear: hospital.establishedYear,
        pincode: hospital.pincode,
        email: hospital.email,
        phone: hospital.phone,
        emergencyPhone: hospital.emergencyPhone,

        // CHANGED: details the hospital saved in its own Profile section
        tagline: hospital.tagline,
        about: hospital.about,
        website: hospital.website,
        openingHours: hospital.openingHours,
        specialities: hospital.specialities,
        facilities: hospital.facilities,
        insurance: hospital.insurance,
        accreditations: hospital.accreditations,
        photos: hospital.photos.map((photo) => ({ id: photo._id, url: photo.url })),

        // CHANGED: reviews (latest 20)
        averageRating,
        totalReviews: feedbacks.length,
        reviews: feedbacks.slice(0, 20).map((item) => ({
          id: item._id,
          patientName: item.patientId ? item.patientId.name : "",
          rating: item.rating,
          comment: item.comment,
          createdAt: item.createdAt,
        })),

        departmentList: departments.map((item) => ({
          id: item._id,
          name: item.name,
          head: item.head,
          floor: item.floor,
          phone: item.phone,
          opdTimings: item.opdTimings,
          services: item.services,
        })),
        branches: branches.map((item) => ({
          id: item._id,
          name: item.name,
          city: item.city,
          address: item.address,
          pincode: item.pincode,
          phone: item.phone,
          emergency: item.emergency24x7,
          isMain: item.isMain,
          lat: item.lat, // CHANGED: map pin for Get directions
          lng: item.lng, // CHANGED
        })),
        beds: groupBedsByCategory(wards),
        // CHANGED: every ward with full details
        wards: wards.map((item) => ({
          id: item._id,
          name: item.name,
          category: item.category,
          floor: item.floor,
          total: item.total,
          occupied: item.occupied,
          free: Math.max(0, item.total - item.occupied),
          pricePerDay: item.pricePerDay,
          ventilators: item.ventilators,
          facilities: item.facilities, // CHANGED
        })),
        doctors,
      },
    })
  }
}

module.exports = new PatientHospitalController()
