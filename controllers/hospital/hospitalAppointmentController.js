const mongoose = require("mongoose")
const Appointment = require("../../models/appointment/Appointment")
const Chamber = require("../../models/doctor/Chamber")
const HospitalDoctor = require("../../models/hospital/HospitalDoctor")
const { APPROVED_LINK } = require("../../services/hospital/hospitalDoctorService") // CHANGED
const { sendSuccess } = require("../../utils/response.utils.js")
const { STATUS, APPOINTMENT_STATUS, CHAMBER_TYPES } = require("../../utils/constants.utils.js")
const { APPOINTMENT_POPULATE, toAppointmentData } = require("../../services/appointment/appointmentService")

// CHANGED: new file - hospital sees patient bookings of its doctors at its chambers (read-only)
// req.hospital comes from loadHospital
class HospitalAppointmentController {
  // ================= LIST =================
  // ?date=yyyy-mm-dd &doctorId= &status= (all optional)
  getHospitalAppointments = async (req, res) => {
    const { date, doctorId, status } = req.query

    // 1. chambers that point to this hospital
    const chambers = await Chamber.find({ hospitalId: req.hospital._id, chamberType: CHAMBER_TYPES.HOSPITAL }).select("_id")
    const chamberIds = chambers.map((chamber) => chamber._id)

    // 2. doctors this hospital added (a removed doctor drops out)
    // CHANGED: only admin-approved doctors
    const links = await HospitalDoctor.find({ hospitalId: req.hospital._id, ...APPROVED_LINK }).select("doctorId")
    const doctorIds = links.map((link) => link.doctorId)

    // new hospital -> nothing to show
    if (chamberIds.length === 0 || doctorIds.length === 0) {
      return sendSuccess(res, STATUS.OK, "Appointments fetched successfully.", { appointments: [] })
    }

    // 3. bookings at those chambers by those doctors (unpaid holds hidden, same as doctor side)
    const filter = {
      chamberId: { $in: chamberIds },
      doctorId: { $in: doctorIds },
      status: { $ne: APPOINTMENT_STATUS.PENDING_PAYMENT },
    }

    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) filter.date = date

    // only a doctor of this hospital can be picked
    if (doctorId && mongoose.Types.ObjectId.isValid(doctorId)) {
      const isMyDoctor = doctorIds.some((id) => id.toString() === doctorId)
      if (isMyDoctor) filter.doctorId = doctorId
    }

    if (Object.values(APPOINTMENT_STATUS).includes(status) && status !== APPOINTMENT_STATUS.PENDING_PAYMENT) {
      filter.status = status
    }

    const appointments = await Appointment.find(filter)
      .populate(APPOINTMENT_POPULATE)
      .sort({ date: 1, startMinutes: 1 })

    return sendSuccess(res, STATUS.OK, "Appointments fetched successfully.", {
      appointments: appointments.map(toAppointmentData),
    })
  }
}

module.exports = new HospitalAppointmentController()
