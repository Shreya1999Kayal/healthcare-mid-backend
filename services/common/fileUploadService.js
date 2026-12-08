const cloudinary = require("../../config/cloudinary")

class FileUploadService {
  // multer file -> Cloudinary. Returns { url, publicId }
  uploadFile(file, folder) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: "auto" }, // "auto" = works for images and PDFs
        (error, result) => {
          if (error) return reject(error)
          resolve({ url: result.secure_url, publicId: result.public_id })
        },
      )
      stream.end(file.buffer)
    })
  }

  // Removes an old file (used when a document is replaced or deleted)
  async deleteFile(publicId) {
    if (!publicId) return // no file saved -> nothing to delete
    await cloudinary.uploader.destroy(publicId)
  }
}

module.exports = new FileUploadService()