// CHANGED: new file. Hospital "Patient records" (read-only): admitted, discharged, transferred + completed visits
const EmergencyCase = require("../../models/hospital/EmergencyCase")
const Appointment = require("../../models/appointment/Appointment")
const Chamber = require("../../models/doctor/Chamber")
const { APPOINTMENT_POPULATE, toAppointmentData } = require("../../services/appointment/appointmentService")
const { sendSuccess } = require("../../utils/response.utils.js")
const { STATUS, EMERGENCY_STATUS, APPOINTMENT_STATUS, CHAMBER_TYPES } = require("../../utils/constants.utils.js")

const { ADMITTED, DISCHARGED, TRANSFERRED } = EMERGENCY_STATUS

// Date -> "yyyy-mm-dd" in India time (server runs in UTC)
const toIndiaDate = (date) => new Date(new Date(date).getTime() + 330 * 60 * 1000).toISOString().slice(0, 10)

// date of one timeline step, "" when that step never happened
const getStepDate = (timeline, statuses) => {
  const line = timeline.find((item) => statuses.includes(item.status))
  return line ? toIndiaDate(line.at) : ""
}

// emergency case -> table row
const fromCase = (item) => ({
  id: item._id,
  source: "emergency",
  patient: item.patient,
  details: [item.age !== null ? `${item.age} yrs` : "", item.gender].filter(Boolean).join(" · "),
  problem: item.complaint,
  doctor: item.assignedDoctor,
  department: item.departmentId ? item.departmentId.name : "",
  ward: item.wardId ? item.wardId.name : "",
  visitDate: toIndiaDate(item.createdAt),
  admittedOn: getStepDate(item.timeline, [ADMITTED]),
  dischargedOn: getStepDate(item.timeline, [DISCHARGED, TRANSFERRED]),
  status: item.status,
})

// completed appointment -> table row (doctor's private notes are not sent)
const fromAppointment = (appointment) => {
  const data = toAppointmentData(appointment)
  return {
    id: data.id,
    source: "appointment",
    patient: data.patient ? data.patient.name : "Patient removed",
    details: data.patient ? data.patient.email : "",
    problem: data.reason,
    doctor: data.doctor ? data.doctor.name : "",
    department: data.doctor ? data.doctor.specialisation : "",
    ward: "",
    visitDate: data.date,
    admittedOn: "",
    dischargedOn: "",
    status: data.status,
  }
}

// newest activity of a record, used for sorting
const getLastDate = (record) => record.dischargedOn || record.admittedOn || record.visitDate

class HospitalPatientRecordController {
  // ================= LIST (search + status + pagination) =================
  // ?page=1&limit=10&search=rahul&status=discharged
  getRecords = async (req, res) => {
    const page = Math.max(Number(req.query.page) || 1, 1)
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50)
    const { search, status } = req.query

    // 1. emergency patients who were admitted, discharged or transferred
    const cases = await EmergencyCase.find({
      hospitalId: req.hospital._id,
      status: { $in: [ADMITTED, DISCHARGED, TRANSFERRED] },
    })
      .populate("departmentId", "name")
      .populate("wardId", "name")

    // 2. completed visits at this hospital's chambers (a removed doctor's old visits stay)
    const chambers = await Chamber.find({ hospitalId: req.hospital._id, chamberType: CHAMBER_TYPES.HOSPITAL }).select("_id")
    const appointments = await Appointment.find({
      chamberId: { $in: chambers.map((chamber) => chamber._id) },
      status: APPOINTMENT_STATUS.COMPLETED,
    }).populate(APPOINTMENT_POPULATE)

    // 3. one list, newest first
    const records = [...cases.map(fromCase), ...appointments.map(fromAppointment)].sort((first, second) =>
      getLastDate(second).localeCompare(getLastDate(first)),
    )

    // 4. cards count ALL records (not only the filtered page)
    const countOf = (value) => records.filter((record) => record.status === value).length
    const stats = {
      total: records.length,
      admitted: countOf(ADMITTED),
      discharged: countOf(DISCHARGED),
      completed: countOf(APPOINTMENT_STATUS.COMPLETED),
    }

    // 5. search + status filter
    const text = String(search || "").trim().toLowerCase()
    const found = records.filter((record) => {
      const values = [record.patient, record.doctor, record.problem]
      if (text && !values.some((value) => value.toLowerCase().includes(text))) return false
      if (status && record.status !== status) return false
      return true
    })

    return sendSuccess(res, STATUS.OK, "Patient records fetched successfully.", {
      records: found.slice((page - 1) * limit, page * limit),
      stats,
      pagination: { totalItems: found.length, totalPages: Math.ceil(found.length / limit), page, limit },
    })
  }
}

module.exports = new HospitalPatientRecordController()
