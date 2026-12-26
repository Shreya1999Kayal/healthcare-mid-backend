require("dotenv").config()
const mongoose = require("mongoose")
const PatientBloodRequest = require("./models/blood/PatientBloodRequest")
const PatientBloodTarget = require("./models/blood/PatientBloodTarget")
const { getReplyDeadline } = require("./services/blood/patientBloodRequestService")
const { PATIENT_BLOOD_STATUS, BLOOD_TARGET_STATUS } = require("./utils/constants.utils.js")

// CHANGED: run once: node fixBloodDeadlines.js
const fixDeadlines = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URL)
    const requests = await PatientBloodRequest.find({ status: PATIENT_BLOOD_STATUS.WAITING, paidAt: { $ne: null } })

    for (const request of requests) {
      const deadline = getReplyDeadline(request.requiredBy, request.paidAt)
      await PatientBloodRequest.updateOne({ _id: request._id }, { expiresAt: deadline })
      await PatientBloodTarget.updateMany(
        { requestId: request._id, status: BLOOD_TARGET_STATUS.PENDING },
        { expiresAt: deadline },
      )
    }
    console.log("Requests updated:", requests.length)
  } catch (error) {
    console.error("Fix failed:", error.message)
  } finally {
    await mongoose.disconnect()
    process.exit()
  }
}

fixDeadlines()
