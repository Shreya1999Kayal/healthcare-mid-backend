const express = require("express")
const router = express.Router()

const PatientEmergencyController = require("../../controllers/patient/patientEmergencyController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, patient Emergency (read-only, only admin approved + active hospitals)
// Mounted at /api/patient/emergency in routes/index.js

/**
 * @swagger
 * /api/patient/emergency/filters:
 *   get:
 *     tags: [Patient - Emergency]
 *     summary: Cities of emergency branches for the city dropdown
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Filter options fetched
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
// keep "/filters" ABOVE "/:hospitalId" so "filters" is not read as a hospital id
router.get("/filters", authMiddleware, authorizeRoles(ROLES.PATIENT), PatientEmergencyController.getFilterOptions)

/**
 * @swagger
 * /api/patient/emergency:
 *   get:
 *     tags: [Patient - Emergency]
 *     summary: Hospitals with a 24x7 ER branch, free beds and available ambulances (accepting first)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Hospital name
 *       - in: query
 *         name: city
 *         schema:
 *           type: string
 *       - in: query
 *         name: acceptingOnly
 *         schema:
 *           type: boolean
 *           example: false
 *     responses:
 *       200:
 *         description: Emergency hospitals fetched
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", authMiddleware, authorizeRoles(ROLES.PATIENT), PatientEmergencyController.getEmergencyHospitals)

/**
 * @swagger
 * /api/patient/emergency/{hospitalId}:
 *   get:
 *     tags: [Patient - Emergency]
 *     summary: One hospital's emergency details (branches, free beds, ambulances)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: hospitalId
 *         required: true
 *         schema:
 *           type: string
 *         description: Hospital _id
 *     responses:
 *       200:
 *         description: Emergency hospital fetched
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.get("/:hospitalId", authMiddleware, authorizeRoles(ROLES.PATIENT), PatientEmergencyController.getEmergencyHospitalById)

module.exports = router
