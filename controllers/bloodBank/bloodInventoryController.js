const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS } = require("../../utils/constants.utils.js")
// CHANGED: makeEmptyGroups / getOrCreateInventory / getReservedMap moved to the service
// (shared with bloodRequestController; reserved now counts real accepted requests)
// CHANGED: getStockLevel now comes from the service (+ notifyIfStockDropped)
const { getOrCreateInventory, getReservedMap, getStockLevel, notifyIfStockDropped } = require("../../services/blood/bloodInventoryService")

// CHANGED: shape the response React uses
const buildInventoryData = (inventory, reservedMap) => {
  let total = 0
  let reservedTotal = 0
  const groups = []

  for (let i = 0; i < inventory.groups.length; i++) {
    const item = inventory.groups[i]
    const reserved = reservedMap[item.group] || 0
    const available = item.totalUnits - reserved

    total = total + item.totalUnits
    reservedTotal = reservedTotal + reserved

    groups.push({
      group: item.group,
      totalUnits: item.totalUnits,
      reserved: reserved,
      available: available,
      level: getStockLevel(available, inventory.lowStockLimit),
    })
  }

  return {
    inventory: {
      groups: groups,
      totals: { total: total, reserved: reservedTotal, available: total - reservedTotal },
      lowStockLimit: inventory.lowStockLimit,
    },
  }
}

class BloodInventoryController {
  // ================= GET MY INVENTORY =================
  getMyInventory = async (req, res) => {
    const inventory = await getOrCreateInventory(req.user)
    const reservedMap = await getReservedMap(req.user._id)

    return sendSuccess(res, STATUS.OK, "Inventory fetched successfully.", buildInventoryData(inventory, reservedMap))
  }

  // ================= UPDATE UNITS OF ONE GROUP =================
  updateGroupUnits = async (req, res) => {
    const { group, totalUnits } = req.body

    const inventory = await getOrCreateInventory(req.user)
    const reservedMap = await getReservedMap(req.user._id)

    if (totalUnits < reservedMap[group]) {
      return sendError(res, STATUS.BAD_REQUEST, `Units can't be less than reserved units (${reservedMap[group]}).`)
    }

    let oldUnits = 0 // CHANGED: remember the old value for the stock alert
    for (let i = 0; i < inventory.groups.length; i++) {
      if (inventory.groups[i].group === group) {
        oldUnits = inventory.groups[i].totalUnits // CHANGED
        inventory.groups[i].totalUnits = totalUnits
      }
    }
    await inventory.save()

    // CHANGED: "O- is out of stock" / "low" alert (live through Socket.IO)
    await notifyIfStockDropped({
      user: req.user,
      group,
      before: oldUnits - reservedMap[group],
      after: totalUnits - reservedMap[group],
      limit: inventory.lowStockLimit,
    })

    return sendSuccess(res, STATUS.OK, `${group} units updated.`, buildInventoryData(inventory, reservedMap))
  }

  // ================= UPDATE LOW STOCK LIMIT =================
  updateLowStockLimit = async (req, res) => {
    const inventory = await getOrCreateInventory(req.user)
    inventory.lowStockLimit = req.body.lowStockLimit
    await inventory.save()

    const reservedMap = await getReservedMap(req.user._id)

    return sendSuccess(res, STATUS.OK, "Low stock limit updated.", buildInventoryData(inventory, reservedMap))
  }
}

module.exports = new BloodInventoryController()
