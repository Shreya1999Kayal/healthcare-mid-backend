const mongoose = require("mongoose")
const Chamber = require("../../models/doctor/Chamber")
const DoctorDashboardService = require("../../services/appointment/doctorDashboardService")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")

// CHANGED: new file, req.doctor comes from loadDoctor
class DoctorDashboardController {
  // ?chamberId= (optional, "all" = every chamber)
  getDoctorDashboard = async (req, res) => {
    const { chamberId } = req.query
    let selectedChamber = null

    if (chamberId && mongoose.Types.ObjectId.isValid(chamberId)) {
      // only this doctor's chamber
      const chamber = await Chamber.findOne({ _id: chamberId, doctorId: req.doctor._id })
      if (!chamber) {
        return sendError(res, STATUS.NOT_FOUND, "Chamber not found.")
      }
      selectedChamber = chamber._id
    }

    const data = await DoctorDashboardService.getDashboard(req.doctor._id, selectedChamber)
    return sendSuccess(res, STATUS.OK, "Doctor dashboard fetched successfully.", data)
  }
}

module.exports = new DoctorDashboardController()
