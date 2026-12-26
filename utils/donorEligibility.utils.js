const User = require("../models/user/User")
const { ROLES, APPROVAL_STATUS, DONOR_RULES } = require("./constants.utils.js")

// CHANGED: eligibility moved from React (campDonor.helper) to the backend, one place for every route

// "2026-03-10" + 90 -> "2026-06-08"
const addDays = (date, days) => {
  const day = new Date(`${date}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}

// age on the camp day, both "yyyy-mm-dd"
const getAgeOn = (dateOfBirth, onDate) => {
  const [birthYear, birthMonth, birthDay] = dateOfBirth.split("-").map(Number)
  const [year, month, day] = onDate.split("-").map(Number)
  let age = year - birthYear
  if (month < birthMonth || (month === birthMonth && day < birthDay)) age -= 1
  return age
}

// "" = eligible, otherwise the reason shown to the user
const getIneligibleReason = (donor, campDate) => {
  if (!donor) return "Donor details not found."

  const age = getAgeOn(donor.dateOfBirth, campDate)
  if (age < DONOR_RULES.MIN_AGE || age > DONOR_RULES.MAX_AGE) {
    return `Age must be ${DONOR_RULES.MIN_AGE}-${DONOR_RULES.MAX_AGE} on the camp day.`
  }
  if (donor.weight < DONOR_RULES.MIN_WEIGHT) return `Weight must be at least ${DONOR_RULES.MIN_WEIGHT} kg.`

  if (donor.lastDonationDate) {
    const nextDate = addDays(donor.lastDonationDate, DONOR_RULES.GAP_DAYS)
    if (campDate < nextDate) return `Can donate again from ${nextDate}.`
  }
  return ""
}

// verified + active donor logins
const donorUserFilter = {
  role: ROLES.DONOR,
  approvalStatus: APPROVAL_STATUS.APPROVED,
  isActive: true,
  isBlocked: false,
  isDeleted: false,
}

const getUsableDonorUserIds = async () => {
  const users = await User.find(donorUserFilter).select("_id")
  return users.map((user) => user._id)
}

const isUsableDonorUser = async (userId) => {
  const user = await User.findOne({ _id: userId, ...donorUserFilter })
  return Boolean(user)
}

module.exports = { addDays, getIneligibleReason, getUsableDonorUserIds, isUsableDonorUser }
