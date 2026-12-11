const AdminDashboardService = require("../../services/admin/adminDashboardService")
const { sendSuccess } = require("../../utils/response.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")

// CHANGED: new code, admin Dashboard (same style as doctorDashboardController)
class AnalyticsController {
  getAdminDashboard = async (req, res) => {
    const data = await AdminDashboardService.getDashboard()
    return sendSuccess(res, STATUS.OK, "Admin dashboard fetched successfully.", data)
  }
}

module.exports = new AnalyticsController()
