const express = require("express")
const router = express.Router()

const PatientFavoriteController = require("../../controllers/patient/favoriteController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const { addFavoriteSchema } = require("../../validators/patient/favoriteValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: new file, mounted at /api/patient/favorites
router.use(authMiddleware, authorizeRoles(ROLES.PATIENT))

/**
 * @swagger
 * /api/patient/favorites/ids:
 *   get:
 *     tags: [Patient - Saved]
 *     summary: Only ids of my saved doctors / hospitals (for heart buttons)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: data.saved
 */
router.get("/ids", PatientFavoriteController.getSavedIds) // CHANGED: keep above "/:id"

/**
 * @swagger
 * /api/patient/favorites:
 *   get:
 *     tags: [Patient - Saved]
 *     summary: My saved doctors and hospitals
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: type, schema: { type: string, enum: [doctor, hospital] } }
 *     responses:
 *       200:
 *         description: data.favorites
 *   post:
 *     tags: [Patient - Saved]
 *     summary: Save a doctor or hospital
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [favoriteType, itemId]
 *             properties:
 *               favoriteType: { type: string, enum: [doctor, hospital] }
 *               itemId: { type: string, description: "Doctor _id or Hospital _id" }
 *     responses:
 *       201:
 *         description: data.favorite
 *       404:
 *         description: Doctor / hospital not available
 *       409:
 *         description: Already saved
 */
router.get("/", PatientFavoriteController.getMyFavorites)
router.post("/", validate(addFavoriteSchema), PatientFavoriteController.addFavorite)

/**
 * @swagger
 * /api/patient/favorites/{id}:
 *   delete:
 *     tags: [Patient - Saved]
 *     summary: Remove from saved
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Removed
 */
router.delete("/:id", PatientFavoriteController.removeFavorite)

module.exports = router
