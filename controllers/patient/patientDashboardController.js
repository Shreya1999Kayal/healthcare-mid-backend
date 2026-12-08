const PatientDashboardService = require("../../services/appointment/patientDashboardService")
const { sendSuccess } = require("../../utils/response.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")

// CHANGED: new file, patient Dashboard (counts + next + recent appointments)

class PatientDashboardController {
  // ================= DASHBOARD =================
  getPatientDashboard = async (req, res) => {
    const data = await PatientDashboardService.getDashboard(req.user._id)

    return sendSuccess(res, STATUS.OK, "Patient dashboard fetched successfully.", data)
  }
}

module.exports = new PatientDashboardController()
