// CHANGED: new file. Admin "Emergency" page (view only), same style as adminAppointmentController
const mongoose = require("mongoose")
const EmergencyCase = require("../../models/hospital/EmergencyCase")
const Hospital = require("../../models/hospital/Hospital")
const { sendSuccess } = require("../../utils/response.utils.js")
const { STATUS, EMERGENCY_STATUS, ARRIVAL_MODES } = require("../../utils/constants.utils.js")

const isId = (value) => value && mongoose.Types.ObjectId.isValid(value)

class AdminEmergencyController {
  // ================= EMERGENCY CASES: LIST (filters + pagination) =================
  // ?page=1&limit=5&search=chest&hospitalId=&status=incoming
  getEmergencyCases = async (req, res) => {
    const page = Math.max(Number(req.query.page) || 1, 1)
    const limit = Math.min(Math.max(Number(req.query.limit) || 5, 1), 50)
    const { search, hospitalId, status } = req.query

    const filter = {}

    if (isId(hospitalId)) filter.hospitalId = hospitalId

    if (Object.values(EMERGENCY_STATUS).includes(status)) filter.status = status

    // patient name OR complaint OR hospital name contains the text
    if (search && search.trim()) {
      const text = search.trim()
      const hospitals = await Hospital.find({ hospitalName: { $regex: text, $options: "i" } }).select("_id")
      filter.$or = [
        { patient: { $regex: text, $options: "i" } },
        { complaint: { $regex: text, $options: "i" } },
        { hospitalId: { $in: hospitals.map((hospital) => hospital._id) } },
      ]
    }

    const totalItems = await EmergencyCase.countDocuments(filter)
    const cases = await EmergencyCase.find(filter)
      .populate("hospitalId", "hospitalName city")
      .sort({ createdAt: -1 }) // latest first
      .skip((page - 1) * limit)
      .limit(limit)

    // summary cards count ALL cases (not only the filtered page)
    const countOf = (value) => EmergencyCase.countDocuments({ status: value })
    const stats = {
      incoming: await countOf(EMERGENCY_STATUS.INCOMING),
      arrived: await countOf(EMERGENCY_STATUS.ARRIVED),
      inTreatment: await countOf(EMERGENCY_STATUS.IN_TREATMENT),
      admitted: await countOf(EMERGENCY_STATUS.ADMITTED),
    }

    // hospital dropdown: only hospitals that have cases
    const hospitalIds = await EmergencyCase.distinct("hospitalId")
    const caseHospitals = await Hospital.find({ _id: { $in: hospitalIds } }).select("hospitalName")
    const hospitalOptions = caseHospitals.map((hospital) => ({
      value: hospital._id.toString(),
      label: hospital.hospitalName,
    }))

    // same fields as the frontend AdminEmergencyCase type
    const data = cases.map((item) => ({
      id: item._id.toString(),
      patient: item.patient,
      age: item.age,
      condition: item.complaint,
      priority: item.priority,
      hospital: item.hospitalId ? item.hospitalId.hospitalName : "Hospital removed",
      city: item.hospitalId ? item.hospitalId.city : "",
      ambulance: item.arrivalMode === ARRIVAL_MODES.AMBULANCE ? item.ambulanceNo || "Ambulance" : "", // "" = came on their own
      reportedAt: item.createdAt,
      status: item.status,
    }))

    return sendSuccess(res, STATUS.OK, "Emergency cases fetched successfully.", {
      cases: data,
      stats,
      hospitalOptions,
      pagination: {
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
        page,
        limit,
      },
    })
  }
}

module.exports = new AdminEmergencyController()
