const User = require("../../models/user/User")
const Hospital = require("../../models/hospital/Hospital")
const Branch = require("../../models/hospital/Branch")
const Department = require("../../models/hospital/Department")
const HospitalBed = require("../../models/hospital/HospitalBed") // CHANGED: so deleting a hospital also deletes its wards
const HospitalDoctor = require("../../models/hospital/HospitalDoctor") // CHANGED: hospital-doctor links
const { APPROVED_LINK } = require("../../services/hospital/hospitalDoctorService") // CHANGED: count approved only
const Doctor = require("../../models/doctor/Doctor") // CHANGED: admin doctor management
const Chamber = require("../../models/doctor/Chamber") // CHANGED: chamber count + delete
const Schedule = require("../../models/doctor/Schedule") // CHANGED: delete with the doctor
const Leave = require("../../models/doctor/Leave") // CHANGED: delete with the doctor
const SpecialSchedule = require("../../models/doctor/SpecialSchedule") // CHANGED: delete with the doctor
const Appointment = require("../../models/appointment/Appointment") // CHANGED: count this doctor's bookings
const Payment = require("../../models/payment/Payment") // CHANGED: doctor's earnings
const DoctorDashboardService = require("../../services/appointment/doctorDashboardService") // CHANGED: rating, weekly, chambers
const authService = require("../../services/user/authService")
const fileUploadService = require("../../services/common/fileUploadService")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
// CHANGED: + APPOINTMENT_STATUS, PAYMENT_STATUS (used in getDoctorStats)
const { STATUS, APPROVAL_STATUS, ROLES, APPOINTMENT_STATUS, PAYMENT_STATUS } = require("../../utils/constants.utils.js")

const DOCUMENT_KEYS = ["registrationCertificate", "nabhCertificate", "fireSafetyCertificate"]

// CHANGED: readable names for the documents on the Overview tab
const DOCUMENT_TITLES = {
  registrationCertificate: "Registration certificate",
  nabhCertificate: "NABH certificate",
  fireSafetyCertificate: "Fire safety certificate",
}

// Only a real, not deleted hospital account
const findHospitalUser = (userId) => User.findOne({ _id: userId, role: ROLES.HOSPITAL, isDeleted: false })

// CHANGED: doctor document keys + readable names (same keys as the Doctor model)
const DOCTOR_DOCUMENT_KEYS = ["registrationCertificate", "identityProof", "experienceCertificate"]

const DOCTOR_DOCUMENT_TITLES = {
  registrationCertificate: "Registration certificate",
  identityProof: "Identity proof",
  experienceCertificate: "Experience certificate",
}

// CHANGED: only a real, not deleted doctor account
const findDoctorUser = (userId) => User.findOne({ _id: userId, role: ROLES.DOCTOR, isDeleted: false })

class AdminController {
  // ================= HOSPITAL MANAGEMENT: LIST (with pagination) =================
  // ?page=1&limit=5  (like the product crud sample: skip + limit)
  getHospitals = async (req, res) => {
    const page = Math.max(Number(req.query.page) || 1, 1)
    const limit = Math.min(Math.max(Number(req.query.limit) || 5, 1), 50)

    // approved hospital accounts only (pending / rejected are on the verification page)
    const filter = { role: ROLES.HOSPITAL, approvalStatus: APPROVAL_STATUS.APPROVED, isDeleted: false }

    const totalItems = await User.countDocuments(filter)
    const users = await User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)

    const hospitals = await Hospital.find({ userId: { $in: users.map((user) => user._id) } })
    const branches = await Branch.find({
      hospitalId: { $in: hospitals.map((hospital) => hospital._id) },
      isMain: false,
    }).select("hospitalId name")

    const departments = await Department.find({
      hospitalId: { $in: hospitals.map((hospital) => hospital._id) },
    }).select("hospitalId name")

    // CHANGED: count doctors per hospital (was always 0)
    const doctorLinks = await HospitalDoctor.find({
      hospitalId: { $in: hospitals.map((hospital) => hospital._id) },
      ...APPROVED_LINK, // CHANGED: count approved doctors only
    }).select("hospitalId")

