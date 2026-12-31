const crypto = require("crypto") // built into Node, makes the tracking token
const Ambulance = require("../../models/hospital/Ambulance")
const HospitalBed = require("../../models/hospital/HospitalBed")
const Patient = require("../../models/patient/Patient")
const EmergencyRequest = require("../../models/hospital/EmergencyRequest")
const EmergencyCase = require("../../models/hospital/EmergencyCase") // CHANGED: patient reached -> emergency card
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { createNotification } = require("../../services/common/notificationService")
const {
  REQUEST_POPULATE,
  REQUEST_LABELS,
  releaseHold,
  expireOldHolds,
  toRequestData,
  getTrackingLink,
} = require("../../services/common/emergencyRequestService")
const {
  STATUS,
  ROLES,
  NOTIFICATION_TYPES,
  AMBULANCE_STATUS,
  EMERGENCY_REQUEST_TYPES,
  EMERGENCY_REQUEST_STATUS,
  EMERGENCY_REQUEST_NEXT_STATUS,
  ACTIVE_EMERGENCY_REQUEST_STATUS,
  BED_HOLD_MINUTES,
  TRIP_PHASES,
  EMERGENCY_STATUS, // CHANGED
  ARRIVAL_MODES, // CHANGED
} = require("../../utils/constants.utils.js")

// CHANGED: new file, hospital's "Incoming requests" tab

// Only this hospital's record ("" or another hospital's id gives null) - same as emergencyController
const findMine = async (Model, id, hospitalId) => {
  if (!id) return null
  return Model.findOne({ _id: id, hospitalId })
}

// Tell the patient (in-app)
const notifyPatient = async (userId, message) => {
  await createNotification({
    userId,
    role: ROLES.PATIENT,
    type: NOTIFICATION_TYPES.EMERGENCY,
    message,
    link: "emergency",
  })
}

// Adds age / gender / blood group from the patient profile (if added) + the driver link
const addPatientDetails = async (requests) => {
  const userIds = requests.filter((request) => request.patientUserId).map((request) => request.patientUserId._id)
  const profiles = await Patient.find({ userId: { $in: userIds } }).select("userId age gender bloodGroup")

  return requests.map((request) => {
    const profile = profiles.find(
      (item) => request.patientUserId && String(item.userId) === String(request.patientUserId._id),
    )
    return {
      ...toRequestData(request),
      patientAge: profile ? profile.age : null,
      patientGender: profile ? profile.gender : "",
      patientBloodGroup: profile ? profile.bloodGroup : "",
      trackingLink: getTrackingLink(request), // only the hospital sees this
    }
  })
}

// CHANGED: patient reached -> make an emergency card, so the details stay until and after discharge
const addEmergencyCase = async (request, patientName) => {
  const isBed = request.type === EMERGENCY_REQUEST_TYPES.BED
  const isAmbulance = request.type === EMERGENCY_REQUEST_TYPES.AMBULANCE

  let profile = null
  if (request.patientUserId) {
    profile = await Patient.findOne({ userId: request.patientUserId._id }).select("age gender")
  }

  let ambulance = null
  if (request.ambulanceId) {
    ambulance = await Ambulance.findById(request.ambulanceId).select("vehicleNo")
  }

  // booked bed = already in the ward, the others are in the ER
  const status = isBed ? EMERGENCY_STATUS.ADMITTED : EMERGENCY_STATUS.ARRIVED

  await EmergencyCase.create({
    hospitalId: request.hospitalId,
    branchId: request.branchId,
    wardId: isBed ? request.wardId : null,
    patient: patientName,
    age: profile ? profile.age : null,
    gender: profile ? profile.gender : "Not known",
    caseType: "other", // hospital can change it in View details
    priority: "serious", // hospital can change it in View details
    complaint: request.note || "Emergency request from Seva patient",
    arrivalMode: isAmbulance ? ARRIVAL_MODES.AMBULANCE : ARRIVAL_MODES.WALK_IN,
    ambulanceNo: ambulance ? ambulance.vehicleNo : "",
    status,
    timeline: [{ status, note: isBed ? "Admitted to the booked bed" : "Patient reached the ER" }],
  })
}

class EmergencyRequestController {
  // ================= LIST =================
  // ?status=active -> only pending + accepted (the tab polls this every ~15s for live location)
  getRequests = async (req, res) => {
    await expireOldHolds({ hospitalId: req.hospital._id })

    const filter = { hospitalId: req.hospital._id }
    if (req.query.status === "active") {
      filter.status = { $in: ACTIVE_EMERGENCY_REQUEST_STATUS }
    }

    const requests = await EmergencyRequest.find(filter).sort({ createdAt: -1 }).limit(100).populate(REQUEST_POPULATE)

    return sendSuccess(res, STATUS.OK, "Emergency requests fetched successfully.", {
      requests: await addPatientDetails(requests),
    })
  }

