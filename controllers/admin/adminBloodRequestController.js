// CHANGED: new file. Admin "Blood requests" page (view only), same style as adminDonorController
const BloodRequest = require("../../models/blood/BloodRequest")
const PatientBloodRequest = require("../../models/blood/PatientBloodRequest")
const PatientBloodTarget = require("../../models/blood/PatientBloodTarget")
require("../../models/hospital/Hospital") // so populate knows these models
require("../../models/bloodBank/BloodBank")
const { sendSuccess } = require("../../utils/response.utils.js")
const {
  STATUS,
  BLOOD_REQUESTER,
  BLOOD_REQUEST_STATUS,
  PATIENT_BLOOD_STATUS,
} = require("../../utils/constants.utils.js")

// database status -> page status (only the ones with a different name)
const HOSPITAL_STATUS = { [BLOOD_REQUEST_STATUS.REQUESTED]: "pending" }
const PATIENT_STATUS = {
  [PATIENT_BLOOD_STATUS.WAITING]: "pending",
  [PATIENT_BLOOD_STATUS.DONATED]: "delivered",
}

// Date -> "yyyy-mm-dd" in India time (server runs in UTC)
const toIndiaDate = (date) => new Date(new Date(date).getTime() + 330 * 60 * 1000).toISOString().slice(0, 10)

// BloodRequest -> page row
const fromHospitalRequest = (request) => {
  const isPatient = request.requesterType === BLOOD_REQUESTER.PATIENT // old patient requests
  const hospitalName = request.hospitalId ? request.hospitalId.hospitalName : "Hospital removed"

  return {
    id: request._id,
    source: isPatient ? "patient" : "hospital",
    patient: request.patient,
    hospital: isPatient ? request.hospitalName : hospitalName,
    provider: request.bloodBankId ? request.bloodBankId.bankName : "Blood bank removed",
    bloodGroup: request.group,
    units: request.units,
    urgency: request.urgency,
    status: HOSPITAL_STATUS[request.status] || request.status,
    createdAt: request.createdAt,
  }
}

// PatientBloodRequest -> page row (target = the provider that accepted, or undefined)
const fromPatientRequest = (request, target) => ({
  id: request._id,
  source: "patient",
  patient: request.patient,
  hospital: request.hospitalName,
  provider: target ? target.targetName : `Sent to ${request.targetCount} provider(s)`,
  bloodGroup: request.group,
  units: request.units,
  urgency: request.urgency,
  status: PATIENT_STATUS[request.status] || request.status,
  createdAt: request.createdAt,
})

class AdminBloodRequestController {
  // ================= BLOOD REQUESTS: LIST (search + filters + pagination) =================
  // ?page=1&limit=5&search=rahul&status=pending&bloodGroup=O+&urgency=emergency&source=patient
  getBloodRequests = async (req, res) => {
    const page = Math.max(Number(req.query.page) || 1, 1)
    const limit = Math.min(Math.max(Number(req.query.limit) || 5, 1), 50)
    const { search, status, bloodGroup, urgency, source } = req.query

    // 1. hospital -> blood bank
    const hospitalRequests = await BloodRequest.find()
      .populate("hospitalId", "hospitalName")
      .populate("bloodBankId", "bankName")

    // 2. patient -> many providers (unpaid ones were never sent, so skip them)
    const patientRequests = await PatientBloodRequest.find({
      status: { $ne: PATIENT_BLOOD_STATUS.AWAITING_PAYMENT },
    })

    // 3. the provider that accepted each patient request
    const targetIds = patientRequests.map((request) => request.acceptedTargetId).filter(Boolean)
    const targets = await PatientBloodTarget.find({ _id: { $in: targetIds } }).select("targetName")

    // 4. one list, newest first
    const requests = [
      ...hospitalRequests.map(fromHospitalRequest),
      ...patientRequests.map((request) => {
        const target = targets.find((item) => item._id.toString() === String(request.acceptedTargetId))
        return fromPatientRequest(request, target)
      }),
    ].sort((first, second) => second.createdAt - first.createdAt)

    // cards count ALL requests (not only the filtered page)
    const stats = {
      total: requests.length,
      pending: requests.filter((request) => request.status === "pending").length,
      delivered: requests.filter((request) => request.status === "delivered").length,
      emergency: requests.filter((request) => request.urgency === "emergency").length,
    }

    const text = String(search || "").trim().toLowerCase()
    const found = requests.filter((request) => {
      const values = [request.patient, request.hospital, request.provider, request.id.toString()]
      if (text && !values.some((value) => value.toLowerCase().includes(text))) return false
      if (status && request.status !== status) return false
      if (bloodGroup && request.bloodGroup !== bloodGroup) return false
      if (urgency && request.urgency !== urgency) return false
      if (source && request.source !== source) return false
      return true
    })

    const rows = found
      .slice((page - 1) * limit, page * limit)
      .map(({ createdAt, ...request }) => ({ ...request, requestedOn: toIndiaDate(createdAt) }))

    return sendSuccess(res, STATUS.OK, "Blood requests fetched successfully.", {
      requests: rows,
      stats,
      pagination: {
        totalItems: found.length,
        totalPages: Math.ceil(found.length / limit),
        page,
        limit,
      },
    })
  }
}

module.exports = new AdminBloodRequestController()
