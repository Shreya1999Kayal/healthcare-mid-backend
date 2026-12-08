const Hospital = require("../../models/hospital/Hospital")
const Branch = require("../../models/hospital/Branch")
const HospitalBed = require("../../models/hospital/HospitalBed")
const Ambulance = require("../../models/hospital/Ambulance")
const EmergencyRequest = require("../../models/hospital/EmergencyRequest")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { createNotification } = require("../../services/common/notificationService")
const {
  REQUEST_POPULATE,
  REQUEST_LABELS,
  getVisibleHospitalIds,
  releaseHold,
  expireOldHolds,
  toRequestData,
} = require("../../services/common/emergencyRequestService")
const {
  STATUS,
  ROLES,
  NOTIFICATION_TYPES,
  BRANCH_STATUS,
  AMBULANCE_STATUS,
  EMERGENCY_REQUEST_TYPES,
  EMERGENCY_REQUEST_STATUS,
  ACTIVE_EMERGENCY_REQUEST_STATUS,
} = require("../../utils/constants.utils.js")

// CHANGED: new file, patient sends Request ambulance / I'm coming / Book bed

// Only this patient's request
const findMyRequest = (req) => EmergencyRequest.findOne({ _id: req.params.id, patientUserId: req.user._id })

// Tell the hospital (in-app)
const notifyHospital = async (hospitalId, message) => {
  const hospital = await Hospital.findById(hospitalId).select("userId")
  if (!hospital) return
  await createNotification({
    userId: hospital.userId,
    role: ROLES.HOSPITAL,
    type: NOTIFICATION_TYPES.EMERGENCY,
    message,
    link: "emergency",
  })
}

class PatientEmergencyRequestController {
  // ================= MY REQUESTS =================
  // React calls this every 15s while an ambulance is coming (to move the 🚑 pin)
  getMyRequests = async (req, res) => {
    await expireOldHolds({ patientUserId: req.user._id })

    const requests = await EmergencyRequest.find({ patientUserId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate(REQUEST_POPULATE)

    return sendSuccess(res, STATUS.OK, "Emergency requests fetched successfully.", {
      requests: requests.map(toRequestData),
    })
  }

  // ================= SEND REQUEST =================
  createRequest = async (req, res) => {
    const { hospitalId, branchId, type, bedCategory, etaMinutes, note, lat, lng } = req.body

    // Hospital must be visible to patients
    const visibleHospitalIds = await getVisibleHospitalIds()
    if (!visibleHospitalIds.some((id) => String(id) === hospitalId)) {
      return sendError(res, STATUS.NOT_FOUND, "Hospital not found.")
    }

    // Branch must be this hospital's active 24x7 ER
    const branch = await Branch.findOne({
      _id: branchId,
      hospitalId,
      status: BRANCH_STATUS.ACTIVE,
      emergency24x7: true,
    })
    if (!branch) {
      return sendError(res, STATUS.NOT_FOUND, "Emergency branch not found.")
    }
    if (!branch.erAccepting) {
      return sendError(res, STATUS.BAD_REQUEST, `${branch.name} is not accepting patients right now. Please try another hospital.`)
    }

    // Ambulance: needs a free ambulance + patient location
    if (type === EMERGENCY_REQUEST_TYPES.AMBULANCE) {
      const freeAmbulances = await Ambulance.countDocuments({ hospitalId, status: AMBULANCE_STATUS.AVAILABLE })
      if (freeAmbulances === 0) {
        return sendError(res, STATUS.BAD_REQUEST, "No ambulance is free right now. Please call 112.")
      }
      if (lat === null || lng === null) {
        return sendError(res, STATUS.BAD_REQUEST, "Allow location so the ambulance can find you.")
      }
    }

    // Bed: that bed type must have a free bed
    if (type === EMERGENCY_REQUEST_TYPES.BED) {
      const wards = await HospitalBed.find({ hospitalId, category: bedCategory })
      const freeBeds = wards.reduce((sum, ward) => sum + Math.max(0, ward.total - ward.occupied), 0)
      if (freeBeds === 0) {
        return sendError(res, STATUS.BAD_REQUEST, `No free ${bedCategory} bed right now.`)
      }
    }

    // One open request of the same type per hospital (stops double taps)
    const openRequest = await EmergencyRequest.findOne({
      patientUserId: req.user._id,
      hospitalId,
      type,
      status: { $in: ACTIVE_EMERGENCY_REQUEST_STATUS },
    })
    if (openRequest) {
      return sendError(res, STATUS.CONFLICT, `You already have an open ${REQUEST_LABELS[type]} here.`)
    }

    const request = await EmergencyRequest.create({
      patientUserId: req.user._id,
      hospitalId,
      branchId: branch._id,
      type,
      bedCategory: type === EMERGENCY_REQUEST_TYPES.BED ? bedCategory : undefined,
      etaMinutes,
      note,
      lat,
      lng,
      locationUpdatedAt: lat !== null ? new Date() : null,
    })

    await notifyHospital(hospitalId, `${req.user.name} sent an ${REQUEST_LABELS[type]} to ${branch.name}.`)

    await request.populate(REQUEST_POPULATE)

    return sendSuccess(res, STATUS.CREATED, "Request sent. The hospital will respond soon.", {
      request: toRequestData(request),
    })
  }

  // ================= CANCEL =================
  cancelRequest = async (req, res) => {
    const request = await findMyRequest(req)
    if (!request) {
      return sendError(res, STATUS.NOT_FOUND, "Request not found.")
    }

    if (!ACTIVE_EMERGENCY_REQUEST_STATUS.includes(request.status)) {
      return sendError(res, STATUS.BAD_REQUEST, "This request is already closed.")
    }

    // accepted -> give the ambulance / bed back
    if (request.status === EMERGENCY_REQUEST_STATUS.ACCEPTED) {
      await releaseHold(request)
    }

    request.status = EMERGENCY_REQUEST_STATUS.CANCELLED
    request.trackingToken = undefined // driver's link stops working
    await request.save()

    await notifyHospital(request.hospitalId, `${req.user.name} cancelled the ${REQUEST_LABELS[request.type]}.`)

    await request.populate(REQUEST_POPULATE)

    return sendSuccess(res, STATUS.OK, "Request cancelled.", { request: toRequestData(request) })
  }

  // ================= LIVE LOCATION =================
  // React sends this every ~30s while "Share live location" is on
  updateLocation = async (req, res) => {
    const request = await findMyRequest(req)
    if (!request) {
      return sendError(res, STATUS.NOT_FOUND, "Request not found.")
    }

    if (!ACTIVE_EMERGENCY_REQUEST_STATUS.includes(request.status)) {
      return sendError(res, STATUS.BAD_REQUEST, "This request is closed, location sharing stopped.")
    }

    request.lat = req.body.lat
    request.lng = req.body.lng
    request.locationUpdatedAt = new Date()
    await request.save()

    return sendSuccess(res, STATUS.OK, "Location updated.", {
      id: request._id,
      lat: request.lat,
      lng: request.lng,
      locationUpdatedAt: request.locationUpdatedAt,
    })
  }
}

module.exports = new PatientEmergencyRequestController()
