const express = require("express")
const router = express.Router()

const DonorController = require("../../controllers/donor/donorController")
const DonationRecordController = require("../../controllers/donor/donationRecordController")
const DonorReviewController = require("../../controllers/donor/donorReviewController")
const authMiddleware = require("../../middlewares/common/authMiddleware")
const authorizeRoles = require("../../middlewares/common/roleMiddleware")
const validate = require("../../middlewares/common/validationMiddleware")
const requireApproval = require("../../middlewares/common/approvalMiddleware")
const loadDonor = require("../../middlewares/donor/donorMiddleware")
const { verificationSchema, donorProfileSchema } = require("../../validators/donor/donorValidator")
const { changePasswordSchema } = require("../../validators/doctor/doctorValidator")
const { donorDocumentsUpload, donorPhotoUpload } = require("../../middlewares/common/uploadMiddleware")
const { ROLES } = require("../../utils/constants.utils.js")

router.get("/verification", authMiddleware, authorizeRoles(ROLES.DONOR), DonorController.getVerification)
router.get("/profile", authMiddleware, authorizeRoles(ROLES.DONOR), requireApproval, loadDonor, DonorController.getProfile)
router.put(
  "/settings/password",
  authMiddleware,
  authorizeRoles(ROLES.DONOR),
  validate(changePasswordSchema),
  DonorController.changePassword,
)
router.get(
  "/donation-records",
  authMiddleware,
  authorizeRoles(ROLES.DONOR),
  requireApproval,
  loadDonor,
  DonationRecordController.getMyDonationRecords,
)
router.get(
  "/reviews",
  authMiddleware,
  authorizeRoles(ROLES.DONOR),
  requireApproval,
  loadDonor,
  DonorReviewController.getMyReviews,
)
router.put(
  "/profile", authMiddleware, authorizeRoles(ROLES.DONOR), requireApproval, loadDonor,
  validate(donorProfileSchema), DonorController.updateProfile,
)
router.put(
  "/profile/photo", authMiddleware, authorizeRoles(ROLES.DONOR), requireApproval, loadDonor,
  donorPhotoUpload, DonorController.updateProfilePhoto,
)
router.delete("/profile/photo", authMiddleware, authorizeRoles(ROLES.DONOR), requireApproval, loadDonor, DonorController.deleteProfilePhoto)
router.post(
  "/verification", authMiddleware, authorizeRoles(ROLES.DONOR),
  donorDocumentsUpload, validate(verificationSchema), DonorController.submitVerification,
)
router.put(
  "/verification", authMiddleware, authorizeRoles(ROLES.DONOR),
  donorDocumentsUpload, validate(verificationSchema), DonorController.updateVerification,
)

module.exports = router
