const Department = require("../../models/hospital/Department")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")

// What React gets for one department (same shape as HospitalDepartment)
const toDepartmentData = (department) => ({
  id: department._id,
  name: department.name,
  head: department.head,
  doctors: department.doctors,
  floor: department.floor,
  phone: department.phone,
  opdTimings: department.opdTimings,
  services: department.services,
  status: department.status,
})

// Only this hospital's department (another hospital's id gives "not found")
const findMyDepartment = (req) => Department.findOne({ _id: req.params.id, hospitalId: req.hospital._id })

class DepartmentController {
  // ================= LIST =================
  // No auto create: a new hospital gets an empty list
  getDepartments = async (req, res) => {
    const departments = await Department.find({ hospitalId: req.hospital._id }).sort({ createdAt: 1 })

    return sendSuccess(res, STATUS.OK, "Departments fetched successfully.", {
      departments: departments.map(toDepartmentData),
    })
  }

  // ================= ADD =================
  createDepartment = async (req, res) => {
    const department = await Department.create({
      ...req.body,
      hospitalId: req.hospital._id,
    })

    return sendSuccess(res, STATUS.CREATED, `${department.name} added.`, { department: toDepartmentData(department) })
  }

  // ================= EDIT =================
  updateDepartment = async (req, res) => {
    const department = await findMyDepartment(req)
    if (!department) {
      return sendError(res, STATUS.NOT_FOUND, "Department not found.")
    }

    department.set(req.body) // status is not in the body, so it stays the same
    await department.save()

    return sendSuccess(res, STATUS.OK, `${department.name} updated.`, { department: toDepartmentData(department) })
  }

  // ================= OPEN / CLOSED =================
  updateDepartmentStatus = async (req, res) => {
    const department = await findMyDepartment(req)
    if (!department) {
      return sendError(res, STATUS.NOT_FOUND, "Department not found.")
    }

    department.status = req.body.status
    await department.save()

    return sendSuccess(res, STATUS.OK, `${department.name} is now ${department.status}.`, {
      department: toDepartmentData(department),
    })
  }

  // ================= DELETE =================
  deleteDepartment = async (req, res) => {
    const department = await findMyDepartment(req)
    if (!department) {
      return sendError(res, STATUS.NOT_FOUND, "Department not found.")
    }

    await department.deleteOne()

    return sendSuccess(res, STATUS.OK, `${department.name} deleted.`, { id: department._id })
  }
}

module.exports = new DepartmentController()
