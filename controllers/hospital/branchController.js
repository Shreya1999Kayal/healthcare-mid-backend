const Branch = require("../../models/hospital/Branch")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, BRANCH_STATUS } = require("../../utils/constants.utils.js")

// What React gets for one branch (same shape as HospitalBranch)
const toBranchData = (branch) => ({
  id: branch._id,
  name: branch.name,
  city: branch.city,
  address: branch.address,
  pincode: branch.pincode,
  phone: branch.phone,
  manager: branch.manager,
  beds: branch.beds,
  emergency24x7: branch.emergency24x7,
  erAccepting: branch.erAccepting, // CHANGED: so the Emergency page can show each branch's ER status
  lat: branch.lat ?? null, // CHANGED: for the map picker on the Branches page
  lng: branch.lng ?? null, // CHANGED
  isMain: branch.isMain,
  status: branch.status,
})

// First visit: make the main branch from the verification details (no sample data)
const createMainBranch = async (hospital) => {
  await Branch.create({
    hospitalId: hospital._id,
    name: `${hospital.hospitalName} (Main)`,
    city: hospital.city,
    address: hospital.address,
    pincode: hospital.pincode,
    phone: hospital.phone,
    manager: hospital.contactPerson,
    beds: hospital.totalBeds,
    emergency24x7: false,
    isMain: true,
  })
}

// Only this hospital's branch (another hospital's id gives "not found")
const findMyBranch = (req) => Branch.findOne({ _id: req.params.id, hospitalId: req.hospital._id })

class BranchController {
  // ================= LIST =================
  getBranches = async (req, res) => {
    const count = await Branch.countDocuments({ hospitalId: req.hospital._id })
    if (count === 0) {
      await createMainBranch(req.hospital)
    }

    // main branch first, then oldest first
    const branches = await Branch.find({ hospitalId: req.hospital._id }).sort({ isMain: -1, createdAt: 1 })

    return sendSuccess(res, STATUS.OK, "Branches fetched successfully.", {
      branches: branches.map(toBranchData),
    })
  }

  // ================= ADD =================
  createBranch = async (req, res) => {
    const branch = await Branch.create({
      ...req.body,
      hospitalId: req.hospital._id,
      isMain: false, // only the auto-created branch is main
    })

    return sendSuccess(res, STATUS.CREATED, `${branch.name} added.`, { branch: toBranchData(branch) })
  }

  // ================= EDIT =================
  updateBranch = async (req, res) => {
    const branch = await findMyBranch(req)
    if (!branch) {
      return sendError(res, STATUS.NOT_FOUND, "Branch not found.")
    }

    branch.set(req.body) // isMain and status are not in the body, so they stay the same
    await branch.save()

    return sendSuccess(res, STATUS.OK, `${branch.name} updated.`, { branch: toBranchData(branch) })
  }

  // ================= ACTIVE / INACTIVE =================
  updateBranchStatus = async (req, res) => {
    const { status } = req.body

    const branch = await findMyBranch(req)
    if (!branch) {
      return sendError(res, STATUS.NOT_FOUND, "Branch not found.")
    }

    if (branch.isMain && status === BRANCH_STATUS.INACTIVE) {
      return sendError(res, STATUS.BAD_REQUEST, "The main branch can't be turned off.")
    }

    branch.status = status
    await branch.save()

    return sendSuccess(res, STATUS.OK, `${branch.name} is now ${status}.`, { branch: toBranchData(branch) })
  }

  // ================= DELETE =================
  deleteBranch = async (req, res) => {
    const branch = await findMyBranch(req)
    if (!branch) {
      return sendError(res, STATUS.NOT_FOUND, "Branch not found.")
    }

    if (branch.isMain) {
      return sendError(res, STATUS.BAD_REQUEST, "The main branch can't be deleted.")
    }

    await branch.deleteOne()

    return sendSuccess(res, STATUS.OK, `${branch.name} deleted.`, { id: branch._id })
  }
}

module.exports = new BranchController()
