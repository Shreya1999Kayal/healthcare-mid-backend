const EmergencyCase = require("../../models/hospital/EmergencyCase")
const Branch = require("../../models/hospital/Branch")
const Department = require("../../models/hospital/Department")
const HospitalBed = require("../../models/hospital/HospitalBed")
const Ambulance = require("../../models/hospital/Ambulance")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const {
  STATUS,
  ARRIVAL_MODES,
  EMERGENCY_STATUS,
  EMERGENCY_NEXT_STATUS,
  ACTIVE_EMERGENCY_STATUS,
  AMBULANCE_STATUS,
  BRANCH_STATUS,
  DEPARTMENT_STATUS,
} = require("../../utils/constants.utils.js")

// CHANGED: names shown on the card (branch, department, ward)
const CASE_POPULATE = [
  { path: "branchId", select: "name" },
  { path: "departmentId", select: "name" },
  { path: "wardId", select: "name" },
]

// CHANGED: what React gets for one case (same shape as EmergencyCase in React)
const toCaseData = (item) => ({
  id: item._id,
  patient: item.patient,
  age: item.age ?? undefined,
  gender: item.gender,
  caseType: item.caseType,
  priority: item.priority,
  complaint: item.complaint,
  arrivalMode: item.arrivalMode,
  ambulanceNo: item.ambulanceNo,
  ambulanceId: item.ambulanceId ? String(item.ambulanceId) : "",
  branchId: item.branchId ? item.branchId._id : "",
  branchName: item.branchId ? item.branchId.name : "",
  departmentId: item.departmentId ? item.departmentId._id : "",
  departmentName: item.departmentId ? item.departmentId.name : "",
  wardName: item.wardId ? item.wardId.name : "",
  assignedDoctor: item.assignedDoctor,
  transferTo: item.transferTo,
  status: item.status,
  reportedAt: item.createdAt,
  timeline: item.timeline.map((line) => ({ status: line.status, note: line.note, at: line.at })),
})

// Only this hospital's record ("" or another hospital's id gives null)
const findMine = async (Model, id, hospitalId) => {
  if (!id) return null
  return Model.findOne({ _id: id, hospitalId })
}

// Only this hospital's case
const findMyCase = (req) => EmergencyCase.findOne({ _id: req.params.id, hospitalId: req.hospital._id })

// Branch must be active, department (if picked) must be open
const getBranchAndDepartment = async (req) => {
  const branch = await findMine(Branch, req.body.branchId, req.hospital._id)
  if (!branch || branch.status !== BRANCH_STATUS.ACTIVE) {
    return { error: "Pick an active branch." }
  }

  const department = await findMine(Department, req.body.departmentId, req.hospital._id)
  if (req.body.departmentId && (!department || department.status !== DEPARTMENT_STATUS.OPEN)) {
    return { error: "Pick an open department." }
  }

  return { branch, department }
}

// Case closed -> our ambulance is available again
const freeAmbulance = async (ambulanceId) => {
  const ambulance = await Ambulance.findById(ambulanceId)
  if (ambulance && ambulance.status === AMBULANCE_STATUS.ON_DUTY) {
    ambulance.status = AMBULANCE_STATUS.AVAILABLE
    ambulance.trip = null
    await ambulance.save()
  }
}

class EmergencyController {
  // ================= LIST =================
  // No mock data: a new hospital gets an empty list
  getCases = async (req, res) => {
    const cases = await EmergencyCase.find({ hospitalId: req.hospital._id })
      .sort({ createdAt: -1 })
      .populate(CASE_POPULATE)

    return sendSuccess(res, STATUS.OK, "Emergency cases fetched successfully.", {
      emergencyCases: cases.map(toCaseData),
    })
  }

  // ================= ONE CASE =================
  getCase = async (req, res) => {
    const item = await findMyCase(req).populate(CASE_POPULATE)
    if (!item) {
      return sendError(res, STATUS.NOT_FOUND, "Emergency case not found.")
    }

    return sendSuccess(res, STATUS.OK, "Emergency case fetched successfully.", { emergencyCase: toCaseData(item) })
  }

