const HospitalBed = require("../../models/hospital/HospitalBed")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")

// CHANGED: what React gets for one ward (same shape as HospitalWard)
const toWardData = (ward) => ({
  id: ward._id,
  name: ward.name,
  category: ward.category,
  floor: ward.floor,
  total: ward.total,
  occupied: ward.occupied,
  pricePerDay: ward.pricePerDay,
  ventilators: ward.ventilators,
  facilities: ward.facilities, // CHANGED
})

// Only this hospital's ward (another hospital's id gives "not found")
const findMyWard = (req) => HospitalBed.findOne({ _id: req.params.id, hospitalId: req.hospital._id })

class HospitalBedController {
  // ================= LIST =================
  // No mock data: a new hospital gets an empty list
  getWards = async (req, res) => {
    const wards = await HospitalBed.find({ hospitalId: req.hospital._id }).sort({ createdAt: 1 })

    return sendSuccess(res, STATUS.OK, "Wards fetched successfully.", { wards: wards.map(toWardData) })
  }

  // ================= ADD =================
  createWard = async (req, res) => {
    const ward = await HospitalBed.create({
      ...req.body,
      hospitalId: req.hospital._id,
    })

    return sendSuccess(res, STATUS.CREATED, `${ward.name} added.`, { ward: toWardData(ward) })
  }

  // ================= EDIT =================
  updateWard = async (req, res) => {
    const ward = await findMyWard(req)
    if (!ward) {
      return sendError(res, STATUS.NOT_FOUND, "Ward not found.")
    }

    ward.set(req.body)
    await ward.save()

    return sendSuccess(res, STATUS.OK, `${ward.name} updated.`, { ward: toWardData(ward) })
  }

  // ================= ADMIT (+1) / DISCHARGE (-1) =================
  changeOccupied = async (req, res) => {
    const ward = await findMyWard(req)
    if (!ward) {
      return sendError(res, STATUS.NOT_FOUND, "Ward not found.")
    }

    const occupied = ward.occupied + req.body.change

    if (occupied > ward.total) {
      return sendError(res, STATUS.BAD_REQUEST, `${ward.name} is full.`)
    }
    if (occupied < 0) {
      return sendError(res, STATUS.BAD_REQUEST, `No patients in ${ward.name} to discharge.`)
    }

    ward.occupied = occupied
    await ward.save()

    const message = req.body.change === 1 ? `Patient admitted to ${ward.name}.` : `Patient discharged from ${ward.name}.`

    return sendSuccess(res, STATUS.OK, message, { ward: toWardData(ward) })
  }

  // ================= DELETE =================
  // Same rule as the card: can't delete while patients are inside
  deleteWard = async (req, res) => {
    const ward = await findMyWard(req)
    if (!ward) {
      return sendError(res, STATUS.NOT_FOUND, "Ward not found.")
    }

    if (ward.occupied > 0) {
      return sendError(res, STATUS.BAD_REQUEST, `Discharge all patients before deleting ${ward.name}.`)
    }

    await ward.deleteOne()

    return sendSuccess(res, STATUS.OK, `${ward.name} deleted.`, { id: ward._id })
  }
}

module.exports = new HospitalBedController()
