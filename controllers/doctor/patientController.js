const mongoose = require("mongoose")
const Appointment = require("../../models/appointment/Appointment")
const Patient = require("../../models/patient/Patient")
const User = require("../../models/user/User")
const Prescription = require("../../models/medical/Prescription")
const MedicalRecord = require("../../models/medical/MedicalRecord")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, APPOINTMENT_STATUS } = require("../../utils/constants.utils.js")
const { APPOINTMENT_POPULATE, toAppointmentData } = require("../../services/appointment/appointmentService")
const { PRESCRIPTION_POPULATE, toPrescriptionData } = require("../../services/medical/prescriptionService")
const { toMedicalRecordData } = require("../../services/medical/medicalRecordService")
const { getTodayIso } = require("../../services/doctor/slotService")

// CHANGED: new file, doctor sees only patients who booked with them (req.doctor comes from loadDoctor)

// Bookings that give the doctor access (unpaid holds and cancelled ones don't)
const ACCESS_STATUSES = [APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.COMPLETED]

// name / email / phone from User, age / gender / blood group from Patient profile
const toProfileData = (user, profile) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone || "",
  age: profile ? profile.age : null,
  gender: profile ? profile.gender : "",
  bloodGroup: profile ? profile.bloodGroup : "",
})

class DoctorPatientController {
  // ================= MY PATIENTS =================
  getPatients = async (req, res) => {
    const appointments = await Appointment.find({
      doctorId: req.doctor._id,
      status: { $in: ACCESS_STATUSES },
    })
      .populate(APPOINTMENT_POPULATE)
      .sort({ date: -1, startMinutes: -1 }) // newest first

    const today = getTodayIso()
    const rows = new Map()

    for (const appointment of appointments) {
      if (!appointment.patientId) continue // patient account removed

      const data = toAppointmentData(appointment)
      const key = String(appointment.patientId._id)

      if (!rows.has(key)) {
        rows.set(key, { chambers: new Map(), lastVisit: "", nextVisit: "", appointmentsCount: 0 })
      }
      const row = rows.get(key)

      row.appointmentsCount += 1
      if (data.chamber) row.chambers.set(String(data.chamber.id), data.chamber.name)

      // list is newest first -> first completed = last visit
      if (appointment.status === APPOINTMENT_STATUS.COMPLETED && !row.lastVisit) {
        row.lastVisit = appointment.date
      }
      // keeps overwriting -> ends with the nearest upcoming date
      if (appointment.status !== APPOINTMENT_STATUS.COMPLETED && appointment.date >= today) {
        row.nextVisit = appointment.date
      }
    }

    const ids = [...rows.keys()]
    const users = await User.find({ _id: { $in: ids } }).select("name email phone")
    const profiles = await Patient.find({ userId: { $in: ids } }).select("userId age gender bloodGroup")
    const profileByUser = new Map(profiles.map((profile) => [String(profile.userId), profile]))

    const patients = users
      .map((user) => {
        const row = rows.get(String(user._id))
        return {
          ...toProfileData(user, profileByUser.get(String(user._id))),
          chambers: [...row.chambers].map(([id, name]) => ({ id, name })),
          lastVisit: row.lastVisit,
          nextVisit: row.nextVisit,
          appointmentsCount: row.appointmentsCount,
        }
      })
      .sort((a, b) => a.name.localeCompare(b.name))

    return sendSuccess(res, STATUS.OK, "Patients fetched successfully.", { patients })
  }

  // ================= ONE PATIENT (View popup) =================
  getPatient = async (req, res) => {
    const { patientId } = req.params
    if (!mongoose.Types.ObjectId.isValid(patientId)) {
      return sendError(res, STATUS.NOT_FOUND, "Patient not found.")
    }

    // access rule: must have a booking with this doctor
    const appointments = await Appointment.find({
      doctorId: req.doctor._id,
      patientId,
      status: { $in: ACCESS_STATUSES },
    })
      .populate(APPOINTMENT_POPULATE)
      .sort({ date: -1, startMinutes: -1 })

    if (appointments.length === 0) {
      return sendError(res, STATUS.FORBIDDEN, "You can see only patients who booked an appointment with you.")
    }

    const user = await User.findById(patientId).select("name email phone")
    if (!user) {
      return sendError(res, STATUS.NOT_FOUND, "Patient not found.")
    }
    const profile = await Patient.findOne({ userId: patientId })

    // only prescriptions THIS doctor wrote
    const prescriptions = await Prescription.find({ doctorId: req.doctor._id, patientId })
      .populate(PRESCRIPTION_POPULATE)
      .sort({ createdAt: -1 })

    // patient's own uploads, only if they allow it in Settings (default true)
    const shareRecords = !profile || profile.settings?.shareRecordsWithDoctor !== false
    const records = shareRecords ? await MedicalRecord.find({ patientId }).sort({ recordDate: -1 }) : []

    // diagnosis of each visit comes from its prescription
    const diagnosisByAppointment = new Map(
      prescriptions
        .filter((prescription) => prescription.appointmentId)
        .map((prescription) => [String(prescription.appointmentId._id), prescription.diagnosis]),
    )

    const visits = appointments
      .filter((appointment) => appointment.status === APPOINTMENT_STATUS.COMPLETED)
      .map((appointment) => {
        const data = toAppointmentData(appointment)
        return {
          id: data.id,
          date: data.date,
          time: data.time,
          chamberName: data.chamber ? data.chamber.name : "",
          reason: data.reason,
          // CHANGED: no prescription -> use the consultation notes
          diagnosis: diagnosisByAppointment.get(String(appointment._id)) || appointment.consultation?.diagnosis || "",
        }
      })

    const today = getTodayIso()
    const upcomingCount = appointments.filter(
      (appointment) => appointment.status !== APPOINTMENT_STATUS.COMPLETED && appointment.date >= today,
    ).length

    return sendSuccess(res, STATUS.OK, "Patient fetched successfully.", {
      patient: {
        ...toProfileData(user, profile),
        appointmentsCount: appointments.length,
        upcomingCount,
      },
      visits,
      prescriptions: prescriptions.map(toPrescriptionData),
      documents: records.map(toMedicalRecordData),
      shareRecords,
    })
  }
}

module.exports = new DoctorPatientController()