  // ================= REGISTER =================
  // Ambulance -> "incoming", walk-in / referral -> "arrived"
  createCase = async (req, res) => {
    const { arrivalMode, ambulanceId, ambulanceNo, pickup } = req.body

    const { error, branch, department } = await getBranchAndDepartment(req)
    if (error) {
      return sendError(res, STATUS.BAD_REQUEST, error)
    }

    const isAmbulance = arrivalMode === ARRIVAL_MODES.AMBULANCE

    // Diverting branch takes no new ambulances (walk-ins are still seen)
    if (isAmbulance && !branch.erAccepting) {
      return sendError(res, STATUS.BAD_REQUEST, `${branch.name} is diverting ambulances right now.`)
    }

    if (isAmbulance && !ambulanceId && !ambulanceNo) {
      return sendError(res, STATUS.BAD_REQUEST, "Pick our ambulance or write the ambulance number.")
    }

    // Our own ambulance must be free and needs a pickup place for its trip
    let ambulance = null
    if (isAmbulance && ambulanceId) {
      ambulance = await findMine(Ambulance, ambulanceId, req.hospital._id)
      if (!ambulance) {
        return sendError(res, STATUS.NOT_FOUND, "Ambulance not found.")
      }
      if (ambulance.status !== AMBULANCE_STATUS.AVAILABLE) {
        return sendError(res, STATUS.BAD_REQUEST, `${ambulance.vehicleNo} is not available right now.`)
      }
      if (!pickup) {
        return sendError(res, STATUS.BAD_REQUEST, "Pickup place is required for our ambulance.")
      }
    }

    const status = isAmbulance ? EMERGENCY_STATUS.INCOMING : EMERGENCY_STATUS.ARRIVED

    const item = await EmergencyCase.create({
      hospitalId: req.hospital._id,
      branchId: branch._id,
      departmentId: department ? department._id : null,
      ambulanceId: ambulance ? ambulance._id : null,
      patient: req.body.patient || "Unknown",
      age: req.body.age ?? null,
      gender: req.body.gender || "Not known",
      caseType: req.body.caseType,
      priority: req.body.priority,
      complaint: req.body.complaint,
      arrivalMode,
      ambulanceNo: ambulance ? ambulance.vehicleNo : isAmbulance ? ambulanceNo : "",
      status,
      timeline: [{ status, note: isAmbulance ? "Registered, ambulance on the way" : "Registered, patient is in the ER" }],
    })

    // Our ambulance goes on this case (shows on the Ambulances page)
    if (ambulance) {
      ambulance.status = AMBULANCE_STATUS.ON_DUTY
      ambulance.trip = { patient: item.patient, pickup, startedAt: new Date() }
      await ambulance.save()
    }

    await item.populate(CASE_POPULATE)

    return sendSuccess(res, STATUS.CREATED, `Emergency case registered for ${item.patient}.`, {
      emergencyCase: toCaseData(item),
    })
  }

  // ================= EDIT =================
  // Only while the case is active; how the patient came can't change
  updateCase = async (req, res) => {
    const item = await findMyCase(req)
    if (!item) {
      return sendError(res, STATUS.NOT_FOUND, "Emergency case not found.")
    }

    if (!ACTIVE_EMERGENCY_STATUS.includes(item.status)) {
      return sendError(res, STATUS.BAD_REQUEST, "A closed case can't be edited.")
    }

    const { error, branch, department } = await getBranchAndDepartment(req)
    if (error) {
      return sendError(res, STATUS.BAD_REQUEST, error)
    }

    item.set({
      patient: req.body.patient || "Unknown",
      age: req.body.age ?? null,
      gender: req.body.gender || "Not known",
      caseType: req.body.caseType,
      priority: req.body.priority,
      complaint: req.body.complaint,
      branchId: branch._id,
      departmentId: department ? department._id : null,
    })
    await item.save()
    await item.populate(CASE_POPULATE)

    return sendSuccess(res, STATUS.OK, `${item.patient}: details updated.`, { emergencyCase: toCaseData(item) })
  }

