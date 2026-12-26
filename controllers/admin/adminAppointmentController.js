// CHANGED: new file. Admin "Appointments" page (view only), same style as userManagementController
const mongoose = require("mongoose")
const Appointment = require("../../models/appointment/Appointment")
const Chamber = require("../../models/doctor/Chamber")
const Doctor = require("../../models/doctor/Doctor")
const User = require("../../models/user/User")
const { sendSuccess } = require("../../utils/response.utils.js")
const { STATUS, APPOINTMENT_STATUS, CHAMBER_TYPES } = require("../../utils/constants.utils.js")
const { APPOINTMENT_POPULATE, toAppointmentData } = require("../../services/appointment/appointmentService")

const isId = (value) => value && mongoose.Types.ObjectId.isValid(value)

class AdminAppointmentController {
  // ================= APPOINTMENTS: LIST (filters + pagination) =================
  // ?page=1&limit=5&search=rahul&doctorId=&hospitalId=&status=pending
  getAppointments = async (req, res) => {
    const page = Math.max(Number(req.query.page) || 1, 1)
    const limit = Math.min(Math.max(Number(req.query.limit) || 5, 1), 50)
    const { search, doctorId, hospitalId, status } = req.query

    // unpaid holds are not real bookings yet (same as doctor / hospital side)
    const baseFilter = { status: { $ne: APPOINTMENT_STATUS.PENDING_PAYMENT } }
    const filter = { ...baseFilter }

    if (isId(doctorId)) filter.doctorId = doctorId

    if (Object.values(APPOINTMENT_STATUS).includes(status) && status !== APPOINTMENT_STATUS.PENDING_PAYMENT) {
      filter.status = status
    }

    // hospital -> its chambers -> bookings at those chambers
    if (isId(hospitalId)) {
      const chambers = await Chamber.find({ hospitalId, chamberType: CHAMBER_TYPES.HOSPITAL }).select("_id")
      filter.chamberId = { $in: chambers.map((chamber) => chamber._id) }
    }

    // patient name contains the text, OR the full appointment ID
    if (search && search.trim()) {
      const text = search.trim()
      const patients = await User.find({ name: { $regex: text, $options: "i" } }).select("_id")
      const searchList = [{ patientId: { $in: patients.map((patient) => patient._id) } }]
      if (isId(text)) searchList.push({ _id: text })
      filter.$or = searchList
    }

    const totalItems = await Appointment.countDocuments(filter)
    const appointments = await Appointment.find(filter)
      .populate(APPOINTMENT_POPULATE)
      .sort({ date: -1, startMinutes: -1 }) // latest first
      .skip((page - 1) * limit)
      .limit(limit)

    // summary cards count ALL appointments (not only the filtered page)
    const countOf = (value) => Appointment.countDocuments({ status: value })
    const stats = {
      pending: await countOf(APPOINTMENT_STATUS.PENDING),
      confirmed: await countOf(APPOINTMENT_STATUS.CONFIRMED),
      completed: await countOf(APPOINTMENT_STATUS.COMPLETED),
      cancelled: await countOf(APPOINTMENT_STATUS.CANCELLED),
      "no-show": await countOf(APPOINTMENT_STATUS.NO_SHOW), // CHANGED
    }

    // dropdowns: only doctors / hospitals that have bookings
    const doctorIds = await Appointment.distinct("doctorId", baseFilter)
    const doctors = await Doctor.find({ _id: { $in: doctorIds } }).select("userId").populate("userId", "name")
    const doctorOptions = doctors.map((doctor) => ({
      value: doctor._id.toString(),
      label: doctor.userId ? doctor.userId.name : "Doctor removed",
    }))

    const chamberIds = await Appointment.distinct("chamberId", baseFilter)
    const hospitalChambers = await Chamber.find({
      _id: { $in: chamberIds },
      chamberType: CHAMBER_TYPES.HOSPITAL,
    }).populate("hospitalId", "hospitalName")

    const hospitalOptions = []
    hospitalChambers.forEach((chamber) => {
      const hospital = chamber.hospitalId
      if (!hospital) return
      const already = hospitalOptions.some((option) => option.value === hospital._id.toString())
      if (!already) hospitalOptions.push({ value: hospital._id.toString(), label: hospital.hospitalName })
    })

    // same fields as the frontend AdminAppointment type
    const data = appointments.map(toAppointmentData).map((item) => ({
      id: item.id,
      patient: item.patient ? item.patient.name : "Patient removed",
      doctor: item.doctor ? item.doctor.name : "Doctor removed",
      hospital: item.chamber ? item.chamber.name : "", // clinic name for a clinic chamber
      date: item.date,
      time: item.time,
      status: item.status,
      cancelledBy: item.cancelledBy,
    }))

    return sendSuccess(res, STATUS.OK, "Appointments fetched successfully.", {
      appointments: data,
      stats,
      doctorOptions,
      hospitalOptions,
      pagination: {
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
        page,
        limit,
      },
    })
  }
}

module.exports = new AdminAppointmentController()
