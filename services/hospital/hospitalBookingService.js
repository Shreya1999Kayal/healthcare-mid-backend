const Appointment = require("../../models/appointment/Appointment")
const Chamber = require("../../models/doctor/Chamber")
const Hospital = require("../../models/hospital/Hospital")
const { APPOINTMENT_STATUS, CHAMBER_TYPES } = require("../../utils/constants.utils.js")

// CHANGED: new file - makes the hospital Settings work for bookings

// Private clinic -> null (hospital settings don't apply there)
const getChamberHospital = async (chamber) => {
  if (!chamber || chamber.chamberType !== CHAMBER_TYPES.HOSPITAL || !chamber.hospitalId) return null
  return Hospital.findById(chamber.hospitalId)
}

// "" = patient can book, otherwise the message to show
// skipId -> reschedule doesn't count its own booking
const getHospitalBookingProblem = async (chamber, date, skipId) => {
  const hospital = await getChamberHospital(chamber)
  if (!hospital) return ""

  // 1. Online booking switch
  if (!hospital.settings.onlineBooking) {
    return `${hospital.hospitalName} is not taking online bookings.`
  }

  // 2. Max appointments per day, all doctors of this hospital together
  const chambers = await Chamber.find({ hospitalId: hospital._id, chamberType: CHAMBER_TYPES.HOSPITAL }).select("_id")
  const chamberIds = chambers.map((item) => item._id)

  const filter = { chamberId: { $in: chamberIds }, date, isActive: true }
  if (skipId) filter._id = { $ne: skipId }

  const count = await Appointment.countDocuments(filter)
  if (count >= hospital.settings.maxAppointmentsPerDay) {
    return `${hospital.hospitalName} is fully booked on this date. Please pick another date.`
  }

  return ""
}

// Auto-confirm on -> "confirmed", off or private clinic -> "pending" (doctor confirms)
const getNewBookingStatus = async (chamberId) => {
  const chamber = await Chamber.findById(chamberId)
  const hospital = await getChamberHospital(chamber)
  return hospital && hospital.settings.autoConfirm ? APPOINTMENT_STATUS.CONFIRMED : APPOINTMENT_STATUS.PENDING
}

// End of the patient messages
const getBookingStatusText = (status) =>
  status === APPOINTMENT_STATUS.CONFIRMED ? "It is confirmed." : "Waiting for doctor to confirm."

module.exports = { getHospitalBookingProblem, getNewBookingStatus, getBookingStatusText }
