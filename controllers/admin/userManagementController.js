// CHANGED: new file. Admin "Users" page (every account except admin), same style as adminController
const User = require("../../models/user/User")
const authService = require("../../services/user/authService")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES } = require("../../utils/constants.utils.js")

// Only a real, not deleted, non-admin account
const findNormalUser = (userId) => User.findOne({ _id: userId, role: { $ne: ROLES.ADMIN }, isDeleted: false })

class UserManagementController {
  // ================= USERS: LIST (filters + pagination) =================
  // ?page=1&limit=5&search=amit&role=doctor&status=blocked
  getUsers = async (req, res) => {
    const page = Math.max(Number(req.query.page) || 1, 1)
    const limit = Math.min(Math.max(Number(req.query.limit) || 5, 1), 50)
    const { search, role, status } = req.query

    // every account except admin
    const baseFilter = { role: { $ne: ROLES.ADMIN }, isDeleted: false }

    const filter = { ...baseFilter }
    if (role && role !== ROLES.ADMIN) filter.role = role
    if (status === "active") filter.isBlocked = false
    if (status === "blocked") filter.isBlocked = true
    if (search) {
      // name, email or phone contains the text (i = ignore capital letters)
      filter.$or = [
        { name: { $regex: search.trim(), $options: "i" } },
        { email: { $regex: search.trim(), $options: "i" } },
        { phone: { $regex: search.trim(), $options: "i" } },
      ]
    }

    const totalItems = await User.countDocuments(filter)
    const users = await User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)

    // summary cards count ALL users (not only the filtered page)
    const total = await User.countDocuments(baseFilter)
    const blocked = await User.countDocuments({ ...baseFilter, isBlocked: true })

    // same fields as the frontend AdminUser type
    const data = users.map((user) => ({
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      city: user.city,
      joinedOn: user.createdAt,
      status: user.isBlocked ? "blocked" : "active",
    }))

    return sendSuccess(res, STATUS.OK, "Users fetched successfully.", {
      users: data,
      stats: { total, active: total - blocked, blocked },
      pagination: {
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
        page,
        limit,
      },
    })
  }

  // ================= USER BLOCK / UNBLOCK (toggle) =================
  // Blocked -> login refused by authController, open sessions stop at once
  // (tokenVersion + 1, refresh token removed) — same as toggleDoctorActive
  toggleUserBlock = async (req, res) => {
    const user = await findNormalUser(req.params.userId)
    if (!user) {
      return sendError(res, STATUS.NOT_FOUND, "User not found.")
    }

    const isBlocked = !user.isBlocked

    await User.findByIdAndUpdate(user._id, isBlocked ? { isBlocked, $inc: { tokenVersion: 1 } } : { isBlocked })
    if (isBlocked) {
      await authService.deleteRefreshToken(user._id)
    }

    return sendSuccess(res, STATUS.OK, `${user.name} is now ${isBlocked ? "blocked" : "active"}.`, {
      userId: user._id,
      status: isBlocked ? "blocked" : "active",
    })
  }
}

module.exports = new UserManagementController()
