const express = require("express")
const router = express.Router()

const CampCollectionController = require("../../controllers/bloodBank/campCollectionController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadBloodBank = require("../../middlewares/bloodBank/bloodBankMiddleware")
const { rejectHandoverSchema } = require("../../validators/bloodBank/campCollectionValidator")
const { ROLES } = require("../../utils/constants.utils.js")

// CHANGED: Order: auth -> role -> approved -> load record -> controller
const campOnly = [authMiddleware, authorizeRoles(ROLES.CAMP), requireApproval, loadBloodBank]
const bankOnly = [authMiddleware, authorizeRoles(ROLES.BLOOD_BANK), requireApproval, loadBloodBank]

// NOTE: /bank/... routes stay above /:collectionId so "bank" is not read as an id

/**
 * @swagger
 * /api/blood-bank/camp-collections/bank/incoming:
 *   get:
 *     tags: [Blood bank - Camp handovers]
 *     summary: Camp collections handed over to me, waiting for accept / reject
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: handovers
 */
router.get("/bank/incoming", ...bankOnly, CampCollectionController.getHandovers)

/**
 * @swagger
 * /api/blood-bank/camp-collections/bank/{collectionId}/accept:
 *   patch:
 *     tags: [Blood bank - Camp handovers]
 *     summary: Accept a handover (units are added to my inventory)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: collectionId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Accepted
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
router.patch("/bank/:collectionId/accept", ...bankOnly, CampCollectionController.acceptHandover)

/**
 * @swagger
 * /api/blood-bank/camp-collections/bank/{collectionId}/reject:
 *   patch:
 *     tags: [Blood bank - Camp handovers]
 *     summary: Reject a handover with a reason
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: collectionId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [reason]
 *             properties:
 *               reason: { type: string, example: "Units count does not match" }
 *     responses:
 *       200:
 *         description: Rejected
 */
router.patch("/bank/:collectionId/reject", ...bankOnly, validate(rejectHandoverSchema), CampCollectionController.rejectHandover)

/**
 * @swagger
 * /api/blood-bank/camp-collections:
 *   get:
 *     tags: [Camp - Collections]
 *     summary: My collections (ended camps are saved first) with status counts
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: collections, counts
 */
router.get("/", ...campOnly, CampCollectionController.getCollections)

/**
 * @swagger
 * /api/blood-bank/camp-collections/{collectionId}/recount:
 *   patch:
 *     tags: [Camp - Collections]
 *     summary: Count units again from donors marked donated (saved / rejected only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: collectionId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Recounted
 *       404:
 *         $ref: "#/components/responses/NotFound"
 */
router.patch("/:collectionId/recount", ...campOnly, CampCollectionController.recountCollection)

/**
 * @swagger
 * /api/blood-bank/camp-collections/{collectionId}/hand-over:
 *   patch:
 *     tags: [Camp - Collections]
 *     summary: Hand over the collection to the partner bank
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: collectionId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Handed over
 *       400:
 *         $ref: "#/components/responses/BadRequest"
 */
router.patch("/:collectionId/hand-over", ...campOnly, CampCollectionController.handOverToBank)

module.exports = router