    const data = users
      .map((user) => {
        const hospital = hospitals.find((item) => item.userId.toString() === user._id.toString())
        if (!hospital) return null

        return {
          id: hospital._id,
          userId: user._id, // active / delete / view use this id
          name: hospital.hospitalName,
          city: hospital.city,
          phone: hospital.phone,
          hospitalType: hospital.hospitalType,
          branches: branches
            .filter((branch) => branch.hospitalId.toString() === hospital._id.toString())
            .map((branch) => branch.name),
          departments: departments
            .filter((department) => department.hospitalId.toString() === hospital._id.toString())
            .map((department) => department.name),
          doctors: doctorLinks.filter((link) => link.hospitalId.toString() === hospital._id.toString()).length, // CHANGED
          totalBeds: hospital.totalBeds,
          approvedOn: hospital.reviewedOn,
          isActive: user.isActive,
        }
      })
      .filter(Boolean)

    return sendSuccess(res, STATUS.OK, "Hospitals fetched successfully.", {
      hospitals: data,
      pagination: {
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
        page,
        limit,
      },
    })
  }

  // ================= HOSPITAL DETAILS PAGE: OVERVIEW =================
  // CHANGED: new. req.hospital + req.hospitalUser come from adminHospitalMiddleware.
  // Branches / departments / wards load from their own routes (one per tab).
  getHospitalDetails = async (req, res) => {
    const hospital = req.hospital
    const user = req.hospitalUser

    return sendSuccess(res, STATUS.OK, "Hospital details fetched successfully.", {
      hospital: {
        id: hospital._id,
        userId: user._id,
        name: hospital.hospitalName,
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
        accountEmail: user.email, // login email
        isActive: user.isActive,
        submittedOn: hospital.submittedOn,
        approvedOn: hospital.reviewedOn,
        documents: DOCUMENT_KEYS.map((key) => ({
          key,
          title: DOCUMENT_TITLES[key],
          fileName: hospital.documents?.[key]?.fileName || "",
          url: hospital.documents?.[key]?.url || "",
        })),
      },
    })
  }

  // ================= ACTIVE / INACTIVE (toggle, like category publish) =================
  toggleHospitalActive = async (req, res) => {
    const user = await findHospitalUser(req.params.userId)
    if (!user) {
      return sendError(res, STATUS.NOT_FOUND, "Hospital not found.")
    }

    const isActive = !user.isActive

    // Turned off -> tokenVersion + 1 so every open session stops working right away
    // findByIdAndUpdate, because the password is not selected and .save() could fail
    await User.findByIdAndUpdate(user._id, isActive ? { isActive } : { isActive, $inc: { tokenVersion: 1 } })
    if (!isActive) {
      await authService.deleteRefreshToken(user._id)
    }

    return sendSuccess(res, STATUS.OK, `Hospital account is now ${isActive ? "active" : "inactive"}.`, {
      userId: user._id,
      isActive,
    })
  }

  // ================= PERMANENT DELETE =================
  deleteHospital = async (req, res) => {
    const user = await findHospitalUser(req.params.userId)
    if (!user) {
      return sendError(res, STATUS.NOT_FOUND, "Hospital not found.")
    }

    const hospital = await Hospital.findOne({ userId: user._id })

    if (hospital) {
      // 1. files in Cloudinary
      for (const key of DOCUMENT_KEYS) {
        await fileUploadService.deleteFile(hospital.documents?.[key]?.publicId)
      }
      // 2. everything that belongs to the hospital (add doctors ... here later)
      await Branch.deleteMany({ hospitalId: hospital._id })
      await Department.deleteMany({ hospitalId: hospital._id })
      await HospitalBed.deleteMany({ hospitalId: hospital._id }) // CHANGED: wards go too, so none are left without a hospital
      await HospitalDoctor.deleteMany({ hospitalId: hospital._id }) // CHANGED: its doctor links go too
      // 3. the hospital record
      await hospital.deleteOne()
    }

    // 4. the login account + its Redis data
    await User.deleteOne({ _id: user._id })
    await authService.deleteRefreshToken(user._id)
    await authService.clearLoginAttempts(user.email)

    return sendSuccess(res, STATUS.OK, "Hospital deleted permanently.", { userId: user._id })
  }

  // ================= DOCTOR MANAGEMENT: LIST (filters + pagination) =================
  // CHANGED: new. ?page=1&limit=5&search=amit&specialisation=Cardiology&status=active
  getDoctors = async (req, res) => {
    const page = Math.max(Number(req.query.page) || 1, 1)
    const limit = Math.min(Math.max(Number(req.query.limit) || 5, 1), 50)
    const { search, specialisation, status } = req.query

    // approved doctor accounts only (pending / rejected are on Doctor verification)
    const baseFilter = { role: ROLES.DOCTOR, approvalStatus: APPROVAL_STATUS.APPROVED, isDeleted: false }

    // specialisation lives in the Doctor model -> first find those doctors' userIds
    const doctorFilter = specialisation ? { specialisation } : {}
    const matchedDoctors = await Doctor.find(doctorFilter).select("userId")

    const filter = { ...baseFilter, _id: { $in: matchedDoctors.map((doctor) => doctor.userId) } }
    if (status === "active") filter.isActive = true
    if (status === "inactive") filter.isActive = false
    if (search) {
      // name or login email contains the text (i = ignore capital letters)
      filter.$or = [
        { name: { $regex: search.trim(), $options: "i" } },
        { email: { $regex: search.trim(), $options: "i" } },
      ]
    }

    const totalItems = await User.countDocuments(filter)
    const users = await User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)

    const doctors = await Doctor.find({ userId: { $in: users.map((user) => user._id) } })
    const chambers = await Chamber.find({ doctorId: { $in: doctors.map((doctor) => doctor._id) } }).select("doctorId")

    // summary cards count ALL approved doctors (not only the filtered page)
    const total = await User.countDocuments(baseFilter)
    const active = await User.countDocuments({ ...baseFilter, isActive: true })

    // specialisation dropdown: every specialisation of approved doctors
    const approvedUsers = await User.find(baseFilter).select("_id")
    const specialisations = await Doctor.distinct("specialisation", {
      userId: { $in: approvedUsers.map((user) => user._id) },
    })

    const data = users
      .map((user) => {
        const doctor = doctors.find((item) => item.userId.toString() === user._id.toString())
        if (!doctor) return null

        return {
          id: doctor._id,
          userId: user._id, // active / delete / view use this id
          name: user.name,
          email: user.email,
          doctorCode: doctor.doctorCode,
          specialisation: doctor.specialisation,
          qualification: doctor.qualification,
          experience: doctor.experience,
          chambers: chambers.filter((chamber) => chamber.doctorId.toString() === doctor._id.toString()).length,
          approvedOn: doctor.reviewedOn,
          isActive: user.isActive,
        }
      })
      .filter(Boolean)

    return sendSuccess(res, STATUS.OK, "Doctors fetched successfully.", {
      doctors: data,
      stats: { total, active, inactive: total - active },
      specialisations,
      pagination: {
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
        page,
        limit,
      },
    })
  }

  // ================= DOCTOR DETAILS PAGE: OVERVIEW =================
  // CHANGED: new. req.doctor + req.doctorUser come from adminDoctorMiddleware.
  // Chambers / schedule load from their own routes (one per tab).
  getDoctorDetails = async (req, res) => {
    const doctor = req.doctor
    const user = req.doctorUser

    return sendSuccess(res, STATUS.OK, "Doctor details fetched successfully.", {
      doctor: {
        id: doctor._id,
        userId: user._id,
        name: user.name,
        accountEmail: user.email, // login email
        isActive: user.isActive,
        doctorCode: doctor.doctorCode,
        registrationNo: doctor.registrationNo,
        medicalCouncil: doctor.medicalCouncil,
        specialisation: doctor.specialisation,
        subSpeciality: doctor.subSpeciality,
        qualification: doctor.qualification,
        medicalCollege: doctor.medicalCollege,
        passoutYear: doctor.passoutYear,
        experience: doctor.experience,
        currentHospital: doctor.currentHospital,
        phone: doctor.phone,
        gender: doctor.gender,
        dateOfBirth: doctor.dateOfBirth,
        bloodGroup: doctor.bloodGroup,
        address: doctor.address,
        photoUrl: doctor.profilePhoto?.url || "",
        bio: doctor.bio,
        languages: doctor.languages,
        inPersonFee: doctor.inPersonFee,
        onlineFee: doctor.onlineFee,
        consultationType: doctor.consultationType,
        idProofType: doctor.idProofType, // CHANGED: more information on Overview
        expertise: doctor.expertise, // CHANGED
        awards: doctor.awards, // CHANGED
        certifications: doctor.certifications, // CHANGED
        submittedOn: doctor.submittedOn,
        approvedOn: doctor.reviewedOn,
        documents: DOCTOR_DOCUMENT_KEYS.map((key) => ({
          key,
          title: DOCTOR_DOCUMENT_TITLES[key],
          fileName: doctor.documents?.[key]?.fileName || "",
          url: doctor.documents?.[key]?.url || "",
        })),
      },
    })
  }

  // ================= DOCTOR DETAILS PAGE: STATS =================
  // CHANGED: new. Average rating, booking counts and earnings for the Overview tab
  getDoctorStats = async (req, res) => {
    const doctorId = req.doctor._id

    // same service as the doctor's own dashboard (null = all chambers)
    const dashboard = await DoctorDashboardService.getDashboard(doctorId, null)

    // unpaid holds (pending_payment) are not counted
    const countOf = (status) => Appointment.countDocuments({ doctorId, status })
    const pending = await countOf(APPOINTMENT_STATUS.PENDING)
    const confirmed = await countOf(APPOINTMENT_STATUS.CONFIRMED)
    const completed = await countOf(APPOINTMENT_STATUS.COMPLETED)
    const cancelled = await countOf(APPOINTMENT_STATUS.CANCELLED)
    const noShow = await countOf(APPOINTMENT_STATUS.NO_SHOW)

    // only paid payments, refunded ones are not earnings
    const payments = await Payment.find({ doctorId, status: PAYMENT_STATUS.PAID }).select("doctorShare")
    let earnings = 0
    for (const payment of payments) {
      earnings = earnings + payment.doctorShare
    }

    return sendSuccess(res, STATUS.OK, "Doctor stats fetched successfully.", {
      stats: {
        rating: dashboard.stats.rating, // average of approved reviews
        reviewsCount: dashboard.stats.reviewsCount,
        today: dashboard.stats.today,
        patientsTreated: dashboard.stats.totalPatients,
        earnings,
        appointments: {
          total: pending + confirmed + completed + cancelled + noShow,
          pending,
          confirmed,
          completed,
          cancelled,
          noShow,
        },
        weekly: dashboard.weekly,
        patientsByChamber: dashboard.patientsByChamber,
      },
    })
  }

  // ================= DOCTOR ACTIVE / INACTIVE (toggle) =================
  // CHANGED: new, same as toggleHospitalActive. Inactive -> login blocked by authController,
  // open sessions stop at once (tokenVersion + 1, refresh token removed)
  toggleDoctorActive = async (req, res) => {
    const user = await findDoctorUser(req.params.userId)
    if (!user) {
      return sendError(res, STATUS.NOT_FOUND, "Doctor not found.")
    }

    const isActive = !user.isActive

    await User.findByIdAndUpdate(user._id, isActive ? { isActive } : { isActive, $inc: { tokenVersion: 1 } })
    if (!isActive) {
      await authService.deleteRefreshToken(user._id)
    }

    return sendSuccess(res, STATUS.OK, `Doctor account is now ${isActive ? "active" : "inactive"}.`, {
      userId: user._id,
      isActive,
    })
  }

  // ================= DOCTOR PERMANENT DELETE =================
  // CHANGED: new, same order as deleteHospital
  deleteDoctor = async (req, res) => {
    const user = await findDoctorUser(req.params.userId)
    if (!user) {
      return sendError(res, STATUS.NOT_FOUND, "Doctor not found.")
    }

    const doctor = await Doctor.findOne({ userId: user._id })

    if (doctor) {
      // 1. files in Cloudinary (documents + profile photo)
      for (const key of DOCTOR_DOCUMENT_KEYS) {
        await fileUploadService.deleteFile(doctor.documents?.[key]?.publicId)
      }
      await fileUploadService.deleteFile(doctor.profilePhoto?.publicId)

      // 2. everything that belongs to the doctor (chambers go -> hospitals no longer show this doctor)
      await Schedule.deleteMany({ doctorId: doctor._id })
      await Leave.deleteMany({ doctorId: doctor._id })
      await SpecialSchedule.deleteMany({ doctorId: doctor._id })
      await Chamber.deleteMany({ doctorId: doctor._id })
      await HospitalDoctor.deleteMany({ doctorId: doctor._id }) // CHANGED: removed from every hospital list

      // 3. the doctor record
      await doctor.deleteOne()
    }

    // 4. the login account + its Redis data
    await User.deleteOne({ _id: user._id })
    await authService.deleteRefreshToken(user._id)
    await authService.clearLoginAttempts(user.email)

    return sendSuccess(res, STATUS.OK, "Doctor deleted permanently.", { userId: user._id })
  }
}

module.exports = new AdminController()
