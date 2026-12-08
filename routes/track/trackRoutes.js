const express = require("express")
const router = express.Router()

const TrackController = require("../../controllers/track/trackController")
const validate = require("../../middlewares/common/validationMiddleware")
const { trackLocationSchema } = require("../../validators/hospital/emergencyRequestValidator")
const { trackLimiter } = require("../../utils/limiter.utils.js")

// CHANGED: new file, mounted at /api/track in routes/index.js
// PUBLIC: no authMiddleware - the driver has no login, the token in the link is the key
router.use(trackLimiter)

/**
 * @swagger
 * /api/track/{token}:
 *   get:
 *     tags: [Track - Ambulance (public)]
 *     summary: Driver opens the trip link (patient, pickup, ER branch)
 *     parameters:
 *       - in: path
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Trip fetched
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 *       429:
 *         description: Too many requests
 */
router.get("/:token", TrackController.getTrip)

/**
 * @swagger
 * /api/track/{token}/location:
 *   patch:
 *     tags: [Track - Ambulance (public)]
 *     summary: Driver's phone sends the ambulance location (every ~15s)
 *     parameters:
 *       - in: path
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [lat, lng]
 *             properties:
 *               lat: { type: number, example: 22.5726 }
 *               lng: { type: number, example: 88.3639 }
 *     responses:
 *       200:
 *         description: Location updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/:token/location", validate(trackLocationSchema), TrackController.updateLocation)

/**
 * @swagger
 * /api/track/{token}/picked-up:
 *   patch:
 *     tags: [Track - Ambulance (public)]
 *     summary: Driver marks the patient as picked up (ETA now counts to the hospital)
 *     parameters:
 *       - in: path
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Picked up
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/SuccessResponse"
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/:token/picked-up", TrackController.markPickedUp)

module.exports = router
