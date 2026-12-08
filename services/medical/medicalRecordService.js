// CHANGED: what React gets (same idea as toPrescriptionData)
const toMedicalRecordData = (record) => {
  return {
    id: record._id,
    title: record.title,
    recordType: record.recordType,
    recordDate: record.recordDate,
    doctorName: record.doctorName,
    hospitalName: record.hospitalName,
    notes: record.notes,
    file: {
      fileName: record.file.fileName,
      url: record.file.url,
      fileType: record.file.fileType,
      isPdf: record.file.fileType === "application/pdf", // React: open in new tab vs image preview
    },
    createdAt: record.createdAt, // upload date
    updatedAt: record.updatedAt,
  }
}

// CHANGED: Cloudinary folder per patient (same style as profile photo folder)
const getRecordFolder = (userId) => `seva/patients/${userId}/medical-records`

module.exports = {
  toMedicalRecordData,
  getRecordFolder,
}
