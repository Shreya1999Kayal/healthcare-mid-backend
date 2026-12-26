const Joi = require("joi")
const {
  BLOOD_GROUPS,
  DOCTOR_GENDERS,
  DOCTOR_ID_PROOFS,
  CONSULTATION_TYPES,
  DOCTOR_FEE_MAX,
  SLOT_DURATIONS, // CHANGED
  APP_LANGUAGES, // CHANGED
  CHAMBER_TYPES, // CHANGED: chamber validator
  WEEK_DAYS, // CHANGED: schedule validator
  SCHEDULE_SLOT_LENGTHS, // CHANGED
  ALL_CHAMBERS, // CHANGED
} = require("../../utils/constants.utils.js")
const { passwordRule } = require("../user/authValidator") // CHANGED: same password rule as register

// Small helper: required text with simple messages
const requiredText = (label, max) =>
  Joi.string().trim().max(max).required().messages({
    "string.empty": `${label} is required`,
    "string.max": `${label} cannot exceed ${max} characters`,
    "any.required": `${label} is required`,
  })

// Same fields as the React application form
const verificationSchema = Joi.object({
  doctorCode: requiredText("Doctor ID", 50),
  registrationNo: requiredText("Registration number", 50),
  medicalCouncil: requiredText("Medical council", 100),
  specialisation: requiredText("Specialisation", 100),
  qualification: requiredText("Qualification", 100),
  medicalCollege: requiredText("Medical college", 150),
  passoutYear: Joi.number().integer().min(1950).max(new Date().getFullYear()).required().messages({
    "number.base": "Passout year must be a number",
    "number.min": "Please enter a valid passout year",
    "number.max": "Passout year cannot be in the future",
    "any.required": "Passout year is required",
  }),
  experience: Joi.number().integer().min(0).max(70).required().messages({
    "number.base": "Experience must be a number",
    "number.min": "Experience cannot be negative",
    "any.required": "Experience is required",
  }),
  currentHospital: Joi.string().trim().max(150).allow("").messages({
    "string.max": "Current hospital cannot exceed 150 characters",
  }),
  phone: Joi.string()
    .trim()
    .pattern(/^[0-9]{10}$/)
    .required()
    .messages({
      "string.empty": "Phone number is required",
      "string.pattern.base": "Phone number must be exactly 10 digits",
      "any.required": "Phone number is required",
    }),
  gender: Joi.string().valid(...DOCTOR_GENDERS).required().messages({
    "any.only": "Please select a valid gender",
    "any.required": "Gender is required",
  }),
  dateOfBirth: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .required()
    .messages({
      "string.empty": "Date of birth is required",
      "string.pattern.base": "Date of birth must be yyyy-mm-dd",
      "any.required": "Date of birth is required",
    }),
  bloodGroup: Joi.string().valid(...BLOOD_GROUPS).required().messages({
    "any.only": "Please select a valid blood group",
    "any.required": "Blood group is required",
  }),
  idProofType: Joi.string().valid(...DOCTOR_ID_PROOFS).required().messages({
    "any.only": "Please select a valid identity proof type",
    "any.required": "Identity proof type is required",
  }),
  address: requiredText("Address", 300),
})

// CHANGED: profile update - all fields optional, send only what changed
const profileSchema = Joi.object({
  subSpeciality: Joi.string().trim().max(100).allow(""),
  bio: Joi.string().trim().max(1000).allow(""),

  // lists of text, e.g. ["English", "Hindi"]
  languages: Joi.array().items(Joi.string().trim()),
  expertise: Joi.array().items(Joi.string().trim()),
  awards: Joi.array().items(Joi.string().trim()),
  certifications: Joi.array().items(Joi.string().trim()),

  // fees in rupees
  inPersonFee: Joi.number().min(0).max(DOCTOR_FEE_MAX),
  onlineFee: Joi.number().min(0).max(DOCTOR_FEE_MAX),

  consultationType: Joi.string().valid(...CONSULTATION_TYPES),
})

// CHANGED: change password - old password + new password typed twice
const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().required().messages({
    "string.empty": "Current password is required",
    "any.required": "Current password is required",
  }),

  // new password must follow the register rules and be different from the old one
  newPassword: passwordRule.invalid(Joi.ref("currentPassword")).messages({
    "any.invalid": "New password must be different from the current password",
  }),

  confirmPassword: Joi.string().valid(Joi.ref("newPassword")).required().messages({
    "any.only": "Passwords do not match",
    "string.empty": "Confirm password is required",
    "any.required": "Confirm password is required",
  }),
})

// CHANGED: settings update - all fields optional, send only what changed
const settingsSchema = Joi.object({
  emailNotifications: Joi.boolean(),
  smsNotifications: Joi.boolean(),
  appointmentReminders: Joi.boolean(),
  acceptNewPatients: Joi.boolean(),
  slotDuration: Joi.number().valid(...SLOT_DURATIONS).messages({
    "any.only": "Please select a valid slot duration",
  }),
  showPhone: Joi.boolean(),
  showEmail: Joi.boolean(),
  language: Joi.string().valid(...APP_LANGUAGES).messages({
    "any.only": "Please select a valid language",
  }),
})
  .min(1) // empty body is not allowed
  .messages({ "object.min": "Please change at least one setting" })

