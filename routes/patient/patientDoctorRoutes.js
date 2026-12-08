const express = require("express")
const router = express.Router()

const PatientDoctorController = require("../../controllers/patient/patientDoctorController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, patient Find Doctors (only admin approved + active doctors)
// Mounted at /api/patient/doctors in routes/index.js

/**
 * @swagger
 * /api/patient/doctors/filters:
 *   get:
 *     tags: [Patient - Find Doctors]
 *     summary: Specialisations, cities and languages for the filter dropdowns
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
// keep "/filters" ABOVE "/:doctorId" so "filters" is not read as a doctor id
router.get("/filters", authMiddleware, authorizeRoles(ROLES.PATIENT), PatientDoctorController.getFilterOptions)

/**
 * @swagger
 * /api/patient/doctors:
 *   get:
 *     tags: [Patient - Find Doctors]
 *     summary: All verified doctors (9 per page)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Doctor name or specialisation
 *       - in: query
 *         name: specialisation
 *         schema:
 *           type: string
 *       - in: query
 *         name: city
 *         schema:
 *           type: string
 *       - in: query
 *         name: language
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: number
 *           example: 1
 *     responses:
 *       200:
 *         description: Doctors fetched
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", authMiddleware, authorizeRoles(ROLES.PATIENT), PatientDoctorController.getAllDoctors)

/**
 * @swagger
 * /api/patient/doctors/{doctorId}:
 *   get:
 *     tags: [Patient - Find Doctors]
 *     summary: One verified doctor with profile and chambers
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: doctorId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Doctor fetched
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
router.get("/:doctorId", authMiddleware, authorizeRoles(ROLES.PATIENT), PatientDoctorController.getDoctorById)

/**
 * @swagger
 * /api/patient/doctors/{doctorId}/slots:
 *   get:
 *     tags: [Patient - Find Doctors]
 *     summary: Slots of one chamber on one date (no date = today)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: doctorId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: chamberId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           example: "2026-12-10"
 *     responses:
 *       200:
 *         description: Slots fetched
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
router.get("/:doctorId/slots", authMiddleware, authorizeRoles(ROLES.PATIENT), PatientDoctorController.getSlots)

module.exports = router
