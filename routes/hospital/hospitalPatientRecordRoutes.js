const express = require("express")
const router = express.Router()

const HospitalPatientRecordController = require("../../controllers/hospital/hospitalPatientRecordController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadHospital = require("../../middlewares/hospital/hospitalMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/hospital/patient-records (same guard as hospitalAppointmentRoutes)
router.use(authMiddleware, authorizeRoles(ROLES.HOSPITAL), requireApproval, loadHospital)

/**
 * @swagger
 * /api/hospital/patient-records:
 *   get:
 *     tags: [Hospital - Patient records]
 *     summary: Admitted, discharged, transferred patients + completed visits (read-only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: number, example: 1 } }
 *       - { in: query, name: limit, schema: { type: number, example: 10 } }
 *       - { in: query, name: search, schema: { type: string, example: "rahul" } }
 *       - { in: query, name: status, schema: { type: string, enum: [admitted, discharged, transferred, completed] } }
 *     responses:
 *       200:
 *         description: data.records, data.stats, data.pagination
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", HospitalPatientRecordController.getRecords)

module.exports = router
