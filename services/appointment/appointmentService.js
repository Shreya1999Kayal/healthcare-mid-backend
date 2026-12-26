const Appointment = require("../../models/appointment/Appointment")
const {
  CHAMBER_TYPES,
  STATUS,
  APPOINTMENT_STATUS, // CHANGED: count upcoming bookings
  QUEUE_STATUS, // CHANGED: leave skips the patient already inside
  ROLES, // CHANGED: for VISIBLE_DOCTOR_USER
  APPROVAL_STATUS, // CHANGED: for VISIBLE_DOCTOR_USER
} = require("../../utils/constants.utils.js")
const Chamber = require("../../models/doctor/Chamber") // CHANGED: slot check needs chamber
const Schedule = require("../../models/doctor/Schedule") // CHANGED: slot check needs schedule
const Leave = require("../../models/doctor/Leave") // CHANGED: slot check needs leave
const SpecialSchedule = require("../../models/doctor/SpecialSchedule") // CHANGED: slot check needs special day
const { getTodayIso, getSlotPreview } = require("../doctor/slotService") // CHANGED: same preview as booking
const { getHospitalBookingProblem } = require("../hospital/hospitalBookingService") // CHANGED: hospital settings
const { releaseExpiredHolds } = require("../payment/paymentService") // CHANGED: free old unpaid holds

// CHANGED: moved here from patient appointmentController, so appointment + payment controllers share one rule
// Same rule as Find Doctors: approved + active doctor only
const VISIBLE_DOCTOR_USER = {
  role: ROLES.DOCTOR,
  approvalStatus: APPROVAL_STATUS.APPROVED,
  isActive: true,
  isBlocked: false,
  isDeleted: false,
}

// CHANGED: shared helpers for patient + doctor appointment controllers and both getSlots

// "9:30 AM" -> 570
const slotToMinutes = (label) => {
  const [clock, period] = label.split(" ")
  const [hours, minutes] = clock.split(":").map(Number)
  return ((hours % 12) + (period === "PM" ? 12 : 0)) * 60 + minutes
}

// Minutes passed today in India time (same idea as getTodayIso)
const getNowMinutes = () => {
  const india = new Date(Date.now() + 330 * 60 * 1000)
  return india.getUTCHours() * 60 + india.getUTCMinutes()
}

// Taken times at one chamber on one date -> ["9:30 AM", ...]
// CHANGED: skipId -> reschedule should not count the patient's own old slot as "booked"
const getBookedTimes = async (chamberId, date, skipId) => {
  await releaseExpiredHolds() // CHANGED: expired unpaid holds must not show as booked (no cron needed on Render)

  const filter = { chamberId, date, isActive: true }
  if (skipId) filter._id = { $ne: skipId }

  const booked = await Appointment.find(filter).select("time")
  return booked.map((item) => item.time)
}

// CHANGED: one place for slot rules, used by book + reschedule
// returns { error: { code, message } } OR { chamber }
const checkSlotBookable = async ({ doctor, chamberId, date, time, skipId }) => {
  // 1. chamber belongs to this doctor
  const chamber = await Chamber.findOne({ _id: chamberId, doctorId: doctor._id })
  if (!chamber) {
    return { error: { code: STATUS.NOT_FOUND, message: "Chamber not found." } }
  }

  // 2. date not in the past
  const today = getTodayIso()
  if (date < today) {
    return { error: { code: STATUS.BAD_REQUEST, message: "Date can't be in the past." } }
  }

  // 3. today: slot time not passed
  if (date === today && slotToMinutes(time) <= getNowMinutes()) {
    return { error: { code: STATUS.BAD_REQUEST, message: "This slot time has already passed." } }
  }

  // 4. day must be open (paused -> leave -> special -> weekly)
  const schedule = await Schedule.findOne({ chamberId: chamber._id })
  const leave = await Leave.findOne({
    doctorId: doctor._id,
    chamberId: { $in: [chamber._id, null] },
    from: { $lte: date },
    to: { $gte: date },
  })
  const special = await SpecialSchedule.findOne({ chamberId: chamber._id, date })
  const bookedTimes = await getBookedTimes(chamber._id, date, skipId)

  const preview = getSlotPreview({ chamber, schedule, leave, special, date, bookedTimes })
  if (preview.status !== "open") {
    return { error: { code: STATUS.BAD_REQUEST, message: preview.label } }
  }

  // 5. slot exists that day
  const slot = preview.slots.find((item) => item.time === time)
  if (!slot) {
    return { error: { code: STATUS.BAD_REQUEST, message: "This slot is not available." } }
  }

  // 6. slot not booked
  if (slot.booked) {
    return { error: { code: STATUS.CONFLICT, message: "Slot already booked. Please pick another." } }
  }

  // CHANGED: 7. online booking off / hospital full (booking + reschedule both use this function)
  const problem = await getHospitalBookingProblem(chamber, date, skipId)
  if (problem) {
    return { error: { code: STATUS.BAD_REQUEST, message: problem } }
  }

  return { chamber }
}

