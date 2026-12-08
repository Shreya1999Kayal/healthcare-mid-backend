const express = require("express")
const router = express.Router()

const authRoutes = require("./user/authRoutes")
const userRoutes = require("./user/userRoutes")
const adminAuthRoutes = require("./admin/adminAuthRoutes")
const verificationRoutes = require("./admin/verificationRoutes") // CHANGED
const adminRoutes = require("./admin/adminRoutes") // CHANGED
const adminHospitalRoutes = require("./admin/adminHospitalRoutes") // CHANGED: admin works on one hospital's branches / departments / beds
const adminDoctorRoutes = require("./admin/adminDoctorRoutes") // CHANGED: admin views one doctor's details / chambers / schedule
const hospitalRoutes = require("./hospital/hospitalRoutes")
const branchRoutes = require("./hospital/branchRoutes") // CHANGED
const departmentRoutes = require("./hospital/departmentRoutes") // CHANGED: new department routes
const hospitalBedRoutes = require("./hospital/hospitalBedRoutes") // CHANGED: new beds and ICU routes
const ambulanceRoutes = require("./hospital/ambulanceRoutes") // CHANGED: new ambulance routes
const hospitalBloodStockRoutes = require("./hospital/hospitalBloodStockRoutes") // CHANGED: hospital's own blood stock
const emergencyRoutes = require("./hospital/emergencyRoutes") // CHANGED: new emergency routes
const staffRoutes = require("./hospital/staffRoutes") // CHANGED: new staff routes
const hospitalDoctorRoutes = require("./hospital/hospitalDoctorRoutes") // CHANGED: hospital adds / removes verified doctors
const hospitalAppointmentRoutes = require("./hospital/hospitalAppointmentRoutes") // CHANGED: hospital Appointments (read-only)
const hospitalReviewRoutes = require("./hospital/hospitalReviewRoutes") // CHANGED: hospital Reviews (read-only)
const doctorRoutes = require("./doctor/doctorRoutes") // CHANGED: doctor application routes
const doctorChamberRoutes = require("./doctor/chamberRoutes") // CHANGED: doctor chambers
const doctorScheduleRoutes = require("./doctor/scheduleRoutes") // CHANGED: doctor schedule and slots
const patientRoutes = require("./patient/patientRoutes") // CHANGED: patient profile routes
const patientDoctorRoutes = require("./patient/patientDoctorRoutes") // CHANGED: patient Find Doctors
const doctorAppointmentRoutes = require("./doctor/appointmentRoutes") // CHANGED: doctor appointments
const patientAppointmentRoutes = require("./patient/appointmentRoutes") // CHANGED: patient appointments
const patientPaymentRoutes = require("./patient/paymentRoutes") // CHANGED: Razorpay booking payment
const patientDashboardRoutes = require("./patient/patientDashboardRoutes") // CHANGED: patient dashboard counts
const doctorPrescriptionRoutes = require("./doctor/prescriptionRoutes") // CHANGED: doctor writes prescriptions
const patientPrescriptionRoutes = require("./patient/prescriptionRoutes") // CHANGED: patient reads prescriptions
const patientEmergencyRoutes = require("./patient/patientEmergencyRoutes") // CHANGED: patient Emergency (read-only)
const patientHospitalRoutes = require("./patient/patientHospitalRoutes") // CHANGED: patient Find Hospitals
const patientMedicalRecordRoutes = require("./patient/medicalRecordRoutes") // CHANGED: patient Medical Records
const patientFeedbackRoutes = require("./patient/feedbackRoutes") // CHANGED: patient Reviews
const adminFeedbackRoutes = require("./admin/adminFeedbackRoutes") // CHANGED: admin moderates reviews
const patientNotificationRoutes = require("./patient/notificationRoutes") // CHANGED: patient Notifications
const hospitalNotificationRoutes = require("./hospital/hospitalNotificationRoutes") // CHANGED: hospital Notifications
const patientFavoriteRoutes = require("./patient/favoriteRoutes") // CHANGED: patient Saved
const doctorQueueRoutes = require("./doctor/queueRoutes") // doctor Queue
const doctorPatientRoutes = require("./doctor/patientRoutes") // CHANGED: doctor Patients
const doctorConsultationRoutes = require("./doctor/consultationRoutes") // CHANGED: doctor Consultations
const doctorNotificationRoutes = require("./doctor/doctorNotificationRoutes") // doctor Notifications
const doctorFollowUpRoutes = require("./doctor/followUpRoutes") // CHANGED: doctor Follow-ups
const hospitalEmergencyRequestRoutes = require("./hospital/emergencyRequestRoutes") // CHANGED: patient requests to the ER
const patientEmergencyRequestRoutes = require("./patient/patientEmergencyRequestRoutes") // CHANGED: patient sends ER requests
const trackRoutes = require("./track/trackRoutes") // CHANGED: public ambulance tracking link




