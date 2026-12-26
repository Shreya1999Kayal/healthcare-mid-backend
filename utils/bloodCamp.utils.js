const User = require("../models/user/User")
const { ROLES, APPROVAL_STATUS, CAMP_VIEWS } = require("./constants.utils.js")

// CHANGED: moved here from campProfileController so the camp controller can use it too
// a camp can only partner with an approved, active blood bank login
const isUsableBank = async (bank) => {
  if (!bank) return false
  const owner = await User.findOne({
    _id: bank.userId,
    role: ROLES.BLOOD_BANK,
    approvalStatus: APPROVAL_STATUS.APPROVED,
    isActive: true,
  })
  return Boolean(owner)
}

// today's date in India as "yyyy-mm-dd" (server runs in UTC, India is +5:30)
const getTodayDate = () => {
  const indiaNow = new Date(Date.now() + 330 * 60 * 1000)
  return indiaNow.toISOString().slice(0, 10)
}

// "yyyy-mm-dd" strings compare correctly as text
const getCampView = (date, today) => {
  if (date === today) return CAMP_VIEWS.TODAY
  if (date > today) return CAMP_VIEWS.UPCOMING
  return CAMP_VIEWS.PAST
}

module.exports = { isUsableBank, getTodayDate, getCampView }
