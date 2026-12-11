const BloodInventory = require("../../models/bloodBank/BloodInventory")
const BloodRequest = require("../../models/blood/BloodRequest")
const PatientBloodTarget = require("../../models/blood/PatientBloodTarget") // CHANGED
const { BLOOD_GROUPS, BLOOD_REQUEST_STATUS, BLOOD_TARGET_STATUS, NOTIFICATION_TYPES } = require("../../utils/constants.utils.js") // CHANGED: + BLOOD_TARGET_STATUS, + NOTIFICATION_TYPES
const { createNotification } = require("../common/notificationService") // CHANGED: stock alerts

// CHANGED: moved from bloodInventoryController - 8 groups, all 0
const makeEmptyGroups = () => {
  const list = []
  for (let i = 0; i < BLOOD_GROUPS.length; i++) {
    list.push({ group: BLOOD_GROUPS[i], totalUnits: 0 })
  }
  return list
}

// CHANGED: moved from bloodInventoryController - find this login's inventory, create with zeros if missing
const getOrCreateInventory = async (user) => {
  let inventory = await BloodInventory.findOne({ userId: user._id })
  if (!inventory) {
    inventory = await BloodInventory.create({ userId: user._id, ownerRole: user.role, groups: makeEmptyGroups() })
  }
  return inventory
}

// CHANGED: real reserved units = accepted requests not delivered yet (was all 0 before)
const getReservedMap = async (bankUserId) => {
  const reserved = {}
  for (let i = 0; i < BLOOD_GROUPS.length; i++) {
    reserved[BLOOD_GROUPS[i]] = 0
  }

  const accepted = await BloodRequest.find({ bankUserId, status: BLOOD_REQUEST_STATUS.ACCEPTED }).select("group units")
  for (let i = 0; i < accepted.length; i++) {
    reserved[accepted[i].group] = reserved[accepted[i].group] + accepted[i].units
  }

  // CHANGED: + patient requests this bank accepted / dispatched (not delivered yet)
  const patientAccepted = await PatientBloodTarget.find({
    targetUserId: bankUserId,
    status: { $in: [BLOOD_TARGET_STATUS.ACCEPTED, BLOOD_TARGET_STATUS.DISPATCHED] },
  }).select("group units")
  for (let i = 0; i < patientAccepted.length; i++) {
    reserved[patientAccepted[i].group] = reserved[patientAccepted[i].group] + patientAccepted[i].units
  }

  return reserved
}

// CHANGED: total units of one group in the inventory
const getGroupRow = (inventory, group) => {
  for (let i = 0; i < inventory.groups.length; i++) {
    if (inventory.groups[i].group === group) return inventory.groups[i]
  }
  return null
}

// CHANGED: moved here from bloodInventoryController so accept can use it too
const getStockLevel = (available, limit) => {
  if (available <= 0) return "out"
  if (available <= limit) return "low"
  return "ok"
}

// CHANGED: notify only when the level gets worse (ok -> low, ok/low -> out), so it doesn't repeat
// CHANGED: + link (blood bank -> "inventory", hospital -> "blood"), so the hospital can reuse this
const notifyIfStockDropped = async ({ user, group, before, after, limit, link = "inventory" }) => {
  const oldLevel = getStockLevel(before, limit)
  const newLevel = getStockLevel(after, limit)

  let message = ""
  if (newLevel === "out" && oldLevel !== "out") {
    message = `${group} is out of stock.`
  }
  if (newLevel === "low" && oldLevel === "ok") {
    message = `${group} is running low: only ${after} unit(s) left.`
  }
  if (!message) return

  await createNotification({
    userId: user._id,
    role: user.role,
    type: NOTIFICATION_TYPES.STOCK,
    message,
    link, // CHANGED: was always "inventory"
  })
}

module.exports = { makeEmptyGroups, getOrCreateInventory, getReservedMap, getGroupRow, getStockLevel, notifyIfStockDropped } // CHANGED
