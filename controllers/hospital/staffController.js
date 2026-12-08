const Staff = require("../../models/hospital/Staff")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")

// CHANGED: new file, same flow as departmentController

// What React gets for one staff
const toStaffData = (staff) => ({
  id: staff._id,
  name: staff.name,
  email: staff.email,
  phone: staff.phone,
  designation: staff.designation,
  department: staff.department,
  shift: staff.shift,
  permissions: staff.permissions,
  status: staff.status,
})

// Only this hospital's staff (another hospital's id gives "not found")
const findMyStaff = (req) => Staff.findOne({ _id: req.params.id, hospitalId: req.hospital._id })

class StaffController {
  // ================= LIST =================
  getStaff = async (req, res) => {
    const staff = await Staff.find({ hospitalId: req.hospital._id }).sort({ createdAt: 1 })

    return sendSuccess(res, STATUS.OK, "Staff fetched successfully.", {
      staff: staff.map(toStaffData),
    })
  }

  // ================= ONE =================
  getSingleStaff = async (req, res) => {
    const staff = await findMyStaff(req)
    if (!staff) {
      return sendError(res, STATUS.NOT_FOUND, "Staff not found.")
    }

    return sendSuccess(res, STATUS.OK, "Staff fetched successfully.", { staff: toStaffData(staff) })
  }

  // ================= ADD =================
  createStaff = async (req, res) => {
    const staff = await Staff.create({
      ...req.body,
      hospitalId: req.hospital._id, // from logged in hospital, never from body
    })

    return sendSuccess(res, STATUS.CREATED, `${staff.name} added.`, { staff: toStaffData(staff) })
  }

  // ================= EDIT =================
  updateStaff = async (req, res) => {
    const staff = await findMyStaff(req)
    if (!staff) {
      return sendError(res, STATUS.NOT_FOUND, "Staff not found.")
    }

    staff.set(req.body) // hospitalId is not in the validator, so it can't change
    await staff.save()

    return sendSuccess(res, STATUS.OK, `${staff.name} updated.`, { staff: toStaffData(staff) })
  }

  // ================= DELETE =================
  deleteStaff = async (req, res) => {
    const staff = await findMyStaff(req)
    if (!staff) {
      return sendError(res, STATUS.NOT_FOUND, "Staff not found.")
    }

    await staff.deleteOne()

    return sendSuccess(res, STATUS.OK, `${staff.name} deleted.`, { id: staff._id })
  }
}

module.exports = new StaffController()
