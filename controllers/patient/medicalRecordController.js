const mongoose = require("mongoose")
const MedicalRecord = require("../../models/medical/MedicalRecord")
const fileUploadService = require("../../services/common/fileUploadService")
const { toMedicalRecordData, getRecordFolder } = require("../../services/medical/medicalRecordService")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, MEDICAL_RECORD_TYPES } = require("../../utils/constants.utils.js")

// CHANGED: new file, patient uploads and manages own medical records

// CHANGED: one helper -> own record only (_id + patientId), null if not found
const findMyRecord = async (id, userId) => {
  if (!mongoose.Types.ObjectId.isValid(id)) return null
  return MedicalRecord.findOne({ _id: id, patientId: userId })
}

class PatientMedicalRecordController {
  // ================= UPLOAD =================
  uploadRecord = async (req, res) => {
    // 1. file is required on create
    if (!req.file) {
      return sendError(res, STATUS.BAD_REQUEST, "Please choose a file to upload.")
    }

    // 2. send file to Cloudinary
    const { url, publicId } = await fileUploadService.uploadFile(req.file, getRecordFolder(req.user._id))

    // 3. save record (req.body already checked by validator)
    const record = await MedicalRecord.create({
      ...req.body,
      patientId: req.user._id,
      file: { fileName: req.file.originalname, url, publicId, fileType: req.file.mimetype },
    })

    return sendSuccess(res, STATUS.CREATED, "Medical record uploaded successfully.", {
      record: toMedicalRecordData(record),
    })
  }

  // ================= LIST =================
  getMyRecords = async (req, res) => {
    const filter = { patientId: req.user._id }

    // ?type=lab-report -> only that type (unknown type is ignored)
    if (MEDICAL_RECORD_TYPES.includes(req.query.type)) {
      filter.recordType = req.query.type
    }

    const records = await MedicalRecord.find(filter).sort({ recordDate: -1, createdAt: -1 }) // newest report first

    return sendSuccess(res, STATUS.OK, "Medical records fetched successfully.", {
      records: records.map(toMedicalRecordData),
    })
  }

  // ================= GET ONE =================
  getMyRecord = async (req, res) => {
    const record = await findMyRecord(req.params.id, req.user._id)
    if (!record) {
      return sendError(res, STATUS.NOT_FOUND, "Medical record not found.")
    }

    return sendSuccess(res, STATUS.OK, "Medical record fetched successfully.", {
      record: toMedicalRecordData(record),
    })
  }

  // ================= UPDATE =================
  updateRecord = async (req, res) => {
    const record = await findMyRecord(req.params.id, req.user._id)
    if (!record) {
      return sendError(res, STATUS.NOT_FOUND, "Medical record not found.")
    }

    // 1. new file? upload it FIRST, so the old one stays if upload fails
    let oldPublicId = ""
    if (req.file) {
      const { url, publicId } = await fileUploadService.uploadFile(req.file, getRecordFolder(req.user._id))
      oldPublicId = record.file.publicId
      record.file = { fileName: req.file.originalname, url, publicId, fileType: req.file.mimetype }
    }

    // 2. details (only fields the validator allowed)
    record.set(req.body)
    await record.save()

    // 3. now remove the old file from Cloudinary
    await fileUploadService.deleteFile(oldPublicId) // nothing happens if "" (no new file)

    return sendSuccess(res, STATUS.OK, "Medical record updated successfully.", {
      record: toMedicalRecordData(record),
    })
  }

  // ================= DELETE =================
  deleteRecord = async (req, res) => {
    const record = await findMyRecord(req.params.id, req.user._id)
    if (!record) {
      return sendError(res, STATUS.NOT_FOUND, "Medical record not found.")
    }

    await fileUploadService.deleteFile(record.file.publicId)
    await MedicalRecord.deleteOne({ _id: record._id })

    return sendSuccess(res, STATUS.OK, "Medical record deleted successfully.", {
      id: record._id, // React removes it from the list
    })
  }
}

module.exports = new PatientMedicalRecordController()
