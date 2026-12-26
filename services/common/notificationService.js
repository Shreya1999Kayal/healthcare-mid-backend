const Notification = require("../../models/notification/Notification")
const Chamber = require("../../models/doctor/Chamber") //  find the hospital of a booking
const Hospital = require("../../models/hospital/Hospital") 
const HospitalDoctor = require("../../models/hospital/HospitalDoctor") 
const { APPROVED_LINK } = require("../hospital/hospitalDoctorService") // CHANGED
const { ROLES, NOTIFICATION_TYPES, CHAMBER_TYPES } = require("../../utils/constants.utils.js") 
const Doctor = require("../../models/doctor/Doctor") 
const { getIO } = require("../../config/socket") // CHANGED: send notifications live through Socket.IO



// If saving fails we only log it, the booking / payment must not fail because of a notification
const createNotification = async ({ userId, role, type, message, link }) => {
  try {
    const notification = await Notification.create({ userId, role, type, message, link }) // CHANGED: keep the saved doc

    // CHANGED: send it live to that user's room (every notification type in Seva goes through here)
    const io = getIO()
    if (io) {
      io.to(userId.toString()).emit("notification", toNotificationData(notification))
    }
  } catch (error) {
    console.log("Error in createNotification - ", error.message)
  }
}

// CHANGED: new - booking at a hospital chamber by a doctor of that hospital -> notify the hospital
// Same rule as hospitalAppointmentController (hospital chamber + HospitalDoctor link)
const notifyHospitalOfAppointment = async (appointment, message) => {
  try {
    const chamber = await Chamber.findById(appointment.chamberId)
    if (!chamber || chamber.chamberType !== CHAMBER_TYPES.HOSPITAL || !chamber.hospitalId) return // private clinic -> no hospital

    // CHANGED: only an approved doctor's bookings notify the hospital
    const link = await HospitalDoctor.findOne({ hospitalId: chamber.hospitalId, doctorId: appointment.doctorId, ...APPROVED_LINK })
    if (!link) return // doctor not added by this hospital

    const hospital = await Hospital.findById(chamber.hospitalId)
    if (!hospital) return

    await createNotification({
      userId: hospital.userId,
      role: ROLES.HOSPITAL,
      type: NOTIFICATION_TYPES.APPOINTMENT,
      message,
      link: "appointments",
    })
  } catch (error) {
    console.log("Error in notifyHospitalOfAppointment - ", error.message)
  }
}

const notifyDoctorOfAppointment = async (appointment, type, message) => {
  try {
    const doctor = await Doctor.findById(appointment.doctorId._id).select("userId")
    if (!doctor) return

    await createNotification({
      userId: doctor.userId,
      role: ROLES.DOCTOR,
      type,
      message,
      link: "appointments",
    })
  } catch (error) {
    console.log("Error in notifyDoctorOfAppointment - ", error.message)
  }
}

// populated appointment / prescription -> doctor name
const getDoctorName = (item) => {
  if (item && item.doctorId && item.doctorId.userId) return item.doctorId.userId.name
  return "your doctor"
}

// What React gets
const toNotificationData = (notification) => ({
  id: notification._id,
  type: notification.type,
  message: notification.message,
  link: notification.link,
  isRead: notification.isRead,
  createdAt: notification.createdAt,
})

module.exports = {
  createNotification,
  notifyHospitalOfAppointment,
  getDoctorName,
  toNotificationData,
  notifyDoctorOfAppointment, 
}
