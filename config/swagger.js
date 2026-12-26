const path = require("path") // built into Node, builds file paths that work on Windows and Linux
const swaggerJsDoc = require("swagger-jsdoc")

// Re-usable error response for the docs
const errorResponse = (description) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/ErrorResponse" },
    },
  },
})

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Seva Health Care API",
      version: "1.0.0",
      description: "APIs for the Seva Health Care app", // CHANGED: not only auth now
    },
        // CHANGED: added the live server, so "Try it out" works on Vercel (pick it from the Servers dropdown)
    servers: [
      { url: "https://healthcare-mid-backend.vercel.app", description: "Live (Vercel)" },
      { url: "http://localhost:5000", description: "Local" },
    ],
    tags: [
      { name: "Auth", description: "Register, OTP, login, password reset" },
      { name: "Hospital - Verification", description: "Hospital sends details for admin approval" }, // CHANGED
      { name: "Hospital - Branches", description: "Hospital manages its own branches" }, // CHANGED
      { name: "Hospital - Departments", description: "Hospital manages its own departments" }, // CHANGED: new tag for Swagger
      { name: "Hospital - Beds and ICU", description: "Hospital manages its own wards and beds" }, // CHANGED
      { name: "Hospital - Ambulances", description: "Hospital manages its own ambulances" }, // CHANGED
      { name: "Hospital - Emergency", description: "Hospital manages its own emergency cases" }, // CHANGED
      { name: "Hospital - Staff", description: "Hospital manages its own staff" }, // CHANGED
      { name: "Hospital - Profile", description: "Approved hospital edits the details patients see" }, // CHANGED
      { name: "Hospital - Reports", description: "Approved hospital sees its reports and analytics" }, // CHANGED
      { name: "Doctor - Application", description: "Doctor sends details for admin approval" }, // CHANGED
      { name: "Doctor - Profile", description: "Approved doctor edits the details patients see" }, // CHANGED
      { name: "Doctor - Chambers", description: "Approved doctor manages hospitals and clinics where it sees patients" }, // CHANGED
      { name: "Doctor - Schedule and Slots", description: "Approved doctor sets weekly hours, leaves and special days per chamber" }, // CHANGED
      { name: "Admin - Verification", description: "Admin approves or rejects applications" }, // CHANGED
      { name: "Admin - Hospitals", description: "Admin manages approved hospitals" }, // CHANGED
      { name: "Admin - Dashboard", description: "Admin dashboard counts and charts" }, // CHANGED
      { name: "Patient - Payments", description: "Patient pays for a booking with Razorpay" }, // CHANGED: payment routes tag
    ],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
      schemas: {
        RegisterRequest: {
          type: "object",
          required: ["role", "name", "email", "phone", "city", "password"],
          properties: {
            role: { type: "string", enum: ["patient", "doctor", "hospital", "bloodBank", "camp", "donor"], example: "doctor" },
            name: { type: "string", example: "Riya Sen" },
            email: { type: "string", example: "riya@gmail.com" },
            phone: { type: "string", example: "9876543210" },
            city: { type: "string", example: "Kolkata" },
            password: { type: "string", example: "Riya@1234" },
          },
        },
        VerifyEmailRequest: {
          type: "object",
          required: ["email", "otp"],
          properties: {
            email: { type: "string", example: "riya@gmail.com" },
            otp: { type: "string", example: "482915" },
          },
        },
        EmailRequest: {
          type: "object",
          required: ["email"],
          properties: { email: { type: "string", example: "riya@gmail.com" } },
        },
        LoginRequest: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", example: "riya@gmail.com" },
            password: { type: "string", example: "Riya@1234" },
          },
        },
        ResetPasswordRequest: {
          type: "object",
          required: ["email", "otp", "newPassword", "confirmPassword"],
          properties: {
            email: { type: "string", example: "riya@gmail.com" },
            otp: { type: "string", example: "482915" },
            newPassword: { type: "string", example: "NewPass@123" },
            confirmPassword: { type: "string", example: "NewPass@123" },
          },
        },
        RefreshTokenRequest: {
          type: "object",
          required: ["refreshToken"],
          properties: { refreshToken: { type: "string" } },
        },
        AuthUser: {
          type: "object",
          properties: {
            id: { type: "string" },
            name: { type: "string" },
            email: { type: "string" },
            phone: { type: "string" },
            city: { type: "string" },
            role: { type: "string" },
            approvalStatus: { type: "string", example: "pending" },
          },
        },
        LoginResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            message: { type: "string", example: "Login successful." },
            data: {
              type: "object",
              properties: {
                accessToken: { type: "string" },
                refreshToken: { type: "string" },
                user: { $ref: "#/components/schemas/AuthUser" },
              },
            },
          },
        },
        SuccessResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            message: { type: "string" },
            data: { type: "object" },
          },
        },
        ErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            message: { type: "string" },
            attemptsLeft: { type: "number" },
            retryAfter: { type: "number", description: "Seconds to wait" },
            code: { type: "string" },
            errors: {
              type: "array",
              items: {
                type: "object",
                properties: { field: { type: "string" }, message: { type: "string" } },
              },
            },
          },
        },

        // CHANGED: body of POST and PUT /api/hospital/verification
        HospitalVerificationRequest: {
          type: "object",
          required: [
            "hospitalName",
            "registrationNo",
            "hospitalType",
            "ownership",
            "establishedYear",
            "totalBeds",
            "contactPerson",
            "email",
            "phone",
            "emergencyPhone",
            "city",
            "pincode",
            "address",
          ],
          properties: {
            hospitalName: { type: "string", example: "Seva City Hospital" },
            registrationNo: { type: "string", example: "WB-HOS-2020-1123" },
            hospitalType: { type: "string", example: "Multi-speciality" },
            ownership: { type: "string", example: "Private" },
            establishedYear: { type: "number", example: 2005 },
            totalBeds: { type: "number", example: 250 },
            contactPerson: { type: "string", example: "Amit Roy" },
            email: { type: "string", example: "info@sevacity.com" },
            phone: { type: "string", example: "9876543210" },
            emergencyPhone: { type: "string", example: "9876500000" },
            city: { type: "string", example: "Kolkata" },
            pincode: { type: "string", example: "700091" },
            address: { type: "string", example: "12 Salt Lake Sector V" },
          },
        },
        // CHANGED: body of POST and PUT /api/doctor/verification
        DoctorVerificationRequest: {
          type: "object",
          required: [
            "doctorCode",
            "registrationNo",
            "medicalCouncil",
            "specialisation",
            "qualification",
            "medicalCollege",
            "passoutYear",
            "experience",
            "phone",
            "gender",
            "dateOfBirth",
            "bloodGroup",
            "idProofType",
            "address",
          ],
          properties: {
            doctorCode: { type: "string", example: "SEVA-DOC-1042" },
            registrationNo: { type: "string", example: "WBMC-2016-51190" },
            medicalCouncil: { type: "string", example: "West Bengal Medical Council" },
            specialisation: { type: "string", example: "Cardiology" },
            qualification: { type: "string", example: "MBBS, MD" },
            medicalCollege: { type: "string", example: "Calcutta Medical College" },
            passoutYear: { type: "number", example: 2015 },
            experience: { type: "number", example: 8 },
            currentHospital: { type: "string", example: "" },
            phone: { type: "string", example: "9876543210" },
            gender: { type: "string", example: "Female" },
            dateOfBirth: { type: "string", example: "1990-05-14" },
            bloodGroup: { type: "string", example: "B+" },
            idProofType: { type: "string", example: "Aadhaar card" },
            address: { type: "string", example: "21 Park Street, Kolkata" },
          },
        },
        // CHANGED: doctor profile update (all optional)
        // CHANGED: hospital profile body
        HospitalProfileRequest: {
          type: "object",
          required: ["hospitalType", "ownership", "establishedYear", "totalBeds", "email", "phone", "emergencyPhone", "address", "city", "pincode"],
          properties: {
            tagline: { type: "string", example: "Care that feels like home" },
            hospitalType: { type: "string", example: "Multi-speciality" },
            ownership: { type: "string", example: "Private" },
            establishedYear: { type: "number", example: 2005 },
            totalBeds: { type: "number", example: 120 },
            email: { type: "string", example: "info@sevacity.in" },
            phone: { type: "string", example: "9876543210" },
            emergencyPhone: { type: "string", example: "9876500000" },
            website: { type: "string", example: "www.sevacity.in" },
            address: { type: "string", example: "Sector V, Salt Lake" },
            city: { type: "string", example: "Kolkata" },
            pincode: { type: "string", example: "700091" },
            about: { type: "string", example: "Multi-speciality hospital with 24x7 emergency." },
            openingHours: { type: "string", example: "OPD: Mon to Sat, 9 AM to 8 PM" },
            emergency24x7: { type: "boolean", example: true },
            specialities: { type: "array", items: { type: "string" }, example: ["Cardiology"] },
            facilities: { type: "array", items: { type: "string" }, example: ["24x7 pharmacy"] },
            insurance: { type: "array", items: { type: "string" }, example: ["Ayushman Bharat"] },
            accreditations: { type: "array", items: { type: "string" }, example: ["NABH accredited"] },
          },
        },
        DoctorProfileRequest: {
          type: "object",
          properties: {
            subSpeciality: { type: "string", example: "Diabetes and lifestyle care" },
            bio: { type: "string", example: "General physician with 12 years of practice." },
            languages: { type: "array", items: { type: "string" }, example: ["English", "Bengali", "Hindi"] },
            inPersonFee: { type: "number", example: 800 },
            onlineFee: { type: "number", example: 500 },
            consultationType: { type: "string", enum: ["in-person", "online", "both"], example: "both" },
            expertise: { type: "array", items: { type: "string" }, example: ["Diabetes care"] },
            awards: { type: "array", items: { type: "string" }, example: [] },
            certifications: { type: "array", items: { type: "string" }, example: ["Basic Life Support (BLS)"] },
          },
        },
        // CHANGED
        BranchRequest: {
          type: "object",
          required: ["name", "manager", "city", "address", "pincode", "phone", "beds"],
          properties: {
            name: { type: "string", example: "Seva City Hospital, Salt Lake" },
            manager: { type: "string", example: "Riya Chatterjee" },
            city: { type: "string", example: "Kolkata" },
            address: { type: "string", example: "Sector V, Salt Lake" },
            pincode: { type: "string", example: "700091" },
            phone: { type: "string", example: "9876543210" },
            beds: { type: "number", example: 80 },
            emergency24x7: { type: "boolean", example: true },
          },
        },
        // CHANGED
        BranchStatusRequest: {
          type: "object",
          required: ["status"],
          properties: { status: { type: "string", enum: ["active", "inactive"], example: "inactive" } },
        },
        // CHANGED: body for add / edit department
        DepartmentRequest: {
          type: "object",
          required: ["name", "head", "doctors", "floor", "opdTimings"],
          properties: {
            name: { type: "string", example: "Cardiology" },
            head: { type: "string", example: "Dr. Amit Roy" },
            doctors: { type: "number", example: 6 },
            floor: { type: "string", example: "3rd floor, Block A" },
            phone: { type: "string", example: "9876543210" },
            opdTimings: { type: "string", example: "Mon to Sat, 9 AM to 5 PM" },
            services: { type: "array", items: { type: "string" }, example: ["ECG", "Echo"] },
          },
        },
        // CHANGED: body for open / close
        DepartmentStatusRequest: {
          type: "object",
          required: ["status"],
          properties: { status: { type: "string", enum: ["open", "closed"], example: "closed" } },
        },
        // CHANGED: body for add / edit staff
        StaffRequest: {
          type: "object",
          required: ["name", "email", "phone", "designation"],
          properties: {
            name: { type: "string", example: "Riya Sen" },
            email: { type: "string", example: "riya@example.com" },
            phone: { type: "string", example: "9876543210" },
            designation: { type: "string", example: "Nurse" },
            department: { type: "string", example: "Cardiology" },
            shift: { type: "string", enum: ["morning", "evening", "night"], example: "morning" },
            permissions: { type: "array", items: { type: "string" }, example: ["beds", "emergency"] },
            status: { type: "string", enum: ["active", "inactive"], example: "active" },
          },
        },
        // CHANGED: body for add / edit chamber
        ChamberRequest: {
          type: "object",
          required: ["chamberType", "fee"],
          properties: {
            chamberType: { type: "string", enum: ["hospital", "clinic"], example: "clinic" },
            hospitalId: { type: "string", example: "665f1c2a9b1e8a0012345678", description: "Only for hospital type" },
            clinicName: { type: "string", example: "Sen Care Clinic", description: "Only for clinic type" },
            address: { type: "string", example: "12 Lake Road", description: "Only for clinic type" },
            city: { type: "string", example: "Kolkata", description: "Only for clinic type" },
            pincode: { type: "string", example: "700029", description: "Only for clinic type" },
            phone: { type: "string", example: "9876543210", description: "Only for clinic type" },
            room: { type: "string", example: "Ground floor, Room 3" },
            fee: { type: "number", example: 600 },
            available: { type: "boolean", example: true },
          },
        },
        // CHANGED: body for save weekly schedule
        ScheduleRequest: {
          type: "object",
          required: ["days", "start", "end", "slotMinutes"],
          properties: {
            days: { type: "array", items: { type: "string", enum: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] }, example: ["Mon", "Wed", "Fri"] },
            start: { type: "string", example: "09:00" },
            end: { type: "string", example: "13:00" },
            slotMinutes: { type: "number", enum: [10, 15, 20, 30], example: 30 },
          },
        },
        // CHANGED: body for block dates
        LeaveRequest: {
          type: "object",
          required: ["chamberId", "from", "to", "reason"],
          properties: {
            chamberId: { type: "string", example: "all", description: "\"all\" or one chamber id" },
            from: { type: "string", example: "2026-12-24" },
            to: { type: "string", example: "2026-12-27" },
            reason: { type: "string", example: "Family holiday" },
            cancelBookings: { type: "boolean", example: false }, // CHANGED
          },
        },
        // CHANGED: body for add special day
        SpecialScheduleRequest: {
          type: "object",
          required: ["chamberId", "date", "start", "end", "note"],
          properties: {
            chamberId: { type: "string", example: "665f1c2a9b1e8a0012345678" },
            date: { type: "string", example: "2026-12-10" },
            start: { type: "string", example: "10:00" },
            end: { type: "string", example: "12:00" },
            note: { type: "string", example: "Late start after night duty" },
          },
        },
        // CHANGED: body for add / edit ward
        WardRequest: {
          type: "object",
          required: ["name", "category", "floor", "total", "pricePerDay"],
          properties: {
            name: { type: "string", example: "Medical ICU" },
            category: { type: "string", enum: ["general", "semi-private", "private", "icu", "nicu", "emergency"], example: "icu" },
            floor: { type: "string", example: "3rd floor, Block A" },
            total: { type: "number", example: 12 },
            occupied: { type: "number", example: 0 },
            pricePerDay: { type: "number", example: 12000 },
            ventilators: { type: "number", example: 8 },
          },
        },
        // CHANGED: body for admit / discharge
        WardOccupiedRequest: {
          type: "object",
          required: ["change"],
          properties: { change: { type: "number", enum: [1, -1], example: 1 } },
        },
        // CHANGED: body for add / edit ambulance
        AmbulanceRequest: {
          type: "object",
          required: ["vehicleNo", "type", "driver", "driverPhone", "lastServiced"],
          properties: {
            vehicleNo: { type: "string", example: "WB 02 AB 1234" },
            type: { type: "string", enum: ["bls", "als", "patient-transport", "neonatal"], example: "bls" },
            driver: { type: "string", example: "Ramesh Yadav" },
            driverPhone: { type: "string", example: "9830012121" },
            lastServiced: { type: "string", format: "date", example: "2026-10-28" },
            equipment: {
              type: "array",
              items: {
                type: "string",
                enum: ["Oxygen cylinder", "Stretcher", "First aid kit", "Defibrillator", "Ventilator", "Cardiac monitor", "Incubator"],
              },
              example: ["Oxygen cylinder", "Stretcher", "First aid kit"],
            },
          },
        },
        // CHANGED: body for dispatch
        AmbulanceDispatchRequest: {
          type: "object",
          required: ["patient", "pickup"],
          properties: {
            patient: { type: "string", example: "Arjun Paul" },
            pickup: { type: "string", example: "Gariahat crossing" },
          },
        },
        // CHANGED: body for maintenance / back in service
        AmbulanceStatusRequest: {
          type: "object",
          required: ["status"],
          properties: { status: { type: "string", enum: ["available", "maintenance"], example: "maintenance" } },
        },
        // CHANGED: emergency bodies
        EmergencyCaseRequest: {
          type: "object",
          required: ["caseType", "priority", "complaint", "arrivalMode", "branchId"],
          properties: {
            patient: { type: "string", example: "Arjun Paul" },
            age: { type: "integer", nullable: true, example: 60 },
            gender: { type: "string", example: "Male" },
            caseType: { type: "string", enum: ["accident", "cardiac", "stroke", "burns", "breathing", "other"], example: "accident" },
            priority: { type: "string", enum: ["critical", "serious", "stable"], example: "critical" },
            complaint: { type: "string", example: "Road accident, head injury" },
            arrivalMode: { type: "string", enum: ["ambulance", "walk-in", "referral"], example: "ambulance" },
            branchId: { type: "string", example: "6650f0c2a1b2c3d4e5f60718" },
            departmentId: { type: "string", example: "" },
            ambulanceId: { type: "string", example: "" },
            ambulanceNo: { type: "string", example: "WB 02 AB 1234" },
            pickup: { type: "string", example: "" },
          },
        },
        EmergencyEditRequest: {
          type: "object",
          required: ["caseType", "priority", "complaint", "branchId"],
          properties: {
            patient: { type: "string", example: "Arjun Paul" },
            age: { type: "integer", nullable: true, example: 60 },
            gender: { type: "string", example: "Male" },
            caseType: { type: "string", example: "accident" },
            priority: { type: "string", example: "serious" },
            complaint: { type: "string", example: "Road accident, head injury" },
            branchId: { type: "string", example: "6650f0c2a1b2c3d4e5f60718" },
            departmentId: { type: "string", example: "" },
          },
        },
        EmergencyAssignRequest: {
          type: "object",
          required: ["departmentId", "assignedDoctor"],
          properties: {
            departmentId: { type: "string", example: "6650f0c2a1b2c3d4e5f60719" },
            assignedDoctor: { type: "string", example: "Dr. Amit Roy" },
          },
        },
        EmergencyStatusRequest: {
          type: "object",
          required: ["status"],
          properties: {
            status: { type: "string", enum: ["arrived", "in-treatment", "admitted", "discharged", "transferred"], example: "admitted" },
            wardId: { type: "string", example: "6650f0c2a1b2c3d4e5f60720" },
            departmentId: { type: "string", example: "" },
            transferTo: { type: "string", example: "" },
            note: { type: "string", example: "" },
          },
        },
        // CHANGED
        RejectRequest: {
          type: "object",
          required: ["reason"],
          properties: { reason: { type: "string", example: "Fire safety certificate is not clear. Please upload again." } },
        },
      },
      responses: {
        BadRequest: errorResponse("Validation failed or wrong OTP"),
        Unauthorized: errorResponse("Not logged in / wrong credentials / token expired"),
        Forbidden: errorResponse("Account disabled or email not verified"),
        Conflict: errorResponse("Email or phone already registered"),
        TooManyRequests: errorResponse("Too many attempts, wait and retry"),
        NotFound: errorResponse("Record not found"), // CHANGED: used by PUT /verification
      },
    },
  },
  // Files that contain the @swagger comments
  // CHANGED: every route file with code is listed (48 were missing, so their APIs didn't show in Swagger)
  apis: [
    // user
    path.join(__dirname, "../routes/user/authRoutes.js"),
    path.join(__dirname, "../routes/user/userRoutes.js"),

    // admin
    path.join(__dirname, "../routes/admin/adminAuthRoutes.js"),
    path.join(__dirname, "../routes/admin/verificationRoutes.js"),
    path.join(__dirname, "../routes/admin/adminRoutes.js"),
    path.join(__dirname, "../routes/admin/adminHospitalRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/admin/adminDoctorRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/admin/adminFeedbackRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/admin/userManagementRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/admin/adminAppointmentRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/admin/adminEmergencyRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/admin/adminBedAmbulanceRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/admin/adminProfileRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/admin/analyticsRoutes.js"), // CHANGED: admin Dashboard

    // hospital
    path.join(__dirname, "../routes/hospital/hospitalRoutes.js"),
    path.join(__dirname, "../routes/hospital/branchRoutes.js"),
    path.join(__dirname, "../routes/hospital/departmentRoutes.js"),
    path.join(__dirname, "../routes/hospital/hospitalBedRoutes.js"),
    path.join(__dirname, "../routes/hospital/ambulanceRoutes.js"),
    path.join(__dirname, "../routes/hospital/emergencyRoutes.js"),
    path.join(__dirname, "../routes/hospital/emergencyRequestRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/hospital/staffRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/hospital/hospitalDoctorRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/hospital/hospitalAppointmentRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/hospital/hospitalBloodRequestRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/hospital/hospitalBloodStockRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/hospital/hospitalNotificationRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/hospital/hospitalReportRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/hospital/hospitalReviewRoutes.js"), // CHANGED

    // doctor
    path.join(__dirname, "../routes/doctor/doctorRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/doctor/chamberRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/doctor/scheduleRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/doctor/appointmentRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/doctor/queueRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/doctor/patientRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/doctor/consultationRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/doctor/prescriptionRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/doctor/followUpRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/doctor/doctorNotificationRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/doctor/doctorReviewRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/doctor/doctorDashboardRoutes.js"), // CHANGED

    // patient
    path.join(__dirname, "../routes/patient/paymentRoutes.js"),
    path.join(__dirname, "../routes/patient/patientRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/patient/patientDoctorRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/patient/appointmentRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/patient/patientDashboardRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/patient/prescriptionRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/patient/medicalRecordRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/patient/patientHospitalRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/patient/patientEmergencyRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/patient/patientEmergencyRequestRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/patient/feedbackRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/patient/notificationRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/patient/favoriteRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/patient/bloodRequestRoutes.js"), // CHANGED

    // blood bank / camp
    path.join(__dirname, "../routes/bloodBank/bloodBankRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/bloodBank/bloodInventoryRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/bloodBank/bloodRequestRoutes.js"), // CHANGED
    path.join(__dirname, "../routes/bloodBank/bloodReportRoutes.js"), // CHANGED

    // public driver tracking
    path.join(__dirname, "../routes/track/trackRoutes.js"), // CHANGED
  ],
}

module.exports = swaggerJsDoc(options)