  // ================= ACCEPT / REJECT / COMPLETE =================
  changeStatus = async (req, res) => {
    const { status, ambulanceId, wardId, hospitalNote } = req.body
    const hospitalName = req.hospital.hospitalName

    const request = await EmergencyRequest.findOne({ _id: req.params.id, hospitalId: req.hospital._id }).populate({
      path: "patientUserId",
      select: "name phone",
    })
    if (!request) {
      return sendError(res, STATUS.NOT_FOUND, "Request not found.")
    }

    if (!EMERGENCY_REQUEST_NEXT_STATUS[request.status].includes(status)) {
      return sendError(res, STATUS.BAD_REQUEST, `Can't change ${request.status} to ${status}.`)
    }

    const patientName = request.patientUserId ? request.patientUserId.name : "Patient"
    let patientMessage = ""

    // ----- ACCEPT -----
    if (status === EMERGENCY_REQUEST_STATUS.ACCEPTED) {
      // Ambulance: pick one of our free ambulances, it goes on duty (shows on the Ambulances page)
      if (request.type === EMERGENCY_REQUEST_TYPES.AMBULANCE) {
        const ambulance = await findMine(Ambulance, ambulanceId, req.hospital._id)
        if (!ambulance) {
          return sendError(res, STATUS.BAD_REQUEST, "Pick an ambulance to send.")
        }
        if (ambulance.status !== AMBULANCE_STATUS.AVAILABLE) {
          return sendError(res, STATUS.BAD_REQUEST, `${ambulance.vehicleNo} is not available right now.`)
        }

        ambulance.status = AMBULANCE_STATUS.ON_DUTY
        ambulance.trip = {
          patient: patientName,
          pickup: request.lat !== null ? `Map: ${request.lat}, ${request.lng}` : "Patient location",
          startedAt: new Date(),
        }
        await ambulance.save()

        request.ambulanceId = ambulance._id

        // Secret link for the driver (32 random letters/numbers, can't be guessed)
        request.trackingToken = crypto.randomBytes(16).toString("hex")
        request.tripPhase = TRIP_PHASES.TO_PATIENT

        patientMessage = `${hospitalName}: ambulance ${ambulance.vehicleNo} is on the way. Driver ${ambulance.driver}, ${ambulance.driverPhone}.`
      }

      // Bed: pick a ward of the same bed type, one bed is held for BED_HOLD_MINUTES
      if (request.type === EMERGENCY_REQUEST_TYPES.BED) {
        const ward = await findMine(HospitalBed, wardId, req.hospital._id)
        if (!ward) {
          return sendError(res, STATUS.BAD_REQUEST, "Pick a ward to hold the bed in.")
        }
        if (ward.category !== request.bedCategory) {
          return sendError(res, STATUS.BAD_REQUEST, `Pick a ${request.bedCategory} ward.`)
        }
        if (ward.occupied >= ward.total) {
          return sendError(res, STATUS.BAD_REQUEST, `${ward.name} has no free bed.`)
        }

        ward.occupied += 1
        await ward.save()

        request.wardId = ward._id
        request.expiresAt = new Date(Date.now() + BED_HOLD_MINUTES * 60 * 1000)
        patientMessage = `${hospitalName}: a bed in ${ward.name} is held for you for ${BED_HOLD_MINUTES} minutes.`
      }

      // I'm coming: nothing to hold, ER just gets ready
      if (request.type === EMERGENCY_REQUEST_TYPES.ARRIVAL) {
        patientMessage = `${hospitalName} ER knows you are coming and is getting ready.`
      }
    }

    // ----- REJECT -----
    if (status === EMERGENCY_REQUEST_STATUS.REJECTED) {
      request.trackingToken = undefined // no link (safe even if none)
      patientMessage = `${hospitalName} could not take your ${REQUEST_LABELS[request.type]}. Please try another hospital or call 112.`
    }

    // ----- COMPLETE -----
    // Patient reached: ambulance free again; held bed given back (ER admits the patient through Emergency cases)
    if (status === EMERGENCY_REQUEST_STATUS.COMPLETED) {
      await addEmergencyCase(request, patientName) // CHANGED: details go to the Emergency tabs

      // CHANGED: ambulance is free again. A booked bed stays occupied until Discharge
      if (request.type !== EMERGENCY_REQUEST_TYPES.BED) {
        await releaseHold(request)
      }
      request.trackingToken = undefined // driver's link stops working
      patientMessage = `${hospitalName}: your ${REQUEST_LABELS[request.type]} is complete.`
    }

    request.status = status
    request.hospitalNote = hospitalNote
    await request.save()

    if (request.patientUserId) {
      const extra = hospitalNote ? ` Note: ${hospitalNote}` : ""
      await notifyPatient(request.patientUserId._id, patientMessage + extra)
    }

    await request.populate(REQUEST_POPULATE)
    const [data] = await addPatientDetails([request])

    return sendSuccess(res, STATUS.OK, `${patientName}: request ${status}.`, { request: data })
  }
}

module.exports = new EmergencyRequestController()