// CHANGED: chamber add / edit - hospital type needs hospitalId, clinic type needs the address fields
const isClinic = { is: CHAMBER_TYPES.CLINIC, then: Joi.required(), otherwise: Joi.strip() }

const chamberSchema = Joi.object({
  chamberType: Joi.string().valid(...Object.values(CHAMBER_TYPES)).required().messages({
    "any.only": "Chamber type must be hospital or clinic",
    "any.required": "Chamber type is required",
  }),

  // hospital type only
  hospitalId: Joi.string().hex().length(24).when("chamberType", {
    is: CHAMBER_TYPES.HOSPITAL,
    then: Joi.required(),
    otherwise: Joi.strip(),
  }).messages({
    "string.length": "Please select a valid hospital",
    "string.hex": "Please select a valid hospital",
    "any.required": "Please select a hospital",
  }),

  // clinic type only
  clinicName: Joi.string().trim().max(100).when("chamberType", isClinic).messages({
    "string.empty": "Clinic name is required",
    "any.required": "Clinic name is required",
  }),
  address: Joi.string().trim().max(300).when("chamberType", isClinic).messages({
    "string.empty": "Address is required",
    "any.required": "Address is required",
  }),
  city: Joi.string().trim().max(50).when("chamberType", isClinic).messages({
    "string.empty": "City is required",
    "any.required": "City is required",
  }),
  pincode: Joi.string().trim().pattern(/^[0-9]{6}$/).when("chamberType", isClinic).messages({
    "string.empty": "Pincode is required",
    "string.pattern.base": "Pincode must be exactly 6 digits",
    "any.required": "Pincode is required",
  }),
  phone: Joi.string().trim().pattern(/^[0-9]{10}$/).when("chamberType", isClinic).messages({
    "string.empty": "Phone number is required",
    "string.pattern.base": "Phone number must be exactly 10 digits",
    "any.required": "Phone number is required",
  }),

  // both types
  room: Joi.string().trim().max(100).allow(""),
  fee: Joi.number().min(0).max(DOCTOR_FEE_MAX).required().messages({
    "number.base": "Fee must be a number",
    "number.min": "Fee cannot be negative",
    "any.required": "Fee is required",
  }),
  available: Joi.boolean(),
})

// CHANGED: the switch on ChamberCard
const chamberAvailabilitySchema = Joi.object({
  available: Joi.boolean().required().messages({
    "any.required": "Available is required",
  }),
})

// CHANGED: "HH:mm" (24 hours) and "yyyy-mm-dd", same format React sends
const timeRule = (label) =>
  Joi.string().trim().pattern(/^([01][0-9]|2[0-3]):[0-5][0-9]$/).required().messages({
    "string.empty": `${label} is required`,
    "string.pattern.base": `${label} must be HH:mm`,
    "any.required": `${label} is required`,
  })

const dateRule = (label) =>
  Joi.string().trim().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    "string.empty": `${label} is required`,
    "string.pattern.base": `${label} must be yyyy-mm-dd`,
    "any.required": `${label} is required`,
  })

// CHANGED: weekly schedule save (chamberId comes from the URL)
const scheduleSchema = Joi.object({
  days: Joi.array().items(Joi.string().valid(...WEEK_DAYS)).min(1).unique().required().messages({
    "array.min": "Pick at least one day",
    "any.only": "Please pick a valid day",
    "array.unique": "Same day picked twice",
    "any.required": "Days are required",
  }),
  start: timeRule("Start time"),
  end: timeRule("End time"),
  slotMinutes: Joi.number().valid(...SCHEDULE_SLOT_LENGTHS).required().messages({
    "any.only": "Please select a valid slot length",
    "any.required": "Slot length is required",
  }),
})

// CHANGED: block dates - chamberId is "all" or one chamber id
const leaveSchema = Joi.object({
  chamberId: Joi.alternatives()
    .try(Joi.string().valid(ALL_CHAMBERS), Joi.string().hex().length(24))
    .required()
    .messages({
      "alternatives.match": "Please select a valid chamber",
      "any.required": "Chamber is required",
    }),
  from: dateRule("From date"),
  to: dateRule("To date"),
  reason: requiredText("Reason", 200),
  cancelBookings: Joi.boolean(), // CHANGED: true = doctor agreed to cancel the booked patients
})

// CHANGED: one special day
const specialScheduleSchema = Joi.object({
  chamberId: Joi.string().hex().length(24).required().messages({
    "string.hex": "Please select a valid chamber",
    "string.length": "Please select a valid chamber",
    "any.required": "Chamber is required",
  }),
  date: dateRule("Date"),
  start: timeRule("Start time"),
  end: timeRule("End time"),
  note: requiredText("Note", 200),
})

module.exports = {
  verificationSchema,
  profileSchema,
  changePasswordSchema,
  settingsSchema,
  chamberSchema, // CHANGED
  chamberAvailabilitySchema, // CHANGED
  scheduleSchema, // CHANGED
  leaveSchema, // CHANGED
  specialScheduleSchema, // CHANGED
}
