const Ambulance = require("../../models/hospital/Ambulance")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, AMBULANCE_STATUS } = require("../../utils/constants.utils.js")

// CHANGED: what React gets for one ambulance (same shape as AmbulanceVehicle)
const toAmbulanceData = (ambulance) => ({
  id: ambulance._id,
  vehicleNo: ambulance.vehicleNo,
  type: ambulance.type,
  driver: ambulance.driver,
  driverPhone: ambulance.driverPhone,
  equipment: ambulance.equipment,
  lastServiced: ambulance.lastServiced.toISOString().slice(0, 10), // "yyyy-mm-dd" for the date input
  status: ambulance.status,
  trip: ambulance.trip
    ? { patient: ambulance.trip.patient, pickup: ambulance.trip.pickup, startedAt: ambulance.trip.startedAt }
    : undefined,
})

// Only this hospital's ambulance (another hospital's id gives "not found")
const findMyAmbulance = (req) => Ambulance.findOne({ _id: req.params.id, hospitalId: req.hospital._id })

class AmbulanceController {
  // ================= LIST =================
  // No mock data: a new hospital gets an empty list
  getAmbulances = async (req, res) => {
    const ambulances = await Ambulance.find({ hospitalId: req.hospital._id }).sort({ createdAt: 1 })

    return sendSuccess(res, STATUS.OK, "Ambulances fetched successfully.", { ambulances: ambulances.map(toAmbulanceData) })
  }

  // ================= ADD =================
  // New ambulance is always "available"
  createAmbulance = async (req, res) => {
    const ambulance = await Ambulance.create({
      ...req.body,
      hospitalId: req.hospital._id,
    })

    return sendSuccess(res, STATUS.CREATED, `${ambulance.vehicleNo} added.`, { ambulance: toAmbulanceData(ambulance) })
  }

  // ================= EDIT =================
  // Only the form fields change, status and trip stay the same
  updateAmbulance = async (req, res) => {
    const ambulance = await findMyAmbulance(req)
    if (!ambulance) {
      return sendError(res, STATUS.NOT_FOUND, "Ambulance not found.")
    }

    ambulance.set(req.body)
    await ambulance.save()

    return sendSuccess(res, STATUS.OK, `${ambulance.vehicleNo} updated.`, { ambulance: toAmbulanceData(ambulance) })
  }

  // ================= DISPATCH (available -> on-duty) =================
  dispatchAmbulance = async (req, res) => {
    const ambulance = await findMyAmbulance(req)
    if (!ambulance) {
      return sendError(res, STATUS.NOT_FOUND, "Ambulance not found.")
    }

    if (ambulance.status !== AMBULANCE_STATUS.AVAILABLE) {
      return sendError(res, STATUS.BAD_REQUEST, `${ambulance.vehicleNo} is not available right now.`)
    }

    ambulance.status = AMBULANCE_STATUS.ON_DUTY
    ambulance.trip = { patient: req.body.patient, pickup: req.body.pickup, startedAt: new Date() }
    await ambulance.save()

    return sendSuccess(res, STATUS.OK, `${ambulance.vehicleNo} sent to ${req.body.pickup}.`, {
      ambulance: toAmbulanceData(ambulance),
    })
  }

  // ================= COMPLETE TRIP (on-duty -> available) =================
  completeTrip = async (req, res) => {
    const ambulance = await findMyAmbulance(req)
    if (!ambulance) {
      return sendError(res, STATUS.NOT_FOUND, "Ambulance not found.")
    }

    if (ambulance.status !== AMBULANCE_STATUS.ON_DUTY) {
      return sendError(res, STATUS.BAD_REQUEST, `${ambulance.vehicleNo} is not on a trip.`)
    }

    ambulance.status = AMBULANCE_STATUS.AVAILABLE
    ambulance.trip = null
    await ambulance.save()

    return sendSuccess(res, STATUS.OK, `${ambulance.vehicleNo} is back and available.`, {
      ambulance: toAmbulanceData(ambulance),
    })
  }

  // ================= MAINTENANCE / BACK IN SERVICE =================
  changeStatus = async (req, res) => {
    const ambulance = await findMyAmbulance(req)
    if (!ambulance) {
      return sendError(res, STATUS.NOT_FOUND, "Ambulance not found.")
    }

    if (ambulance.status === AMBULANCE_STATUS.ON_DUTY) {
      return sendError(res, STATUS.BAD_REQUEST, `Complete the trip of ${ambulance.vehicleNo} first.`)
    }

    if (ambulance.status === req.body.status) {
      return sendError(res, STATUS.BAD_REQUEST, `${ambulance.vehicleNo} is already ${req.body.status}.`)
    }

    ambulance.status = req.body.status
    await ambulance.save()

    const message =
      req.body.status === AMBULANCE_STATUS.MAINTENANCE
        ? `${ambulance.vehicleNo} sent to maintenance.`
        : `${ambulance.vehicleNo} is back in service.`

    return sendSuccess(res, STATUS.OK, message, { ambulance: toAmbulanceData(ambulance) })
  }

  // ================= DELETE =================
  // Same rule as the card: can't delete while on a trip
  deleteAmbulance = async (req, res) => {
    const ambulance = await findMyAmbulance(req)
    if (!ambulance) {
      return sendError(res, STATUS.NOT_FOUND, "Ambulance not found.")
    }

    if (ambulance.status === AMBULANCE_STATUS.ON_DUTY) {
      return sendError(res, STATUS.BAD_REQUEST, `Complete the trip before deleting ${ambulance.vehicleNo}.`)
    }

    await ambulance.deleteOne()

    return sendSuccess(res, STATUS.OK, `${ambulance.vehicleNo} deleted.`, { id: ambulance._id })
  }
}

module.exports = new AmbulanceController()
