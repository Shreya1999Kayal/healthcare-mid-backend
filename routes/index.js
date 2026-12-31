const express = require("express")
const router = express.Router()

const authRoutes = require("./user/authRoutes")
const userRoutes = require("./user/userRoutes")
// CHANGED: removed -> const adminAuthRoutes = require("./admin/adminAuthRoutes") (admin uses the common login)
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
const hospitalReportRoutes = require("./hospital/hospitalReportRoutes") // CHANGED: hospital Reports (read-only)
const hospitalPatientRecordRoutes = require("./hospital/hospitalPatientRecordRoutes") // CHANGED: hospital Patient records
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
const userManagementRoutes = require("./admin/userManagementRoutes") // CHANGED: admin Users page
const adminAppointmentRoutes = require("./admin/adminAppointmentRoutes") // CHANGED: admin Appointments page
const adminEmergencyRoutes = require("./admin/adminEmergencyRoutes") // CHANGED: admin Emergency page
const adminBedAmbulanceRoutes = require("./admin/adminBedAmbulanceRoutes") // CHANGED: admin Beds and ambulances page
const adminBloodBankRoutes = require("./admin/adminBloodBankRoutes") // CHANGED: admin Blood banks page
const adminBloodRequestRoutes = require("./admin/adminBloodRequestRoutes") // CHANGED: admin Blood requests page
const adminDonorRoutes = require("./admin/adminDonorRoutes") // CHANGED: admin Donors page
const adminProfileRoutes = require("./admin/adminProfileRoutes") // CHANGED: admin Profile page
const analyticsRoutes = require("./admin/analyticsRoutes") // CHANGED: admin Dashboard
const patientNotificationRoutes = require("./patient/notificationRoutes") // CHANGED: patient Notifications
const hospitalNotificationRoutes = require("./hospital/hospitalNotificationRoutes") // CHANGED: hospital Notifications
const patientFavoriteRoutes = require("./patient/favoriteRoutes") // CHANGED: patient Saved
const doctorQueueRoutes = require("./doctor/queueRoutes") // doctor Queue
const doctorPatientRoutes = require("./doctor/patientRoutes") // CHANGED: doctor Patients
const doctorConsultationRoutes = require("./doctor/consultationRoutes") // CHANGED: doctor Consultations
const doctorNotificationRoutes = require("./doctor/doctorNotificationRoutes") // doctor Notifications
const doctorFollowUpRoutes = require("./doctor/followUpRoutes") // CHANGED: doctor Follow-ups
const doctorReviewRoutes = require("./doctor/doctorReviewRoutes") // CHANGED: doctor Reviews (read-only)
const doctorDashboardRoutes = require("./doctor/doctorDashboardRoutes") // CHANGED: doctor Dashboard
const hospitalEmergencyRequestRoutes = require("./hospital/emergencyRequestRoutes") // CHANGED: patient requests to the ER
const patientEmergencyRequestRoutes = require("./patient/patientEmergencyRequestRoutes") // CHANGED: patient sends ER requests
const patientBloodRequestRoutes = require("./patient/bloodRequestRoutes") // CHANGED: patient sends blood requests
const bloodBankPatientRequestRoutes = require("./bloodBank/patientBloodRequestRoutes") // CHANGED: patient -> blood bank
const hospitalPatientBloodRequestRoutes = require("./hospital/hospitalPatientBloodRequestRoutes") // CHANGED: patient -> hospital
const donorBloodRequestRoutes = require("./donor/bloodRequestRoutes") // CHANGED: patient -> donor
const donorRoutes = require("./donor/donorRoutes") // donor verification
const donorDashboardRoutes = require("./donor/donorDashboardRoutes")
const donorNotificationRoutes = require("./donor/donorNotificationRoutes")
const cronRoutes = require("./cron/cronRoutes") // CHANGED: daily expiry
const trackRoutes = require("./track/trackRoutes") // CHANGED: public ambulance tracking link
const bloodBankRoutes = require("./bloodBank/bloodBankRoutes") // CHANGED: blood bank / camp verification
const bloodInventoryRoutes = require("./bloodBank/bloodInventoryRoutes") // CHANGED: blood bank / camp inventory
const bloodRequestRoutes = require("./bloodBank/bloodRequestRoutes") // CHANGED: blood bank / camp requests
const bloodReportRoutes = require("./bloodBank/bloodReportRoutes") // CHANGED: blood bank / camp reports
const bloodNotificationRoutes = require("./bloodBank/bloodNotificationRoutes") // CHANGED: blood bank / camp Notifications
const bloodReviewRoutes = require("./bloodBank/bloodReviewRoutes") // CHANGED: blood bank / camp Reviews (read-only)
const campProfileRoutes = require("./bloodBank/campProfileRoutes") // CHANGED: camp Profile
const bloodCampRoutes = require("./bloodBank/bloodCampRoutes") // CHANGED: camp Donation camps
const campRegistrationRoutes = require("./bloodBank/campRegistrationRoutes") // CHANGED: camp Donors
const campCollectionRoutes = require("./bloodBank/campCollectionRoutes") // CHANGED: camp Collections + bank camp handovers
const campReportRoutes = require("./bloodBank/campReportRoutes") // CHANGED: camp Reports
const campDashboardRoutes = require("./bloodBank/campDashboardRoutes") // CHANGED: camp Dashboard (stats + charts)
const donorBloodCampRoutes = require("./donor/bloodCampRoutes") // CHANGED: donor camps + invites
const publicCampRoutes = require("./public/publicCampRoutes") // CHANGED: public Blood page camps
const publicBloodRoutes = require("./public/publicBloodRoutes") // CHANGED: public blood banks, donors, Home counts
const donorCampReviewRoutes = require("./donor/campReviewRoutes") // CHANGED: donor reviews camps
const bankCampReviewRoutes = require("./bloodBank/campReviewRoutes") // CHANGED: blood bank reviews camps
const hospitalBloodRequestRoutes = require("./hospital/hospitalBloodRequestRoutes") // CHANGED: hospital sends blood requests