// CHANGED: new - bookings that still need these chambers (today or later, not cancelled / completed)
const countUpcomingBookings = async (chamberIds) => {
  await releaseExpiredHolds() // old unpaid holds must not block the removal

  return Appointment.countDocuments({
    chamberId: { $in: chamberIds },
    date: { $gte: getTodayIso() },
    isActive: true,
    status: {
      $in: [APPOINTMENT_STATUS.PENDING_PAYMENT, APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.CONFIRMED],
    },
  })
}

// CHANGED: new - booked patients inside the leave dates (chamberId null = all chambers)
const findLeaveBookings = ({ doctorId, chamberId, from, to }) => {
  const filter = {
    doctorId,
    date: { $gte: from, $lte: to },
    isActive: true,
    status: { $in: [APPOINTMENT_STATUS.PENDING, APPOINTMENT_STATUS.CONFIRMED] },
    queueStatus: { $ne: QUEUE_STATUS.IN_CONSULTATION }, // patient already with the doctor stays
  }
  if (chamberId) filter.chamberId = chamberId

  return Appointment.find(filter)
}

// Same populate for every list
const APPOINTMENT_POPULATE = [
  {
    path: "chamberId",
    select: "chamberType clinicName address city room hospitalId",
    populate: { path: "hospitalId", select: "hospitalName address city" },
  },
  {
    path: "doctorId",
    select: "userId specialisation profilePhoto",
    populate: { path: "userId", select: "name" },
  },
  { path: "patientId", select: "name email" },
]

// What React gets
const toAppointmentData = (appointment) => {
  const chamber = appointment.chamberId
  const isHospital = chamber && chamber.chamberType === CHAMBER_TYPES.HOSPITAL
  const hospital = chamber ? chamber.hospitalId : null
  const doctor = appointment.doctorId
  const patient = appointment.patientId

  return {
    id: appointment._id,
    date: appointment.date,
    time: appointment.time,
    reason: appointment.reason,
    fee: appointment.fee,
    paymentStatus: appointment.paymentStatus, // CHANGED: React shows Paid / Refunded badge
    status: appointment.status,
    cancelReason: appointment.cancelReason,
    cancelledBy: appointment.cancelledBy,
    chamber: chamber
      ? {
          id: chamber._id,
          name: isHospital ? (hospital ? hospital.hospitalName : "Hospital removed") : chamber.clinicName,
          address: isHospital ? (hospital ? hospital.address : "") : chamber.address,
          room: chamber.room,
        }
      : null,
    doctor: doctor
      ? {
          id: doctor._id,
          name: doctor.userId ? doctor.userId.name : "",
          specialisation: doctor.specialisation,
          photo: doctor.profilePhoto?.url || "",
        }
      : null,
    patient: patient ? { id: patient._id, name: patient.name, email: patient.email } : null,
    createdAt: appointment.createdAt,
  }
}

module.exports = {
  VISIBLE_DOCTOR_USER, // CHANGED
  slotToMinutes,
  getNowMinutes,
  getBookedTimes,
  countUpcomingBookings, // CHANGED
  findLeaveBookings, // CHANGED
  checkSlotBookable, // CHANGED
  APPOINTMENT_POPULATE,
  toAppointmentData,
}
