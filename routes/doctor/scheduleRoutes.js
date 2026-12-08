const express = require("express")
const router = express.Router()

const ScheduleController = require("../../controllers/doctor/scheduleController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadDoctor = require("../../middlewares/doctor/doctorMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { scheduleSchema, leaveSchema, specialScheduleSchema } = require("../../validators/doctor/doctorValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file
// Every route: logged in -> doctor -> approved by admin -> req.doctor loaded
router.use(authMiddleware, authorizeRoles(ROLES.DOCTOR), requireApproval, loadDoctor)

/**
 * @swagger
 * /api/doctor/schedule:
 *   get:
 *     tags: [Doctor - Schedule and Slots]
 *     summary: Weekly schedule, upcoming leaves and special days of one chamber
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: chamberId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Schedule (null if not set yet), leaves, specials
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
router.get("/", ScheduleController.getSchedule)

/**
 * @swagger
 * /api/doctor/schedule/slots:
 *   get:
 *     tags: [Doctor - Schedule and Slots]
 *     summary: Slot preview of one chamber on one date
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: chamberId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: date
 *         required: false
 *         schema:
 *           type: string
 *           example: "2026-12-10"
 *         description: yyyy-mm-dd, today if empty
 *     responses:
 *       200:
 *         description: status (open / leave / closed / paused), label, hours, slots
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
router.get("/slots", ScheduleController.getSlots)

/**
 * @swagger
 * /api/doctor/schedule/leaves:
 *   post:
 *     tags: [Doctor - Schedule and Slots]
 *     summary: Block dates (chamberId "all" = every chamber)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/LeaveRequest"
 *     responses:
 *       201:
 *         description: Added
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
router.post("/leaves", validate(leaveSchema), ScheduleController.addLeave)

/**
 * @swagger
 * /api/doctor/schedule/leaves/{id}:
 *   delete:
 *     tags: [Doctor - Schedule and Slots]
 *     summary: Remove a leave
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
router.delete("/leaves/:id", ScheduleController.removeLeave)

/**
 * @swagger
 * /api/doctor/schedule/specials:
 *   post:
 *     tags: [Doctor - Schedule and Slots]
 *     summary: Add special hours for one date
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/SpecialScheduleRequest"
 *     responses:
 *       201:
 *         description: Added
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
 *       409:
 *         $ref: "#/components/responses/Conflict"
 */
router.post("/specials", validate(specialScheduleSchema), ScheduleController.addSpecial)

/**
 * @swagger
 * /api/doctor/schedule/specials/{id}:
 *   delete:
 *     tags: [Doctor - Schedule and Slots]
 *     summary: Remove a special day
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
router.delete("/specials/:id", ScheduleController.removeSpecial)

/**
 * @swagger
 * /api/doctor/schedule/{chamberId}:
 *   put:
 *     tags: [Doctor - Schedule and Slots]
 *     summary: Save weekly schedule of one chamber (adds the first time, edits after)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: chamberId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/ScheduleRequest"
 *     responses:
 *       200:
 *         description: Saved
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
router.put("/:chamberId", validate(scheduleSchema), ScheduleController.saveSchedule) // keep last

module.exports = router