// app.js adds "/api" in front of all of these
router.use("/auth", authRoutes) // /api/auth/...
router.use("/user", userRoutes) // /api/user/...
router.use("/admin/auth", adminAuthRoutes) // /api/admin/auth/...
router.use("/admin/verifications", verificationRoutes) // CHANGED: /api/admin/verifications/...
router.use("/admin/hospitals/:userId", adminHospitalRoutes) // CHANGED: /api/admin/hospitals/:userId/... (keep above "/admin")
router.use("/admin/doctors/:userId", adminDoctorRoutes) // CHANGED: /api/admin/doctors/:userId/... (keep above "/admin")
router.use("/admin/reviews", adminFeedbackRoutes) // CHANGED: /api/admin/reviews/... (keep above "/admin")
router.use("/admin", adminRoutes) // CHANGED: /api/admin/hospitals/... (keep after the two above)
router.use("/hospital/branches", branchRoutes) // CHANGED: /api/hospital/branches/... (put above "/hospital")
router.use("/hospital/departments", departmentRoutes) // CHANGED: /api/hospital/departments/... (keep above "/hospital")
router.use("/hospital/beds", hospitalBedRoutes) // CHANGED: /api/hospital/beds/... (keep above "/hospital")
router.use("/hospital/ambulances", ambulanceRoutes) // CHANGED: /api/hospital/ambulances/... (keep above "/hospital")
router.use("/hospital/blood-stock", hospitalBloodStockRoutes) // CHANGED: /api/hospital/blood-stock (keep above "/hospital")
router.use("/hospital/emergency", emergencyRoutes) // CHANGED: /api/hospital/emergency/... (keep above "/hospital")
router.use("/hospital/staff", staffRoutes) // CHANGED: /api/hospital/staff/... (keep above "/hospital")
router.use("/hospital/doctors", hospitalDoctorRoutes) // CHANGED: /api/hospital/doctors/... (keep above "/hospital")
router.use("/hospital/reviews", hospitalReviewRoutes) // CHANGED: /api/hospital/reviews (keep above "/hospital")
router.use("/hospital/appointments", hospitalAppointmentRoutes) // CHANGED: /api/hospital/appointments (keep above "/hospital")
router.use("/hospital/notifications", hospitalNotificationRoutes) // CHANGED: /api/hospital/notifications (keep above "/hospital")
router.use("/hospital/emergency-requests", hospitalEmergencyRequestRoutes) // CHANGED: /api/hospital/emergency-requests (keep above "/hospital")
router.use("/hospital", hospitalRoutes)
router.use("/doctor/chambers", doctorChamberRoutes) // CHANGED: /api/doctor/chambers/... (keep above "/doctor")
router.use("/doctor/appointments", doctorAppointmentRoutes) // CHANGED: /api/doctor/appointments/... (keep above "/doctor")
router.use("/doctor/queue", doctorQueueRoutes) // CHANGED: /api/doctor/queue (keep above "/doctor")
router.use("/doctor/patients", doctorPatientRoutes) // CHANGED: /api/doctor/patients (keep above "/doctor")
router.use("/doctor/consultations", doctorConsultationRoutes) // CHANGED: /api/doctor/consultations (keep above "/doctor")
router.use("/doctor/schedule", doctorScheduleRoutes) // CHANGED: /api/doctor/schedule/... (keep above "/doctor")
router.use("/doctor/prescriptions", doctorPrescriptionRoutes) // CHANGED: /api/doctor/prescriptions/... (keep above "/doctor")
router.use("/doctor/follow-ups", doctorFollowUpRoutes) // CHANGED: /api/doctor/follow-ups (keep above "/doctor")
router.use("/doctor/notifications", doctorNotificationRoutes) // CHANGED: moved up - must be above "/doctor"
router.use("/doctor", doctorRoutes) // CHANGED: /api/doctor/verification (later doctor sub-routes go above this line)
router.use("/patient/appointments", patientAppointmentRoutes) // CHANGED: /api/patient/appointments/... (keep above "/patient")
router.use("/patient/dashboard", patientDashboardRoutes) // CHANGED: /api/patient/dashboard (keep above "/patient")
router.use("/patient/doctors", patientDoctorRoutes) // CHANGED: /api/patient/doctors/... (keep above "/patient")
router.use("/patient/payments", patientPaymentRoutes) // CHANGED: /api/patient/payments/... (keep above "/patient")
router.use("/patient/prescriptions", patientPrescriptionRoutes) // CHANGED: /api/patient/prescriptions/... (keep above "/patient")
router.use("/patient/emergency", patientEmergencyRoutes) // CHANGED: /api/patient/emergency/... (keep above "/patient")
router.use("/patient/hospitals", patientHospitalRoutes) // CHANGED: /api/patient/hospitals/... (keep above "/patient")
router.use("/patient/medical-records", patientMedicalRecordRoutes) // CHANGED: /api/patient/medical-records/... (keep above "/patient")
router.use("/patient/reviews", patientFeedbackRoutes) // CHANGED: /api/patient/reviews/... (keep above "/patient")
router.use("/patient/notifications", patientNotificationRoutes) // CHANGED: /api/patient/notifications/... (keep above "/patient")
router.use("/patient/favorites", patientFavoriteRoutes) // CHANGED: /api/patient/favorites/... (keep above "/patient")
router.use("/patient/emergency-requests", patientEmergencyRequestRoutes) // CHANGED: /api/patient/emergency-requests (keep above "/patient")
router.use("/patient", patientRoutes) // CHANGED: /api/patient/profile (later patient sub-routes go above this line)





router.use("/track", trackRoutes) // CHANGED: /api/track/:token (public, no login)

module.exports = router
