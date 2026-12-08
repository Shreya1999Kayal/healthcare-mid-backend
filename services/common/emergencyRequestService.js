const User = require("../../models/user/User")
const Hospital = require("../../models/hospital/Hospital")
const Ambulance = require("../../models/hospital/Ambulance")
const HospitalBed = require("../../models/hospital/HospitalBed")
const EmergencyRequest = require("../../models/hospital/EmergencyRequest")
const { createNotification } = require("./notificationService")
const { getDistanceKm, getEtaMinutes } = require("../../utils/distance.utils.js")
const {
  ROLES,
  APPROVAL_STATUS,
  AMBULANCE_STATUS,
  NOTIFICATION_TYPES,
  EMERGENCY_REQUEST_TYPES,
  EMERGENCY_REQUEST_STATUS,
  TRIP_PHASES,
  TRACK_STALE_SECONDS,
} = require("../../utils/constants.utils.js")

// CHANGED: new file, helpers used by the patient and hospital request controllers

// Names shown on both sides
const REQUEST_POPULATE = [
  { path: "hospitalId", select: "hospitalName emergencyPhone userId" },
  { path: "branchId", select: "name address city phone lat lng" },
  { path: "patientUserId", select: "name phone" },
  { path: "ambulanceId", select: "vehicleNo driver driverPhone" },
  { path: "wardId", select: "name category" },
]

// Words used in messages
const REQUEST_LABELS = {
  ambulance: "ambulance request",
  arrival: "\"I'm coming\" alert",
  bed: "bed booking",
}

// Same rule as patientEmergencyController: only approved + active hospitals
const getVisibleHospitalIds = async () => {
  const users = await User.find({
    role: ROLES.HOSPITAL,
    approvalStatus: APPROVAL_STATUS.APPROVED,
    isActive: true,
    isBlocked: false,
    isDeleted: false,
  }).select("_id")
  const hospitals = await Hospital.find({ userId: { $in: users.map((user) => user._id) } }).select("_id")
  return hospitals.map((hospital) => hospital._id)
}

// Gives back what an accepted request was holding (call BEFORE populate)
const releaseHold = async (request) => {
  if (request.ambulanceId) {
    const ambulance = await Ambulance.findById(request.ambulanceId)
    if (ambulance && ambulance.status === AMBULANCE_STATUS.ON_DUTY) {
      ambulance.status = AMBULANCE_STATUS.AVAILABLE
      ambulance.trip = null
      await ambulance.save()
    }
  }

  if (request.wardId) {
    const ward = await HospitalBed.findById(request.wardId)
    if (ward && ward.occupied > 0) {
      ward.occupied -= 1
      await ward.save()
    }
  }
}

// Bed holds past their time -> expired + bed back. Runs when a list is opened (no cron job)
const expireOldHolds = async (filter) => {
  const oldRequests = await EmergencyRequest.find({
    ...filter,
    type: EMERGENCY_REQUEST_TYPES.BED,
    status: EMERGENCY_REQUEST_STATUS.ACCEPTED,
    expiresAt: { $lt: new Date() },
  })

  for (const request of oldRequests) {
    await releaseHold(request)
    request.status = EMERGENCY_REQUEST_STATUS.EXPIRED
    await request.save()

    await createNotification({
      userId: request.patientUserId,
      role: ROLES.PATIENT,
      type: NOTIFICATION_TYPES.EMERGENCY,
      message: "Your bed hold time is over. Book again if you still need a bed.",
      link: "emergency",
    })
  }
}

// value is set (0 is a real value, so we can't just use "if (value)")
const hasValue = (value) => value !== null && value !== undefined

// How far the ambulance is and how long it needs
// to-patient -> distance to the patient, to-hospital -> distance to the ER branch
const getTripProgress = (request) => {
  const empty = { distanceKm: null, etaMinutesLeft: null, isSignalLost: false }

  if (request.status !== EMERGENCY_REQUEST_STATUS.ACCEPTED) return empty
  if (!hasValue(request.ambulanceLat) || !hasValue(request.ambulanceLng)) return empty // driver not started yet

  const secondsSinceUpdate = (Date.now() - new Date(request.ambulanceUpdatedAt).getTime()) / 1000
  const isSignalLost = secondsSinceUpdate > TRACK_STALE_SECONDS

  const branch = request.branchId
  const goingToHospital = request.tripPhase === TRIP_PHASES.TO_HOSPITAL
  const targetLat = goingToHospital ? (branch ? branch.lat : null) : request.lat
  const targetLng = goingToHospital ? (branch ? branch.lng : null) : request.lng

  if (!hasValue(targetLat) || !hasValue(targetLng)) return { ...empty, isSignalLost } // target has no pin

  const km = getDistanceKm(request.ambulanceLat, request.ambulanceLng, targetLat, targetLng)

  return {
    distanceKm: Math.round(km * 10) / 10, // 1 decimal, e.g. 2.4
    etaMinutesLeft: getEtaMinutes(km),
    isSignalLost,
  }
}

// What React gets (populated request). trackingToken is NEVER sent here.
const toRequestData = (request) => {
  const hospital = request.hospitalId
  const branch = request.branchId
  const patient = request.patientUserId
  const ambulance = request.ambulanceId
  const ward = request.wardId

  return {
    id: request._id,
    type: request.type,
    status: request.status,
    bedCategory: request.bedCategory || "",
    etaMinutes: request.etaMinutes,
    note: request.note,
    hospitalNote: request.hospitalNote,
    lat: request.lat,
    lng: request.lng,
    locationUpdatedAt: request.locationUpdatedAt,
    hospitalId: hospital ? hospital._id : "",
    hospitalName: hospital ? hospital.hospitalName : "",
    emergencyPhone: hospital ? hospital.emergencyPhone : "",
    branchId: branch ? branch._id : "",
    branchName: branch ? branch.name : "",
    branchAddress: branch ? `${branch.address}, ${branch.city}` : "",
    branchPhone: branch ? branch.phone : "",
    branchLat: branch ? branch.lat : null,
    branchLng: branch ? branch.lng : null,
    patientName: patient ? patient.name : "",
    patientPhone: patient ? patient.phone : "",
    ambulance: ambulance
      ? { vehicleNo: ambulance.vehicleNo, driver: ambulance.driver, driverPhone: ambulance.driverPhone }
      : null,
    wardName: ward ? ward.name : "",
    expiresAt: request.expiresAt,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,

    // Live ambulance
    ambulanceLat: request.ambulanceLat,
    ambulanceLng: request.ambulanceLng,
    ambulanceUpdatedAt: request.ambulanceUpdatedAt,
    tripStartedAt: request.tripStartedAt,
    pickedUpAt: request.pickedUpAt,
    tripPhase: request.tripPhase,
    ...getTripProgress(request), // distanceKm, etaMinutesLeft, isSignalLost
  }
}

// Link the hospital sends to the driver on WhatsApp (hospital only)
const getTrackingLink = (request) => {
  if (!request.trackingToken) return ""
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173" // FRONTEND_URL already in your .env (app.js uses it)
  return `${frontendUrl}/track/${request.trackingToken}`
}

module.exports = {
  REQUEST_POPULATE,
  REQUEST_LABELS,
  getVisibleHospitalIds,
  releaseHold,
  expireOldHolds,
  toRequestData,
  getTrackingLink,
}
