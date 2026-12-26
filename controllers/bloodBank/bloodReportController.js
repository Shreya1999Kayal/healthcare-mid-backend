const BloodRequest = require("../../models/blood/BloodRequest")
const PatientBloodTarget = require("../../models/blood/PatientBloodTarget") // CHANGED: patient deliveries
const { sendSuccess } = require("../../utils/response.utils.js")
const { STATUS, BLOOD_REQUEST_STATUS, BLOOD_TARGET_STATUS, BLOOD_TARGET_TYPES } = require("../../utils/constants.utils.js") // CHANGED

// Reports are built from this bank's DELIVERED requests: hospital requests + patient requests (no new model)
const PARTNER_MIN_REQUESTS = 2 // a hospital with 2+ delivered requests = "regular partner"

// CHANGED: "Seva City " + "Kolkata" -> "seva city|kolkata", so capitals and spaces don't make a new row
const getNameKey = (name, city) => `${(name || "").trim().toLowerCase()}|${(city || "").trim().toLowerCase()}`

// CHANGED: one empty row of the report
const makeRow = (key, name, location) => ({
  hospitalId: key,
  hospitalName: name,
  location: location,
  requests: 0,
  units: 0,
  directRequests: 0, // only requests sent by the hospital itself (used for partners)
  since: null,
})

class BloodReportController {
  // ================= REPORTS =================
  getMyReports = async (req, res) => {
    // 1. delivered requests from the Blood requests list (oldest first, so the first one = "partner since")
    const delivered = await BloodRequest.find({
      bankUserId: req.user._id,
      status: BLOOD_REQUEST_STATUS.DELIVERED,
    })
      .populate("hospitalId", "hospitalName city")
      .sort({ deliveredAt: 1 })

    // CHANGED: 2. delivered requests that patients sent to this bank
    const patientDelivered = await PatientBloodTarget.find({
      targetUserId: req.user._id,
      targetType: BLOOD_TARGET_TYPES.BLOOD_BANK,
      status: BLOOD_TARGET_STATUS.DELIVERED,
    })
      .populate("requestId", "hospitalName hospitalCity")
      .sort({ deliveredAt: 1 })

    const groups = {} // key -> row
    const keyByName = {} // "name|city" -> key of a real hospital row
    const typedRequests = [] // requests where the hospital name was typed by a patient

    // 3. requests sent by hospitals -> group by hospital id
    delivered.forEach((request) => {
      if (!request.hospitalId) {
        typedRequests.push({ name: request.hospitalName || "Hospital removed", city: "", units: request.units })
        return
      }

      const key = String(request.hospitalId._id)
      if (!groups[key]) {
        groups[key] = makeRow(key, request.hospitalId.hospitalName, request.hospitalId.city)
        groups[key].since = new Date(request.deliveredAt).getFullYear() // first delivery year
        keyByName[getNameKey(request.hospitalId.hospitalName, request.hospitalId.city)] = key
      }
      groups[key].requests = groups[key].requests + 1
      groups[key].directRequests = groups[key].directRequests + 1
      groups[key].units = groups[key].units + request.units
    })

    // CHANGED: 4. patient requests -> same name + city joins the hospital row, otherwise its own row
    patientDelivered.forEach((target) => {
      const name = target.requestId ? target.requestId.hospitalName : "Hospital removed"
      const city = target.requestId ? target.requestId.hospitalCity : ""
      typedRequests.push({ name: name, city: city || "", units: target.units })
    })

    typedRequests.forEach((item) => {
      const nameKey = getNameKey(item.name, item.city)
      const key = keyByName[nameKey] || nameKey
      if (!groups[key]) {
        groups[key] = makeRow(key, item.name, item.city)
      }
      groups[key].requests = groups[key].requests + 1
      groups[key].units = groups[key].units + item.units
    })

    // 5. most units first
    const rows = Object.values(groups).sort((a, b) => b.units - a.units)
    // CHANGED: only the hospital's own requests make it a partner (patients type the name themselves)
    const partners = rows.filter((row) => row.directRequests >= PARTNER_MIN_REQUESTS)

    // 6. card numbers
    const stats = {
      unitsSupplied: rows.reduce((sum, row) => sum + row.units, 0),
      requestsServed: delivered.length + patientDelivered.length, // CHANGED: + patients
      partnerHospitals: partners.length,
    }

    return sendSuccess(res, STATUS.OK, "Reports fetched successfully.", {
      stats,
      topHospitals: rows.map((row) => ({
        hospitalId: row.hospitalId,
        hospitalName: row.hospitalName,
        location: row.location,
        requests: row.requests,
        units: row.units,
      })),
      partners: partners.map((row) => ({
        hospitalId: row.hospitalId,
        hospitalName: row.hospitalName,
        location: row.location,
        since: row.since,
      })),
    })
  }
}

module.exports = new BloodReportController()
