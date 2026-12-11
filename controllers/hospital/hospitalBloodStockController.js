const HospitalBloodStock = require("../../models/hospital/HospitalBloodStock")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, BLOOD_GROUPS, BLOOD_STOCK_ACTIONS } = require("../../utils/constants.utils.js")
const { notifyIfStockDropped } = require("../../services/blood/bloodInventoryService") // CHANGED: stock alert

// CHANGED: "In stock" / "Low" / "Out" worked out from units
const getStockStatus = (units, lowLimit) => {
  if (units === 0) return "Out"
  if (units <= lowLimit) return "Low" // CHANGED: same rule as React getStockLevel
  return "In stock"
}

// CHANGED: what React gets for one blood group (same names as BloodStockItem: group, units)
const toBloodStockData = (stock) => ({
  id: stock._id,
  group: stock.bloodGroup,
  units: stock.units,
  lowLimit: stock.lowLimit,
  status: getStockStatus(stock.units, stock.lowLimit),
})

class HospitalBloodStockController {
  // ================= LIST =================
  // First time: creates all 8 blood groups with 0 units
  getBloodStock = async (req, res) => {
    let stock = await HospitalBloodStock.find({ hospitalId: req.hospital._id })

    if (stock.length === 0) {
      const rows = BLOOD_GROUPS.map((group) => ({ hospitalId: req.hospital._id, bloodGroup: group, units: 0 }))
      stock = await HospitalBloodStock.insertMany(rows)
    }

    // Keep A+, A-, B+ ... order
    stock.sort((a, b) => BLOOD_GROUPS.indexOf(a.bloodGroup) - BLOOD_GROUPS.indexOf(b.bloodGroup))

    return sendSuccess(res, STATUS.OK, "Blood stock fetched successfully.", { bloodStock: stock.map(toBloodStockData) })
  }

  // ================= + / - =================
  // Body: { bloodGroup, action: "increase" | "decrease" } (checked by the validator)
  updateBloodStock = async (req, res) => {
    const { bloodGroup, action } = req.body

    const stock = await HospitalBloodStock.findOne({ hospitalId: req.hospital._id, bloodGroup })
    if (!stock) {
      return sendError(res, STATUS.NOT_FOUND, `${bloodGroup} not found. Open blood stock once first.`)
    }

    if (action === BLOOD_STOCK_ACTIONS.DECREASE && stock.units === 0) {
      return sendError(res, STATUS.BAD_REQUEST, `${bloodGroup} is already 0 units.`)
    }

    const oldUnits = stock.units // CHANGED: remember for the stock alert
    stock.units = action === BLOOD_STOCK_ACTIONS.INCREASE ? stock.units + 1 : stock.units - 1
    await stock.save()

    // CHANGED: "O- is out of stock" / "low" -> live to this hospital
    await notifyIfStockDropped({
      user: req.user,
      group: bloodGroup,
      before: oldUnits,
      after: stock.units,
      limit: stock.lowLimit,
      link: "blood", // hospital sidebar section
    })

    return sendSuccess(res, STATUS.OK, `${bloodGroup} is now ${stock.units} units.`, {
      bloodStock: toBloodStockData(stock),
    })
  }
}

module.exports = new HospitalBloodStockController()