// app.js adds "/api" in front of all of these
router.use("/auth", authRoutes) // /api/auth/...
router.use("/user", userRoutes) // /api/user/...
// CHANGED: removed -> router.use("/admin/auth", adminAuthRoutes) (admin uses /api/auth/login)
router.use("/admin/verifications", verificationRoutes) // CHANGED: /api/admin/verifications/...
router.use("/admin/hospitals/:userId", adminHospitalRoutes) // CHANGED: /api/admin/hospitals/:userId/... (keep above "/admin")
router.use("/admin/doctors/:userId", adminDoctorRoutes) // CHANGED: /api/admin/doctors/:userId/... (keep above "/admin")
router.use("/admin/reviews", adminFeedbackRoutes) // CHANGED: /api/admin/reviews/... (keep above "/admin")
router.use("/admin/users", userManagementRoutes) // CHANGED: /api/admin/users/... (keep above "/admin")
router.use("/admin/appointments", adminAppointmentRoutes) // CHANGED: /api/admin/appointments (keep above "/admin")
router.use("/admin/emergency-cases", adminEmergencyRoutes) // CHANGED: /api/admin/emergency-cases (keep above "/admin")
router.use("/admin/beds-ambulances", adminBedAmbulanceRoutes) // CHANGED: /api/admin/beds-ambulances (keep above "/admin")
router.use("/admin/blood-banks", adminBloodBankRoutes) // CHANGED: /api/admin/blood-banks (keep above "/admin")
router.use("/admin/blood-requests", adminBloodRequestRoutes) // CHANGED: /api/admin/blood-requests (keep above "/admin")
router.use("/admin/donors", adminDonorRoutes) // CHANGED: /api/admin/donors (keep above "/admin")
router.use("/admin/profile", adminProfileRoutes) // CHANGED: /api/admin/profile/... (keep above "/admin")
router.use("/admin/dashboard", analyticsRoutes) // CHANGED: /api/admin/dashboard (keep above "/admin")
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
router.use("/hospital/patient-blood-requests", hospitalPatientBloodRequestRoutes) // CHANGED: keep above "/hospital"
router.use("/hospital/blood-requests", hospitalBloodRequestRoutes) // CHANGED: /api/hospital/blood-requests (keep above "/hospital")
router.use("/hospital/reports", hospitalReportRoutes) // CHANGED: /api/hospital/reports (keep above "/hospital")
router.use("/hospital/patient-records", hospitalPatientRecordRoutes) // CHANGED: /api/hospital/patient-records (keep above "/hospital")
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
router.use("/doctor/reviews", doctorReviewRoutes) // CHANGED: /api/doctor/reviews (keep above "/doctor")
router.use("/doctor/dashboard", doctorDashboardRoutes) // CHANGED: keep above "/doctor"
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
router.use("/patient/blood-requests", patientBloodRequestRoutes) // CHANGED: /api/patient/blood-requests (keep above "/patient")
router.use("/patient", patientRoutes) // CHANGED: /api/patient/profile (later patient sub-routes go above this line)





