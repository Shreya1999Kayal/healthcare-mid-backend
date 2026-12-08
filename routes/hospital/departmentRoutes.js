const express = require("express")
const router = express.Router()

const DepartmentController = require("../../controllers/hospital/departmentController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadHospital = require("../../middlewares/hospital/hospitalMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { departmentSchema, departmentStatusSchema } = require("../../validators/hospital/departmentValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// Every route: logged in -> hospital -> approved by admin -> req.hospital loaded
router.use(authMiddleware, authorizeRoles(ROLES.HOSPITAL), requireApproval, loadHospital)

/**
 * @swagger
 * /api/hospital/departments:
 *   get:
 *     tags: [Hospital - Departments]
 *     summary: My departments (empty list for a new hospital)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Departments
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
router.get("/", DepartmentController.getDepartments)

/**
 * @swagger
 * /api/hospital/departments:
 *   post:
 *     tags: [Hospital - Departments]
 *     summary: Add a department
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/DepartmentRequest"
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
 *       409:
 *         $ref: "#/components/responses/Conflict"
 */
router.post("/", validate(departmentSchema), DepartmentController.createDepartment)

/**
 * @swagger
 * /api/hospital/departments/{id}:
 *   put:
 *     tags: [Hospital - Departments]
 *     summary: Edit a department
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/DepartmentRequest"
 *     responses:
 *       200:
 *         description: Updated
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
router.put("/:id", validate(departmentSchema), DepartmentController.updateDepartment)

/**
 * @swagger
 * /api/hospital/departments/{id}/status:
 *   patch:
 *     tags: [Hospital - Departments]
 *     summary: Open or close a department
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/DepartmentStatusRequest"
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
router.patch("/:id/status", validate(departmentStatusSchema), DepartmentController.updateDepartmentStatus)

/**
 * @swagger
 * /api/hospital/departments/{id}:
 *   delete:
 *     tags: [Hospital - Departments]
 *     summary: Delete a department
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
router.delete("/:id", DepartmentController.deleteDepartment)

module.exports = router