  // ================= DEPARTMENT + DOCTOR =================
  assignCase = async (req, res) => {
    const item = await findMyCase(req)
    if (!item) {
      return sendError(res, STATUS.NOT_FOUND, "Emergency case not found.")
    }

    if (!ACTIVE_EMERGENCY_STATUS.includes(item.status)) {
      return sendError(res, STATUS.BAD_REQUEST, "A closed case can't be changed.")
    }

    const department = await findMine(Department, req.body.departmentId, req.hospital._id)
    if (req.body.departmentId && (!department || department.status !== DEPARTMENT_STATUS.OPEN)) {
      return sendError(res, STATUS.BAD_REQUEST, "Pick an open department.")
    }

    item.departmentId = department ? department._id : null
    item.assignedDoctor = req.body.assignedDoctor
    await item.save()
    await item.populate(CASE_POPULATE)

    const message = item.assignedDoctor
      ? `${item.assignedDoctor} assigned to ${item.patient}.`
      : `${item.patient}: department updated.`

    return sendSuccess(res, STATUS.OK, message, { emergencyCase: toCaseData(item) })
  }

  // ================= STATUS =================
  // Admit takes a bed, closing frees our ambulance, every step adds a timeline line
  changeStatus = async (req, res) => {
    const { status, wardId, departmentId, transferTo, note } = req.body

    const item = await findMyCase(req)
    if (!item) {
      return sendError(res, STATUS.NOT_FOUND, "Emergency case not found.")
    }

    if (!EMERGENCY_NEXT_STATUS[item.status].includes(status)) {
      return sendError(res, STATUS.BAD_REQUEST, `Can't change ${item.status} to ${status}.`)
    }

    if (status === EMERGENCY_STATUS.IN_TREATMENT && !item.assignedDoctor) {
      return sendError(res, STATUS.BAD_REQUEST, "Assign a doctor first.")
    }

    let autoNote = ""

    if (status === EMERGENCY_STATUS.ARRIVED) {
      autoNote = "Patient reached the ER"
    }

    if (status === EMERGENCY_STATUS.IN_TREATMENT) {
      autoNote = `Treatment started by ${item.assignedDoctor}`
    }

    if (status === EMERGENCY_STATUS.ADMITTED) {
      const department = await findMine(Department, departmentId || item.departmentId, req.hospital._id)
      if (!department || department.status !== DEPARTMENT_STATUS.OPEN) {
        return sendError(res, STATUS.BAD_REQUEST, "Pick an open department to admit.")
      }

      const ward = await findMine(HospitalBed, wardId, req.hospital._id)
      if (!ward) {
        return sendError(res, STATUS.BAD_REQUEST, "Pick a ward to admit.")
      }
      if (ward.occupied >= ward.total) {
        return sendError(res, STATUS.BAD_REQUEST, `${ward.name} has no free bed.`)
      }

      // Beds and ICU count goes down
      ward.occupied += 1
      await ward.save()

      item.departmentId = department._id
      item.wardId = ward._id
      autoNote = `Admitted to ${ward.name} (${department.name})`
    }

    if (status === EMERGENCY_STATUS.DISCHARGED) {
      autoNote = "Sent home from the ER"
    }

    if (status === EMERGENCY_STATUS.TRANSFERRED) {
      if (!transferTo) {
        return sendError(res, STATUS.BAD_REQUEST, "Write the hospital the patient is moved to.")
      }
      item.transferTo = transferTo
      autoNote = `Moved to ${transferTo}`
    }

    item.status = status
    item.timeline.push({ status, note: note || autoNote })
    await item.save()

    // Case closed -> our ambulance is free again
    if (!ACTIVE_EMERGENCY_STATUS.includes(status) && item.ambulanceId) {
      await freeAmbulance(item.ambulanceId)
    }

    await item.populate(CASE_POPULATE)

    return sendSuccess(res, STATUS.OK, `${item.patient}: ${status.replace("-", " ")}.`, {
      emergencyCase: toCaseData(item),
    })
  }

  // ================= ER STATUS PER BRANCH =================
  changeErStatus = async (req, res) => {
    const branch = await Branch.findOne({ _id: req.params.id, hospitalId: req.hospital._id })
    if (!branch) {
      return sendError(res, STATUS.NOT_FOUND, "Branch not found.")
    }

    if (branch.status !== BRANCH_STATUS.ACTIVE) {
      return sendError(res, STATUS.BAD_REQUEST, "Turn the branch on first.")
    }

    branch.erAccepting = req.body.accepting
    await branch.save()

    const message = branch.erAccepting
      ? `${branch.name} is accepting patients again.`
      : `${branch.name} set to diverting.`

    return sendSuccess(res, STATUS.OK, message, { id: branch._id, erAccepting: branch.erAccepting })
  }
}

module.exports = new EmergencyController()
