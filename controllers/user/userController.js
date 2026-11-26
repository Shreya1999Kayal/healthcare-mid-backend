const { sendSuccess } = require("../../utils/response.utils.js")
const { getUserData } = require("../../utils/helpers.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")

//temporary
class UserController {
  // Logged in user's own details (authMiddleware already put the user in req.user)
  getProfile = async (req, res) => {
    return sendSuccess(res, STATUS.OK, "Profile fetched successfully.", {
      user: getUserData(req.user),
    })
  }
}

module.exports = new UserController()