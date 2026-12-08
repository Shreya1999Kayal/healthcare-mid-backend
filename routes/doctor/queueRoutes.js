const express = require("express")
const router = express.Router()

const DoctorQueueController = require("../../controllers/doctor/queueController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadDoctor = require("../../middlewares/doctor/doctorMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/doctor/queue (same guard as appointmentRoutes)
router.use(authMiddleware, authorizeRoles(ROLES.DOCTOR), requireApproval, loadDoctor)

/**
 * @swagger
 * /api/doctor/queue:
 *   get:
 *     tags: [Doctor - Queue]
 *     summary: Today's queue (confirmed + completed) with average minutes
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Queue fetched
 */
router.get("/", DoctorQueueController.getQueue)

/**
 * @swagger
 * /api/doctor/queue/call-next/{chamberId}:
 *   patch:
 *     tags: [Doctor - Queue]
 *     summary: Finish the patient inside and call the next one
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: chamberId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Queue updated
 */
router.patch("/call-next/:chamberId", DoctorQueueController.callNext)

/**
 * @swagger
 * /api/doctor/queue/{id}/check-in:
 *   patch:
 *     tags: [Doctor - Queue]
 *     summary: Patient arrived
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Queue updated
 */
router.patch("/:id/check-in", DoctorQueueController.checkIn)

/**
 * @swagger
 * /api/doctor/queue/{id}/skip:
 *   patch:
 *     tags: [Doctor - Queue]
 *     summary: Move patient to the end of the line
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Queue updated
 */
router.patch("/:id/skip", DoctorQueueController.skip)

/**
 * @swagger
 * /api/doctor/queue/{id}/done:
 *   patch:
 *     tags: [Doctor - Queue]
 *     summary: Finish consultation (appointment becomes completed)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Queue updated
 */
router.patch("/:id/done", DoctorQueueController.markDone)

module.exports = router