router.use("/blood-bank/inventory", bloodInventoryRoutes) // CHANGED: /api/blood-bank/inventory (keep above "/blood-bank")
router.use("/blood-bank/patient-requests", bloodBankPatientRequestRoutes) // CHANGED: keep above "/blood-bank"
router.use("/blood-bank/requests", bloodRequestRoutes) // CHANGED: /api/blood-bank/requests (keep above "/blood-bank")
router.use("/blood-bank/reports", bloodReportRoutes) // CHANGED: /api/blood-bank/reports (keep above "/blood-bank")
router.use("/blood-bank/notifications", bloodNotificationRoutes) // CHANGED: keep above "/blood-bank"
router.use("/blood-bank/reviews", bloodReviewRoutes) // CHANGED: /api/blood-bank/reviews (keep above "/blood-bank")
router.use("/blood-bank/camps", bloodCampRoutes) // CHANGED: camp Donation camps (keep above "/blood-bank")
router.use("/blood-bank/camp-donors", campRegistrationRoutes) // CHANGED: camp Donors (keep above "/blood-bank")
router.use("/blood-bank/camp-collections", campCollectionRoutes) // CHANGED: camp Collections (keep above "/blood-bank")
router.use("/blood-bank/camp-reports", campReportRoutes) // CHANGED: camp Reports (keep above "/blood-bank")
router.use("/blood-bank/camp-dashboard", campDashboardRoutes) // CHANGED: camp Dashboard (keep above "/blood-bank")
router.use("/blood-bank/camp-reviews", bankCampReviewRoutes) // CHANGED: keep above "/blood-bank"
router.use("/donor/camp-reviews", donorCampReviewRoutes) // CHANGED
router.use("/donor/camps", donorBloodCampRoutes) // CHANGED: donor camps + invites
router.use("/blood-bank/camp-profile", campProfileRoutes) // CHANGED: camp Profile (keep above "/blood-bank")
router.use("/blood-bank", bloodBankRoutes) // CHANGED: /api/blood-bank/verification (later blood-bank sub-routes go above this line)

router.use("/donor/notifications", donorNotificationRoutes) // donor notifications
router.use("/donor/dashboard", donorDashboardRoutes)
router.use("/donor", donorRoutes) // donor verification
router.use("/donor/blood-requests", donorBloodRequestRoutes) // CHANGED
router.use("/cron", cronRoutes) // CHANGED: /api/cron/expire-blood-requests

router.use("/public/camps", publicCampRoutes) // CHANGED: no login
router.use("/public", publicBloodRoutes) // CHANGED: /api/public/blood-banks, /donors, /blood-summary
router.use("/track", trackRoutes) // CHANGED: /api/track/:token (public, no login)

module.exports = router



