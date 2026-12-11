const BloodRequest = require("../../models/blood/BloodRequest")
const { sendSuccess } = require("../../utils/response.utils.js")
const { STATUS, BLOOD_REQUEST_STATUS } = require("../../utils/constants.utils.js")

// CHANGED: new file - Reports are built from this bank's DELIVERED blood requests (no new model)
const PARTNER_MIN_REQUESTS = 2 // a hospital with 2+ delivered requests = "regular partner"

class BloodReportController {
  // ================= REPORTS =================
  getMyReports = async (req, res) => {
    // 1. only this bank's delivered requests (oldest first, so the first one = "partner since")
    const delivered = await BloodRequest.find({
      bankUserId: req.user._id,
      status: BLOOD_REQUEST_STATUS.DELIVERED,
    })
      .populate("hospitalId", "hospitalName city")
      .sort({ deliveredAt: 1 })

    // 2. group by hospital with a plain object  { key: row }
    const groups = {}
    delivered.forEach((request) => {
      // CHANGED: removed "if (!request.hospitalId) return" - patient requests were being skipped

      // CHANGED: hospital request -> group by hospitalId, patient request -> group by the typed name
      let key = ""
      let name = ""
      let location = ""

      if (request.hospitalId) {
        key = String(request.hospitalId._id)
        name = request.hospitalId.hospitalName
        location = request.hospitalId.city
      } else {
        name = request.hospitalName || "Hospital removed"
        key = name.trim().toLowerCase() // same name with different capitals = one row
        location = "" // patient request has no city
      }

      if (!groups[key]) {
        groups[key] = {
          hospitalId: key,
          hospitalName: name, // CHANGED
          location: location, // CHANGED
          requests: 0,
          units: 0,
          since: new Date(request.deliveredAt).getFullYear(), // first delivery year
        }
      }
      groups[key].requests = groups[key].requests + 1
      groups[key].units = groups[key].units + request.units
    })

    // 3. most units first
    const topHospitals = Object.values(groups).sort((a, b) => b.units - a.units)
    const partners = topHospitals.filter((row) => row.requests >= PARTNER_MIN_REQUESTS)

    // 4. card numbers
    const stats = {
      unitsSupplied: topHospitals.reduce((sum, row) => sum + row.units, 0),
      requestsServed: delivered.length,
      partnerHospitals: partners.length,
    }

    return sendSuccess(res, STATUS.OK, "Reports fetched successfully.", {
      stats,
      topHospitals,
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
