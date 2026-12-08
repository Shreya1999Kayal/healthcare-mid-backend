const express = require("express")
const router = express.Router()

const AdminController = require("../../controllers/admin/adminController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

// Middleware on each route (not router.use), because this router is mounted on "/admin"
// and router.use would also catch other /admin URLs

/**
 * @swagger
 * /api/admin/hospitals:
 *   get:
 *     tags: [Admin - Hospitals]
 *     summary: Approved hospitals for Hospital management (paginated)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: number
 *           example: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: number
 *           example: 5
 *     responses:
 *       200:
 *         description: data.hospitals and data.pagination
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/hospitals", authMiddleware, authorizeRoles(ROLES.ADMIN), AdminController.getHospitals)

/**
 * @swagger
 * /api/admin/hospitals/{userId}/active:
 *   patch:
 *     tags: [Admin - Hospitals]
 *     summary: Turn a hospital account active / inactive (inactive = cannot login)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: userId from the hospital list
 *     responses:
 *       200:
 *         description: Status changed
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
router.patch("/hospitals/:userId/active", authMiddleware, authorizeRoles(ROLES.ADMIN), AdminController.toggleHospitalActive)

/**
 * @swagger
 * /api/admin/hospitals/{userId}:
 *   delete:
 *     tags: [Admin - Hospitals]
 *     summary: Permanently delete a hospital account and all its data
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Deleted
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
router.delete("/hospitals/:userId", authMiddleware, authorizeRoles(ROLES.ADMIN), AdminController.deleteHospital)

// CHANGED: doctor management (same as hospitals)

/**
 * @swagger
 * /api/admin/doctors:
 *   get:
 *     tags: [Admin - Doctors]
 *     summary: Approved doctors for Doctor management (filters + pagination)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: number, example: 1 } }
 *       - { in: query, name: limit, schema: { type: number, example: 5 } }
 *       - { in: query, name: search, schema: { type: string }, description: name or email }
 *       - { in: query, name: specialisation, schema: { type: string } }
 *       - { in: query, name: status, schema: { type: string, enum: [active, inactive] } }
 *     responses:
 *       200:
 *         description: data.doctors, data.stats, data.specialisations, data.pagination
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       403:
 *         $ref: "#/components/responses/Forbidden"
 */
router.get("/doctors", authMiddleware, authorizeRoles(ROLES.ADMIN), AdminController.getDoctors)

/**
 * @swagger
 * /api/admin/doctors/{userId}/active:
 *   patch:
 *     tags: [Admin - Doctors]
 *     summary: Turn a doctor account active / inactive (inactive = cannot login)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Status changed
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
router.patch("/doctors/:userId/active", authMiddleware, authorizeRoles(ROLES.ADMIN), AdminController.toggleDoctorActive)

/**
 * @swagger
 * /api/admin/doctors/{userId}:
 *   delete:
 *     tags: [Admin - Doctors]
 *     summary: Permanently delete a doctor account and all its data
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Deleted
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
router.delete("/doctors/:userId", authMiddleware, authorizeRoles(ROLES.ADMIN), AdminController.deleteDoctor)

module.exports = router
