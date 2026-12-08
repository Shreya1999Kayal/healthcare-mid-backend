const EmergencyRequest = require("../../models/hospital/EmergencyRequest")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { createNotification } = require("../../services/common/notificationService")
const { getDistanceKm, getEtaMinutes } = require("../../utils/distance.utils.js")
const {
  STATUS,
  ROLES,
  NOTIFICATION_TYPES,
  EMERGENCY_REQUEST_TYPES,
  EMERGENCY_REQUEST_STATUS,
  TRIP_PHASES,
} = require("../../utils/constants.utils.js")

// CHANGED: new file - public driver page (no login, the token in the link is the key)

const TRIP_POPULATE = [
  { path: "hospitalId", select: "hospitalName userId" },
  { path: "branchId", select: "name address city phone lat lng" },
  { path: "patientUserId", select: "name phone" },
  { path: "ambulanceId", select: "vehicleNo" },
]

// Same 404 for a wrong, finished or cancelled link
const TRIP_CLOSED = "This trip link is closed or not valid."

// Token is 32 hex letters (crypto.randomBytes(16)); anything else is not a real link
const isValidToken = (token) => /^[0-9a-f]{32}$/.test(token)

// Only an open ambulance trip works; completed / cancelled ones have no token any more
const findOpenTrip = (token) =>
  EmergencyRequest.findOne({
    trackingToken: token,
    type: EMERGENCY_REQUEST_TYPES.AMBULANCE,
    status: EMERGENCY_REQUEST_STATUS.ACCEPTED,
  }).populate(TRIP_POPULATE)

// Where the driver should go now
const getTarget = (request) => {
  const branch = request.branchId
  if (request.tripPhase === TRIP_PHASES.TO_HOSPITAL) {
    return { lat: branch ? branch.lat : null, lng: branch ? branch.lng : null }
  }
  return { lat: request.lat, lng: request.lng }
}

// What the driver page gets (no hospital notes, no other patients)
const toTripData = (request) => {
  const branch = request.branchId
  const patient = request.patientUserId
  const target = getTarget(request)

  let distanceKm = null
  let etaMinutesLeft = null
  if (request.ambulanceLat !== null && target.lat !== null && target.lat !== undefined) {
    const km = getDistanceKm(request.ambulanceLat, request.ambulanceLng, target.lat, target.lng)
    distanceKm = Math.round(km * 10) / 10
    etaMinutesLeft = getEtaMinutes(km)
  }

  return {
    hospitalName: request.hospitalId ? request.hospitalId.hospitalName : "",
    vehicleNo: request.ambulanceId ? request.ambulanceId.vehicleNo : "",
    patientName: patient ? patient.name : "",
    patientPhone: patient ? patient.phone : "",
    note: request.note,
    pickupLat: request.lat,
    pickupLng: request.lng,
    branchName: branch ? branch.name : "",
    branchAddress: branch ? `${branch.address}, ${branch.city}` : "",
    branchPhone: branch ? branch.phone : "",
    branchLat: branch ? branch.lat : null,
    branchLng: branch ? branch.lng : null,
    tripPhase: request.tripPhase,
    tripStartedAt: request.tripStartedAt,
    pickedUpAt: request.pickedUpAt,
    ambulanceLat: request.ambulanceLat,
    ambulanceLng: request.ambulanceLng,
    ambulanceUpdatedAt: request.ambulanceUpdatedAt,
    distanceKm,
    etaMinutesLeft,
  }
}

// In-app message to the patient and the hospital
const notifyBoth = async (request, patientMessage, hospitalMessage) => {
  if (request.patientUserId) {
    await createNotification({
      userId: request.patientUserId._id,
      role: ROLES.PATIENT,
      type: NOTIFICATION_TYPES.EMERGENCY,
      message: patientMessage,
      link: "emergency",
    })
  }
  if (request.hospitalId) {
    await createNotification({
      userId: request.hospitalId.userId,
      role: ROLES.HOSPITAL,
      type: NOTIFICATION_TYPES.EMERGENCY,
      message: hospitalMessage,
      link: "emergency",
    })
  }
}

class TrackController {
  // ================= DRIVER OPENS THE LINK =================
  getTrip = async (req, res) => {
    const { token } = req.params
    if (!isValidToken(token)) {
      return sendError(res, STATUS.NOT_FOUND, TRIP_CLOSED, { code: "TRIP_CLOSED" })
    }

    const request = await findOpenTrip(token)
    if (!request) {
      return sendError(res, STATUS.NOT_FOUND, TRIP_CLOSED, { code: "TRIP_CLOSED" })
    }

    return sendSuccess(res, STATUS.OK, "Trip fetched successfully.", { trip: toTripData(request) })
  }

  // ================= DRIVER'S PHONE SENDS LOCATION =================
  updateLocation = async (req, res) => {
    const { token } = req.params
    if (!isValidToken(token)) {
      return sendError(res, STATUS.NOT_FOUND, TRIP_CLOSED, { code: "TRIP_CLOSED" })
    }

    const request = await findOpenTrip(token)
    if (!request) {
      return sendError(res, STATUS.NOT_FOUND, TRIP_CLOSED, { code: "TRIP_CLOSED" })
    }

    const isFirstUpdate = !request.tripStartedAt

    request.ambulanceLat = req.body.lat
    request.ambulanceLng = req.body.lng
    request.ambulanceUpdatedAt = new Date()
    if (isFirstUpdate) request.tripStartedAt = new Date()
    await request.save()

    // First location = trip started
    if (isFirstUpdate) {
      const vehicleNo = request.ambulanceId ? request.ambulanceId.vehicleNo : "Ambulance"
      const patientName = request.patientUserId ? request.patientUserId.name : "the patient"
      await notifyBoth(
        request,
        `${vehicleNo} has started. You can track it on the Emergency page.`,
        `${vehicleNo} started the trip to ${patientName}.`,
      )
    }

    return sendSuccess(res, STATUS.OK, "Location updated.", { trip: toTripData(request) })
  }

  // ================= PATIENT PICKED UP =================
  markPickedUp = async (req, res) => {
    const { token } = req.params
    if (!isValidToken(token)) {
      return sendError(res, STATUS.NOT_FOUND, TRIP_CLOSED, { code: "TRIP_CLOSED" })
    }

    const request = await findOpenTrip(token)
    if (!request) {
      return sendError(res, STATUS.NOT_FOUND, TRIP_CLOSED, { code: "TRIP_CLOSED" })
    }

    if (request.tripPhase === TRIP_PHASES.TO_HOSPITAL) {
      return sendError(res, STATUS.BAD_REQUEST, "Patient is already marked as picked up.")
    }

    request.tripPhase = TRIP_PHASES.TO_HOSPITAL
    request.pickedUpAt = new Date()
    await request.save()

    const branchName = request.branchId ? request.branchId.name : "the hospital"
    const patientName = request.patientUserId ? request.patientUserId.name : "Patient"
    await notifyBoth(
      request,
      `Ambulance picked you up and is going to ${branchName}.`,
      `${patientName} picked up, coming to ${branchName}.`,
    )

    return sendSuccess(res, STATUS.OK, "Marked as picked up.", { trip: toTripData(request) })
  }
}

module.exports = new TrackController()
