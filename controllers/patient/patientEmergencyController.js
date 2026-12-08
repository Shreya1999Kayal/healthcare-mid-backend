const mongoose = require("mongoose")
const User = require("../../models/user/User")
const Hospital = require("../../models/hospital/Hospital")
const Branch = require("../../models/hospital/Branch")
const HospitalBed = require("../../models/hospital/HospitalBed")
const Ambulance = require("../../models/hospital/Ambulance")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, APPROVAL_STATUS, BRANCH_STATUS, AMBULANCE_STATUS } = require("../../utils/constants.utils.js")

// CHANGED: new file, patient Emergency section (read-only)
// Patient sees ER branches, free beds and free ambulances of visible hospitals.
// EmergencyCase is NOT used here: it holds other patients' private case data.

// Same rule as patientDoctorController: only approved + active hospitals are shown to patients
const VISIBLE_HOSPITAL_USER = {
  role: ROLES.HOSPITAL,
  approvalStatus: APPROVAL_STATUS.APPROVED,
  isActive: true,
  isBlocked: false,
  isDeleted: false,
}

// Hospital _ids whose login account is visible (same as patientDoctorController)
const getVisibleHospitalIds = async () => {
  const users = await User.find(VISIBLE_HOSPITAL_USER).select("_id")
  const hospitals = await Hospital.find({ userId: { $in: users.map((user) => user._id) } }).select("_id")
  return hospitals.map((hospital) => hospital._id)
}

// Only branches that run a 24x7 ER and are turned on
const ER_BRANCH_FILTER = { status: BRANCH_STATUS.ACTIVE, emergency24x7: true }

// One branch for React (no manager name)
const toBranchData = (branch) => ({
  id: branch._id,
  name: branch.name,
  city: branch.city,
  address: branch.address,
  pincode: branch.pincode,
  phone: branch.phone,
  erAccepting: branch.erAccepting,
  lat: branch.lat ?? null, // CHANGED: patient map pin + Get directions
  lng: branch.lng ?? null, // CHANGED
})

// Free beds per category: total - occupied, all wards of one category added together
const getFreeBeds = (wards) => {
  const beds = []
  wards.forEach((ward) => {
    const free = Math.max(0, ward.total - ward.occupied)
    const found = beds.find((bed) => bed.category === ward.category)
    if (found) {
      found.free = found.free + free
      found.total = found.total + ward.total
    } else {
      beds.push({ category: ward.category, free, total: ward.total })
    }
  })
  return beds
}

// One hospital card for React
const toEmergencyHospital = (hospital, branches, wards, ambulances) => {
  const beds = getFreeBeds(wards)
  return {
    id: hospital._id,
    hospitalName: hospital.hospitalName,
    emergencyPhone: hospital.emergencyPhone,
    city: hospital.city,
    address: hospital.address,
    branches: branches.map(toBranchData),
    beds,
    totalFreeBeds: beds.reduce((sum, bed) => sum + bed.free, 0),
    ambulancesAvailable: ambulances.length,
    isAccepting: branches.some((branch) => branch.erAccepting), // at least one branch takes patients
  }
}

// Builds cards for the given hospital ids (4 queries in total, not one per hospital)
const getEmergencyHospitals = async (hospitalIds) => {
  const hospitals = await Hospital.find({ _id: { $in: hospitalIds } }).select(
    "hospitalName emergencyPhone city address",
  )
  const branches = await Branch.find({ hospitalId: { $in: hospitalIds }, ...ER_BRANCH_FILTER }).sort({ isMain: -1 })
  const wards = await HospitalBed.find({ hospitalId: { $in: hospitalIds } }).select("hospitalId category total occupied")
  const ambulances = await Ambulance.find({
    hospitalId: { $in: hospitalIds },
    status: AMBULANCE_STATUS.AVAILABLE,
  }).select("hospitalId") // only the count is sent, no driver / trip

  const result = []
  hospitals.forEach((hospital) => {
    const id = String(hospital._id)
    const myBranches = branches.filter((branch) => String(branch.hospitalId) === id)
    if (myBranches.length === 0) return // no ER branch -> not shown

    const myWards = wards.filter((ward) => String(ward.hospitalId) === id)
    const myAmbulances = ambulances.filter((ambulance) => String(ambulance.hospitalId) === id)
    result.push(toEmergencyHospital(hospital, myBranches, myWards, myAmbulances))
  })
  return result
}

class PatientEmergencyController {
  // ================= ALL EMERGENCY HOSPITALS (search + filters) =================
  getEmergencyHospitals = async (req, res) => {
    const search = (req.query.search || "").trim().toLowerCase()
    const city = req.query.city || ""
    const acceptingOnly = req.query.acceptingOnly === "true" // query values come as strings

    const visibleHospitalIds = await getVisibleHospitalIds()
    const hospitals = await getEmergencyHospitals(visibleHospitalIds)

    const result = hospitals.filter((hospital) => {
      if (search && !hospital.hospitalName.toLowerCase().includes(search)) return false
      if (city && !hospital.branches.some((branch) => branch.city === city)) return false
      if (acceptingOnly && !hospital.isAccepting) return false
      return true
    })

    // accepting hospitals first, then more free beds first
    result.sort((a, b) => {
      if (a.isAccepting !== b.isAccepting) return a.isAccepting ? -1 : 1
      return b.totalFreeBeds - a.totalFreeBeds
    })

    return sendSuccess(res, STATUS.OK, "Emergency hospitals fetched successfully.", {
      hospitals: result,
      total: result.length,
    })
  }

  // ================= CITY DROPDOWN =================
  getFilterOptions = async (req, res) => {
    const visibleHospitalIds = await getVisibleHospitalIds()
    const branches = await Branch.find({ hospitalId: { $in: visibleHospitalIds }, ...ER_BRANCH_FILTER }).select("city")

    const cities = []
    branches.forEach((branch) => {
      if (branch.city && !cities.includes(branch.city)) cities.push(branch.city)
    })

    return sendSuccess(res, STATUS.OK, "Filter options fetched successfully.", { cities: cities.sort() })
  }

  // ================= ONE HOSPITAL =================
  getEmergencyHospitalById = async (req, res) => {
    const { hospitalId } = req.params
    if (!mongoose.Types.ObjectId.isValid(hospitalId)) {
      return sendError(res, STATUS.BAD_REQUEST, "Invalid hospital id.")
    }

    // hidden hospital -> same 404, so the URL can't be opened directly
    const visibleHospitalIds = await getVisibleHospitalIds()
    const isVisible = visibleHospitalIds.some((id) => String(id) === hospitalId)
    if (!isVisible) {
      return sendError(res, STATUS.NOT_FOUND, "Hospital not found.")
    }

    const hospitals = await getEmergencyHospitals([hospitalId])
    if (hospitals.length === 0) {
      return sendError(res, STATUS.NOT_FOUND, "This hospital has no emergency branch.")
    }

    return sendSuccess(res, STATUS.OK, "Emergency hospital fetched successfully.", { hospital: hospitals[0] })
  }
}

module.exports = new PatientEmergencyController()
