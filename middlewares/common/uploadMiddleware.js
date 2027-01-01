const multer = require("multer")

const MAX_FILE_SIZE = 4 * 1024 * 1024 // CHANGED: 4 MB. Vercel rejects any request body over 4.5 MB

// File stays in memory (req.files[x][0].buffer) -> sent to Cloudinary by fileUploadService
const storage = multer.memoryStorage()

// PDF only
const fileFilter = (req, file, cb) => {
  if (file.mimetype === "application/pdf") return cb(null, true)
  const error = new Error("Only PDF files are allowed.")
  error.code = "INVALID_FILE_TYPE"
  return cb(error)
}

const upload = multer({ storage, fileFilter, limits: { fileSize: MAX_FILE_SIZE } })

// Same keys as VerificationDocumentKey in React
const hospitalDocumentsUpload = upload.fields([
  { name: "registrationCertificate", maxCount: 1 },
  { name: "nabhCertificate", maxCount: 1 },
  { name: "fireSafetyCertificate", maxCount: 1 },
])

// CHANGED: doctor application files, same keys as ApplicationDocumentKey in React
const doctorDocumentsUpload = upload.fields([
  { name: "registrationCertificate", maxCount: 1 },
  { name: "identityProof", maxCount: 1 },
  { name: "experienceCertificate", maxCount: 1 },
])

// CHANGED: blood bank / camp verification PDFs, same keys as BloodBankDocumentKey in React
const bloodBankDocumentsUpload = upload.fields([
  { name: "licence", maxCount: 1 },
  { name: "registrationCertificate", maxCount: 1 },
  { name: "addressProof", maxCount: 1 },
  { name: "nbtcCertificate", maxCount: 1 },
])

// CHANGED: profile photo -> images only (the upload above allows PDF only)
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"]

const imageFilter = (req, file, cb) => {
  if (IMAGE_TYPES.includes(file.mimetype)) return cb(null, true)
  const error = new Error("Only JPG, PNG or WEBP images are allowed.")
  error.code = "INVALID_FILE_TYPE" // errorMiddleware already handles this code
  return cb(error)
}

const imageUpload = multer({ storage, fileFilter: imageFilter, limits: { fileSize: MAX_FILE_SIZE } })

// CHANGED: one photo, key "photo" -> req.file
const doctorPhotoUpload = imageUpload.single("photo")
const patientPhotoUpload = imageUpload.single("photo") // CHANGED: patient profile photo, same rules as doctor
const bloodBankPhotoUpload = imageUpload.single("photo") // CHANGED: blood bank / camp profile photo, same rules as doctor
const donorPhotoUpload = imageUpload.single("photo")
const adminPhotoUpload = imageUpload.single("photo") // CHANGED: admin profile photo, same rules as patient

// CHANGED: medical record -> PDF or image (the uploads above allow only one of the two)
const RECORD_TYPES = ["application/pdf", ...IMAGE_TYPES]

const recordFilter = (req, file, cb) => {
  if (RECORD_TYPES.includes(file.mimetype)) return cb(null, true)
  const error = new Error("Only PDF, JPG, PNG or WEBP files are allowed.")
  error.code = "INVALID_FILE_TYPE" // errorMiddleware already handles this code
  return cb(error)
}

const recordUpload = multer({ storage, fileFilter: recordFilter, limits: { fileSize: MAX_FILE_SIZE } })

// CHANGED: one file, key "file" -> req.file
const medicalRecordUpload = recordUpload.single("file")

// Donor verification files: identity document and blood group report.
// CHANGED: 1.4 MB each (was 2 MB). Why: 3 files go in one request and Vercel rejects a body over 4.5 MB
const DONOR_FILE_SIZE = 1400 * 1024
const donorFileUpload = multer({ storage, fileFilter: recordFilter, limits: { fileSize: DONOR_FILE_SIZE } })
const donorDocumentsUpload = donorFileUpload.fields([
  { name: "identityProof", maxCount: 1 },
  { name: "bloodGroupReport", maxCount: 1 },
  { name: "fitCertificate", maxCount: 1 }, // CHANGED: new. Without it multer rejects the file
])

// CHANGED: patient blood request -> prescription + blood group test report (PDF or image)
// 2 MB each: both files go in one request and Vercel rejects a body over 4.5 MB
const BLOOD_FILE_SIZE = 2 * 1024 * 1024
const bloodFileUpload = multer({ storage, fileFilter: recordFilter, limits: { fileSize: BLOOD_FILE_SIZE } })

const bloodRequestFilesUpload = bloodFileUpload.fields([
  { name: "prescription", maxCount: 1 },
  { name: "testReport", maxCount: 1 },
])

// CHANGED: hospital profile photos -> images only, key "photos" -> req.files (array)
const HOSPITAL_PHOTO_LIMIT = 5 // same number as HOSPITAL_PHOTO_LIMIT in React
const hospitalPhotosUpload = imageUpload.array("photos", HOSPITAL_PHOTO_LIMIT)

module.exports = {
  hospitalDocumentsUpload,
  doctorDocumentsUpload,
  bloodBankDocumentsUpload, // CHANGED: blood bank / camp verification
  doctorPhotoUpload,
  patientPhotoUpload,
  bloodBankPhotoUpload, // CHANGED
  donorPhotoUpload,
  medicalRecordUpload, // CHANGED: patient medical records
  hospitalPhotosUpload, // CHANGED: hospital profile photos
  HOSPITAL_PHOTO_LIMIT, // CHANGED: used by the controller to check the total
  adminPhotoUpload, // CHANGED: admin profile photo
  bloodRequestFilesUpload, // CHANGED: patient blood request files
  donorDocumentsUpload,
}
