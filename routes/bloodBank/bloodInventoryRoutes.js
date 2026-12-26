const express = require("express")
const router = express.Router()

const BloodInventoryController = require("../../controllers/bloodBank/bloodInventoryController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { updateBloodUnitsSchema, updateLowStockLimitSchema } = require("../../validators/bloodBank/bloodInventoryValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: blood bank and camp organiser both have an inventory; only after admin approval
const BLOOD_ROLES = [ROLES.BLOOD_BANK] // CHANGED: inventory is blood bank only now (removed from the camp dashboard)

/**
 * @swagger
 * /api/blood-bank/inventory:
 *   get:
 *     tags: [Blood Bank - Inventory]
 *     summary: Get my blood inventory (created with all groups at 0 the first time)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Inventory with groups, totals and lowStockLimit
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", authMiddleware, authorizeRoles(...BLOOD_ROLES), requireApproval, BloodInventoryController.getMyInventory)

/**
 * @swagger
 * /api/blood-bank/inventory/units:
 *   patch:
 *     tags: [Blood Bank - Inventory]
 *     summary: Update total units of one blood group
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [group, totalUnits]
 *             properties:
 *               group: { type: string, example: "A+" }
 *               totalUnits: { type: integer, example: 42 }
 *     responses:
 *       200:
 *         description: Units updated, full inventory returned
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.patch(
  "/units",
  authMiddleware,
  authorizeRoles(...BLOOD_ROLES),
  requireApproval,
  validate(updateBloodUnitsSchema),
  BloodInventoryController.updateGroupUnits,
)

/**
 * @swagger
 * /api/blood-bank/inventory/low-limit:
 *   patch:
 *     tags: [Blood Bank - Inventory]
 *     summary: Update the low stock limit (Settings page)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [lowStockLimit]
 *             properties:
 *               lowStockLimit: { type: integer, example: 5 }
 *     responses:
 *       200:
 *         description: Limit updated, full inventory returned
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
router.patch(
  "/low-limit",
  authMiddleware,
  authorizeRoles(...BLOOD_ROLES),
  requireApproval,
  validate(updateLowStockLimitSchema),
  BloodInventoryController.updateLowStockLimit,
)

module.exports = router
