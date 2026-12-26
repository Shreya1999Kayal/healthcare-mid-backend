const express = require("express")
const router = express.Router()

const HospitalDoctorController = require("../../controllers/hospital/hospitalDoctorController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadHospital = require("../../middlewares/hospital/hospitalMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file
// requireApproval = only admin-verified hospitals can see / add / remove doctors
router.use(authMiddleware, authorizeRoles(ROLES.HOSPITAL), requireApproval, loadHospital)

/**
 * @swagger
 * /api/hospital/doctors:
 *   get:
 *     tags: [Hospital - Doctors]
 *     summary: Doctors in my hospital (empty for a new hospital)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Doctor list
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/", HospitalDoctorController.getHospitalDoctors)

/**
 * @swagger
 * /api/hospital/doctors/verified:
 *   get:
 *     tags: [Hospital - Doctors]
 *     summary: Admin-verified doctors not yet in my hospital
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Verified doctor list
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/verified", HospitalDoctorController.getVerifiedDoctors)

/**
 * @swagger
 * /api/hospital/doctors/requests:
 *   get:
 *     tags: [Hospital - Doctors]
 *     summary: My doctor requests waiting for admin (pending) or rejected
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: data.requests
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/requests", HospitalDoctorController.getDoctorRequests) // CHANGED: new

/**
 * @swagger
 * /api/hospital/doctors/{doctorId}:
 *   post:
 *     tags: [Hospital - Doctors]
 *     summary: Send a request to add a verified doctor (admin approves) # CHANGED
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: doctorId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       201:
 *         description: Added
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
 *       409:
 *         $ref: "#/components/responses/Conflict"
 */
router.post("/:doctorId", HospitalDoctorController.addDoctor)

/**
 * @swagger
 * /api/hospital/doctors/{doctorId}:
 *   delete:
 *     tags: [Hospital - Doctors]
 *     summary: Remove a doctor from my hospital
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
 *         description: Removed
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
router.delete("/:doctorId", HospitalDoctorController.removeDoctor)

module.exports = router
