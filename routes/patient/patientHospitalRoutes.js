const express = require("express")
const router = express.Router()

const PatientHospitalController = require("../../controllers/patient/patientHospitalController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, patient Find Hospitals (only admin approved + active hospitals)
// Mounted at /api/patient/hospitals in routes/index.js

/**
 * @swagger
 * /api/patient/hospitals/filters:
 *   get:
 *     tags: [Patient - Find Hospitals]
 *     summary: Cities and departments for the filter dropdowns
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
router.get("/filters", authMiddleware, authorizeRoles(ROLES.PATIENT), PatientHospitalController.getFilterOptions)

/**
 * @swagger
 * /api/patient/hospitals:
 *   get:
 *     tags: [Patient - Find Hospitals]
 *     summary: All verified hospitals (9 per page)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Hospital name, city or department
 *       - in: query
 *         name: city
 *         schema:
 *           type: string
 *       - in: query
 *         name: department
 *         schema:
 *           type: string
 *       - in: query
 *         name: emergency
 *         schema:
 *           type: string
 *           example: "true"
 *       - in: query
 *         name: bedsAvailable
 *         schema:
 *           type: string
 *           example: "true"
 *       - in: query
 *         name: page
 *         schema:
 *           type: number
 *           example: 1
 *     responses:
 *       200:
 *         description: Hospitals fetched
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", authMiddleware, authorizeRoles(ROLES.PATIENT), PatientHospitalController.getAllHospitals)

/**
 * @swagger
 * /api/patient/hospitals/{hospitalId}:
 *   get:
 *     tags: [Patient - Find Hospitals]
 *     summary: One verified hospital with departments, branches, beds and doctors
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: hospitalId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Hospital fetched
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.get("/:hospitalId", authMiddleware, authorizeRoles(ROLES.PATIENT), PatientHospitalController.getHospitalById)

module.exports = router
