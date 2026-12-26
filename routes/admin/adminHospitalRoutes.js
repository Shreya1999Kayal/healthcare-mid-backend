const express = require("express")
// CHANGED: new file. mergeParams so :userId from routes/index.js reaches req.params
const router = express.Router({ mergeParams: true })

const AdminController = require("../../controllers/admin/adminController")
const BranchController = require("../../controllers/hospital/branchController")
const DepartmentController = require("../../controllers/hospital/departmentController")
const HospitalBedController = require("../../controllers/hospital/hospitalBedController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const loadHospitalForAdmin = require("../../middlewares/admin/adminHospitalMiddleware")
const { branchSchema, branchStatusSchema } = require("../../validators/hospital/branchValidator")
const { departmentSchema, departmentStatusSchema } = require("../../validators/hospital/departmentValidator")
const { wardSchema, wardOccupiedSchema } = require("../../validators/hospital/hospitalBedValidator")
const AmbulanceController = require("../../controllers/hospital/ambulanceController") // CHANGED: same controller as the hospital
const {
  ambulanceSchema,
  ambulanceTripSchema,
  ambulanceStatusSchema,
} = require("../../validators/hospital/ambulanceValidator") // CHANGED
const { ROLES } = require("../../utils/constants.utils.js")
const AdminHospitalDoctorController = require("../../controllers/admin/adminHospitalDoctorController") // CHANGED
const { rejectSchema } = require("../../validators/admin/adminValidator") // CHANGED: same reason rule as verification

// Middleware on each route (not router.use), because PATCH /:userId/active and
// DELETE /:userId stay in adminRoutes.js and must pass through this router untouched
const adminOnHospital = [authMiddleware, authorizeRoles(ROLES.ADMIN), loadHospitalForAdmin]

/**
 * @swagger
 * /api/admin/hospitals/{userId}:
 *   get:
 *     tags: [Admin - Hospital details]
 *     summary: Profile and documents of one hospital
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
 *         description: data.hospital
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.get("/", adminOnHospital, AdminController.getHospitalDetails)

// ================= BRANCHES (same body as /api/hospital/branches) =================
/**
 * @swagger
 * /api/admin/hospitals/{userId}/branches:
 *   get:
 *     tags: [Admin - Hospital details]
 *     summary: Branches of this hospital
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
 *         description: data.branches
 *   post:
 *     tags: [Admin - Hospital details]
 *     summary: Add a branch for this hospital
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       201:
 *         description: data.branch
 */
router.get("/branches", adminOnHospital, BranchController.getBranches)
router.post("/branches", adminOnHospital, validate(branchSchema), BranchController.createBranch)

/**
 * @swagger
 * /api/admin/hospitals/{userId}/branches/{id}:
 *   put:
 *     tags: [Admin - Hospital details]
 *     summary: Edit a branch
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: data.branch
 *   delete:
 *     tags: [Admin - Hospital details]
 *     summary: Delete a branch (not the main one)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: data.id
 */
router.put("/branches/:id", adminOnHospital, validate(branchSchema), BranchController.updateBranch)
router.delete("/branches/:id", adminOnHospital, BranchController.deleteBranch)

/**
 * @swagger
 * /api/admin/hospitals/{userId}/branches/{id}/status:
 *   patch:
 *     tags: [Admin - Hospital details]
 *     summary: Branch active / inactive
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               status: { type: string, example: inactive }
 *     responses:
 *       200:
 *         description: data.branch
 */
router.patch("/branches/:id/status", adminOnHospital, validate(branchStatusSchema), BranchController.updateBranchStatus)

// ================= DEPARTMENTS (same body as /api/hospital/departments) =================
/**
 * @swagger
 * /api/admin/hospitals/{userId}/departments:
 *   get:
 *     tags: [Admin - Hospital details]
 *     summary: Departments of this hospital
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: data.departments
 *   post:
 *     tags: [Admin - Hospital details]
 *     summary: Add a department for this hospital
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       201:
 *         description: data.department
 */
router.get("/departments", adminOnHospital, DepartmentController.getDepartments)
router.post("/departments", adminOnHospital, validate(departmentSchema), DepartmentController.createDepartment)

/**
 * @swagger
 * /api/admin/hospitals/{userId}/departments/{id}:
 *   put:
 *     tags: [Admin - Hospital details]
 *     summary: Edit a department
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: data.department
 *   delete:
 *     tags: [Admin - Hospital details]
 *     summary: Delete a department
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: data.id
 */
router.put("/departments/:id", adminOnHospital, validate(departmentSchema), DepartmentController.updateDepartment)
router.delete("/departments/:id", adminOnHospital, DepartmentController.deleteDepartment)

/**
 * @swagger
 * /api/admin/hospitals/{userId}/departments/{id}/status:
 *   patch:
 *     tags: [Admin - Hospital details]
 *     summary: Department open / closed
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               status: { type: string, example: closed }
 *     responses:
 *       200:
 *         description: data.department
 */
router.patch("/departments/:id/status", adminOnHospital, validate(departmentStatusSchema), DepartmentController.updateDepartmentStatus)

// ================= BEDS AND ICU (same body as /api/hospital/beds) =================
/**
 * @swagger
 * /api/admin/hospitals/{userId}/beds:
 *   get:
 *     tags: [Admin - Hospital details]
 *     summary: Wards of this hospital
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: data.wards
 *   post:
 *     tags: [Admin - Hospital details]
 *     summary: Add a ward for this hospital
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       201:
 *         description: data.ward
 */
router.get("/beds", adminOnHospital, HospitalBedController.getWards)
router.post("/beds", adminOnHospital, validate(wardSchema), HospitalBedController.createWard)

/**
 * @swagger
 * /api/admin/hospitals/{userId}/beds/{id}:
 *   put:
 *     tags: [Admin - Hospital details]
 *     summary: Edit a ward
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: data.ward
 *   delete:
 *     tags: [Admin - Hospital details]
 *     summary: Delete a ward (only when empty)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: data.id
 */
router.put("/beds/:id", adminOnHospital, validate(wardSchema), HospitalBedController.updateWard)
router.delete("/beds/:id", adminOnHospital, HospitalBedController.deleteWard)

/**
 * @swagger
 * /api/admin/hospitals/{userId}/beds/{id}/occupied:
 *   patch:
 *     tags: [Admin - Hospital details]
 *     summary: Admit (+1) / discharge (-1)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               change: { type: number, example: 1 }
 *     responses:
 *       200:
 *         description: data.ward
 */
router.patch("/beds/:id/occupied", adminOnHospital, validate(wardOccupiedSchema), HospitalBedController.changeOccupied)

// ================= AMBULANCES (same body as /api/hospital/ambulances) ================= (CHANGED)
/**
 * @swagger
 * /api/admin/hospitals/{userId}/ambulances:
 *   get:
 *     tags: [Admin - Hospital details]
 *     summary: Ambulances of this hospital
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: data.ambulances
 *   post:
 *     tags: [Admin - Hospital details]
 *     summary: Add an ambulance for this hospital
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/AmbulanceRequest"
 *     responses:
 *       201:
 *         description: data.ambulance
 */
router.get("/ambulances", adminOnHospital, AmbulanceController.getAmbulances)
router.post("/ambulances", adminOnHospital, validate(ambulanceSchema), AmbulanceController.createAmbulance)

/**
 * @swagger
 * /api/admin/hospitals/{userId}/ambulances/{id}:
 *   put:
 *     tags: [Admin - Hospital details]
 *     summary: Edit an ambulance
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/AmbulanceRequest"
 *     responses:
 *       200:
 *         description: data.ambulance
 *   delete:
 *     tags: [Admin - Hospital details]
 *     summary: Delete an ambulance (not while on a trip)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: data.id
 */
router.put("/ambulances/:id", adminOnHospital, validate(ambulanceSchema), AmbulanceController.updateAmbulance)
router.delete("/ambulances/:id", adminOnHospital, AmbulanceController.deleteAmbulance)

/**
 * @swagger
 * /api/admin/hospitals/{userId}/ambulances/{id}/dispatch:
 *   patch:
 *     tags: [Admin - Hospital details]
 *     summary: Send an available ambulance on a trip
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/AmbulanceDispatchRequest"
 *     responses:
 *       200:
 *         description: data.ambulance
 */
router.patch("/ambulances/:id/dispatch", adminOnHospital, validate(ambulanceTripSchema), AmbulanceController.dispatchAmbulance)

/**
 * @swagger
 * /api/admin/hospitals/{userId}/ambulances/{id}/complete:
 *   patch:
 *     tags: [Admin - Hospital details]
 *     summary: Complete the trip
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: data.ambulance
 */
router.patch("/ambulances/:id/complete", adminOnHospital, AmbulanceController.completeTrip)

/**
 * @swagger
 * /api/admin/hospitals/{userId}/ambulances/{id}/status:
 *   patch:
 *     tags: [Admin - Hospital details]
 *     summary: Send to maintenance or back in service
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: userId, required: true, schema: { type: string } }
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/AmbulanceStatusRequest"
 *     responses:
 *       200:
 *         description: data.ambulance
 */
router.patch("/ambulances/:id/status", adminOnHospital, validate(ambulanceStatusSchema), AmbulanceController.changeStatus)

// ================= DOCTORS (hospital's add-doctor requests) =================
// CHANGED: new
/**
 * @swagger
 * /api/admin/hospitals/{userId}/doctors:
 *   get:
 *     tags: [Admin - Hospital details]
 *     summary: Doctors of this hospital (pending, approved, rejected)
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
 *         description: data.doctors
 */
router.get("/doctors", adminOnHospital, AdminHospitalDoctorController.getHospitalDoctorLinks)

/**
 * @swagger
 * /api/admin/hospitals/{userId}/doctors/{linkId}/approve:
 *   patch:
 *     tags: [Admin - Hospital details]
 *     summary: Approve a doctor request (doctor joins the hospital)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: linkId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Approved
 *       400:
 *         description: Not pending, or doctor no longer verified
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/doctors/:linkId/approve", adminOnHospital, AdminHospitalDoctorController.approveHospitalDoctor)

/**
 * @swagger
 * /api/admin/hospitals/{userId}/doctors/{linkId}/reject:
 *   patch:
 *     tags: [Admin - Hospital details]
 *     summary: Reject a doctor request with a reason
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: linkId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [reason]
 *             properties:
 *               reason:
 *                 type: string
 *                 example: This doctor does not work at your hospital.
 *     responses:
 *       200:
 *         description: Rejected
 *       400:
 *         description: Not pending / reason missing
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch(
  "/doctors/:linkId/reject",
  adminOnHospital,
  validate(rejectSchema),
  AdminHospitalDoctorController.rejectHospitalDoctor,
)

module.exports = router
