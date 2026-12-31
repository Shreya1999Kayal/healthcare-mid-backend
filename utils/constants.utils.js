// All fixed values in one place, so you change them here only

const ROLES = {
  PATIENT: "patient",
  DOCTOR: "doctor",
  HOSPITAL: "hospital",
  BLOOD_BANK: "bloodBank",
  CAMP: "camp",
  DONOR: "donor",
  ADMIN: "admin",
}

// Roles a user can pick in the Sign Up form (admin is NOT allowed)
const REGISTER_ROLES = [
  ROLES.PATIENT,
  ROLES.DOCTOR,
  ROLES.HOSPITAL,
  ROLES.BLOOD_BANK,
  ROLES.CAMP,
  ROLES.DONOR,
]

const APPROVAL_STATUS = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
}

const OTP_TYPES = {
  VERIFY_EMAIL: "VERIFY_EMAIL",
  RESET_PASSWORD: "RESET_PASSWORD",
}

// Time values are in seconds (Redis uses seconds)
const OTP_EXPIRY_SECONDS = 2 * 60 // OTP works for 2 minutes
const OTP_MAX_ATTEMPTS = 3 // 3 wrong OTPs and it is deleted
const OTP_COOLDOWN_SECONDS = 60 // wait 1 minute between OTP emails
const OTP_MAX_PER_HOUR = 5 // max 5 OTP emails in 1 hour

const LOGIN_MAX_ATTEMPTS = 3 // 3 wrong passwords and login is locked
const LOGIN_LOCK_SECONDS = 2 * 60 // locked for 2 minutes

const ACCESS_TOKEN_EXPIRES_IN = "15m"
const REFRESH_TOKEN_SECONDS = 7 * 24 * 60 * 60 // 7 days

// CHANGED: Donation camps - camp status and the 3 tabs
const CAMP_STATUS = { SCHEDULED: "scheduled", CANCELLED: "cancelled" }
const CAMP_VIEWS = { UPCOMING: "upcoming", TODAY: "today", PAST: "past" }

const STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  TOO_MANY_REQUESTS: 429,
  SERVER_ERROR: 500,
}


const NOT_SUBMITTED = "not-submitted"

// CHANGED
const BRANCH_STATUS = {
  ACTIVE: "active",
  INACTIVE: "inactive",
}

// CHANGED: department open / closed, used by the model and the validator
const DEPARTMENT_STATUS = {
  OPEN: "open",
  CLOSED: "closed",
}

// CHANGED: bed types, same values as BedCategory in React
const BED_CATEGORIES = ["general", "semi-private", "private", "icu", "nicu", "emergency"]

// CHANGED: ward facilities, same list as wardFacilities in React
const WARD_FACILITIES = [
  "AC",
  "Attached bathroom",
  "TV",
  "Wi-Fi",
  "Hot water",
  "Meals included",
  "Attendant bed",
  "Locker",
  "Nurse call bell",
  "Oxygen supply",
]

// CHANGED: ambulance values (same as React)
const AMBULANCE_TYPES = ["bls", "als", "patient-transport", "neonatal"]

const AMBULANCE_STATUS = {
  AVAILABLE: "available",
  ON_DUTY: "on-duty",
  MAINTENANCE: "maintenance",
}

// CHANGED: admin Beds page - ICU free at or below this % = critical
const ICU_CRITICAL_PERCENT = 20

const AMBULANCE_EQUIPMENT = [
  "Oxygen cylinder", "Stretcher", "First aid kit", "Defibrillator", "Ventilator", "Cardiac monitor", "Incubator",
]

// CHANGED: blood groups for the hospital's own blood stock
const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]

// CHANGED: + / - buttons on the blood stock cards
const BLOOD_STOCK_ACTIONS = {
  INCREASE: "increase",
  DECREASE: "decrease",
}

// CHANGED: this many units or fewer shows "Low" (same as LOW_STOCK_LIMIT in React)
const BLOOD_LOW_LIMIT = 3

// CHANGED: blood bank / camp inventory – default "Low stock" limit (same as DEFAULT_LOW_STOCK_LIMIT in React)
const BLOOD_INVENTORY_LOW_LIMIT = 5

// CHANGED: blood requests (hospital -> blood bank)
const BLOOD_REQUEST_STATUS = {
  REQUESTED: "requested", // sent by hospital
  ACCEPTED: "accepted", // units reserved in the bank
  REJECTED: "rejected",
  DELIVERED: "delivered", // units left the bank, added to hospital stock
  CANCELLED: "cancelled", // cancelled by hospital
}
const BLOOD_COMPONENTS = ["whole-blood", "prbc", "platelets", "plasma"] // same as React bloodComponentLabels
const BLOOD_REQUEST_URGENCY = ["normal", "urgent", "emergency"]
const BLOOD_REQUEST_UNITS_MAX = 10
const BLOOD_REQUEST_NOTE_MAX = 300

// CHANGED: who sent a blood request
const BLOOD_REQUESTER = {
  HOSPITAL: "hospital",
  PATIENT: "patient",
}

// CHANGED: roles that need admin approval (patient and admin don't)
const REVIEW_ROLES = [ROLES.DOCTOR, ROLES.HOSPITAL, ROLES.BLOOD_BANK, ROLES.CAMP, ROLES.DONOR]

// CHANGED: emergency values (same as React)
const EMERGENCY_PRIORITIES = ["critical", "serious", "stable"]
const EMERGENCY_CASE_TYPES = ["accident", "cardiac", "stroke", "burns", "breathing", "other"]

const ARRIVAL_MODES = {
  AMBULANCE: "ambulance",
  WALK_IN: "walk-in",
  REFERRAL: "referral",
}

const EMERGENCY_STATUS = {
  INCOMING: "incoming",
  ARRIVED: "arrived",
  IN_TREATMENT: "in-treatment",
  ADMITTED: "admitted",
  DISCHARGED: "discharged",
  TRANSFERRED: "transferred",
}

// CHANGED: which status can come next (same buttons as the card)
const EMERGENCY_NEXT_STATUS = {
  incoming: ["arrived"],
  arrived: ["in-treatment"],
  "in-treatment": ["admitted", "discharged", "transferred"],
  admitted: ["discharged"], // CHANGED: was [], an admitted patient can be discharged
  discharged: [],
  transferred: [],
}

// CHANGED: still in the ER
const ACTIVE_EMERGENCY_STATUS = ["incoming", "arrived", "in-treatment"]

// CHANGED: staff values, used by the staff model and validator
const STAFF_STATUS = {
  ACTIVE: "active",
  INACTIVE: "inactive",
}

const STAFF_SHIFTS = ["morning", "evening", "night"]

// CHANGED: dashboard sections a staff member can be given (only saved for now, not checked)
const STAFF_PERMISSIONS = ["departments", "beds", "ambulances", "emergency", "blood-stock", "branches"]

// CHANGED: doctor application select options (same as React doctorApplication.constants)
const DOCTOR_GENDERS = ["Male", "Female", "Other"]
const DOCTOR_ID_PROOFS = ["Aadhaar card", "PAN card", "Passport", "Voter ID", "Driving licence"]

// CHANGED: doctor profile values (same as consultationTypeOptions in React)
const CONSULTATION_TYPES = ["in-person", "online", "both"]
const DOCTOR_FEE_MAX = 100000 // highest fee a doctor can set (₹)

// CHANGED: doctor settings values (same options as the React Settings page)
const SLOT_DURATIONS = [15, 30, 45, 60] // minutes per appointment
const APP_LANGUAGES = ["English", "Hindi", "Bengali"]

// CHANGED: hospital settings - slot length options (same as hospitalSlotOptions in React)
const HOSPITAL_SLOT_MINUTES = [10, 15, 20, 30]

// CHANGED: chamber types - hospital (picked from approved hospitals) or clinic (doctor types the address)
const CHAMBER_TYPES = {
  HOSPITAL: "hospital",
  CLINIC: "clinic",
}

// CHANGED: schedule and slots values (same as weekDays / slotLengths in React doctorSchedule.constants)
// Kept apart from SLOT_DURATIONS because the Settings page uses different minutes
const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const SCHEDULE_SLOT_LENGTHS = [10, 15, 20, 30]
const ALL_CHAMBERS = "all" // leave for every chamber (same as ALL_CHAMBERS in React)

// CHANGED: patient profile values (same as patientGenderOptions in React)
const PATIENT_GENDERS = ["Male", "Female", "Other"]
const PATIENT_AGE_MIN = 1
const PATIENT_AGE_MAX = 120

// CHANGED: appointment values
const APPOINTMENT_STATUS = {
  PENDING_PAYMENT: "pending_payment", // CHANGED: slot held while patient pays
  PENDING: "pending",
  CONFIRMED: "confirmed",
  CANCELLED: "cancelled",
  COMPLETED: "completed",
  NO_SHOW: "no-show", // CHANGED: patient didn't come
}

// CHANGED: doctor's queue (same names React uses)
const QUEUE_STATUS = {
  WAITING: "waiting",
  CHECKED_IN: "checked-in",
  IN_CONSULTATION: "in-consultation",
  DONE: "done",
}

// CHANGED: used for wait time until the doctor has finished some patients today
const DEFAULT_CONSULT_MINUTES = 15

// Doctor can move an appointment only to these (same idea as EMERGENCY_NEXT_STATUS)
const APPOINTMENT_NEXT_STATUS = {
  pending_payment: [], // CHANGED: doctor can't touch an unpaid hold (also stops .includes crash)
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "cancelled", "no-show"], // CHANGED
  cancelled: [],
  completed: [],
  "no-show": [], // CHANGED: final status
}

const APPOINTMENT_REASON_MAX = 300

// CHANGED: payment values
const PAYMENT_STATUS = {
  CREATED: "created",
  PAID: "paid",
  FAILED: "failed",
  REFUNDED: "refunded",
}

// CHANGED: payment state shown on the appointment
const APPOINTMENT_PAYMENT_STATUS = {
  UNPAID: "unpaid",
  PAID: "paid",
  REFUNDED: "refunded",
}

const PAYMENT_HOLD_MINUTES = 10 // CHANGED: unpaid hold frees the slot after this (use 1 while testing)

// CHANGED: prescription limits (model + validator use these)
const PRESCRIPTION_DIAGNOSIS_MAX = 300
const PRESCRIPTION_ADVICE_MAX = 500
const PRESCRIPTION_MEDICINES_MAX = 20

// CHANGED: medical record values (same as React medicalRecord constants)
const MEDICAL_RECORD_TYPES = ["lab-report", "scan", "discharge-summary", "prescription", "vaccination", "other"]
const MEDICAL_RECORD_TITLE_MAX = 100
const MEDICAL_RECORD_NOTES_MAX = 500

// CHANGED: review limits (model + validator use these)
const REVIEW_RATING_MIN = 1
const REVIEW_RATING_MAX = 5
const REVIEW_COMMENT_MIN = 10
const REVIEW_COMMENT_MAX = 500

// CHANGED: in-app notification types (same as React)
const NOTIFICATION_TYPES = {
  APPOINTMENT: "appointment",
  PAYMENT: "payment",
  PRESCRIPTION: "prescription",
  FOLLOW_UP: "followUp",
  REVIEW: "review",
  EMERGENCY: "emergency",
  BED: "bed",
  BLOOD: "blood",
  SYSTEM: "system",
  CANCELLATION: "cancellation", // CHANGED: doctor - patient cancelled
  RESCHEDULE: "reschedule", // CHANGED: doctor - patient moved the booking
  STOCK: "stock", // CHANGED: blood bank "O- is out of stock" / "low" alerts
}
const NOTIFICATION_LIST_LIMIT = 50 // CHANGED: newest 50 only

// CHANGED: doctor Follow-ups status (same words as the React badges)
const FOLLOW_UP_STATUS = {
  DUE: "due",
  REMINDED: "reminded",
  DONE: "done",
}

// CHANGED: Saved section (bloodBank added later with the blood part)
const FAVORITE_TYPES = {
  DOCTOR: "doctor",
  HOSPITAL: "hospital",
}

// CHANGED: what a review is about
const REVIEW_TARGETS = {
  DOCTOR: "doctor",
  HOSPITAL: "hospital",
  BLOOD_BANK: "bloodBank",
  CAMP: "camp", // CHANGED: camp review (written by donor or blood bank)
  DONOR: "donor",
}

// CHANGED: new - who wrote the review (same values as ROLES, so it can be used as the notification role)
const REVIEWER_ROLES = {
  PATIENT: "patient",
  DONOR: "donor",
  BLOOD_BANK: "bloodBank",
}



// CHANGED: patient emergency requests (Request ambulance / I'm coming / Book bed)
const EMERGENCY_REQUEST_TYPES = {
  AMBULANCE: "ambulance",
  ARRIVAL: "arrival", // "I'm coming"
  BED: "bed",
}

// CHANGED
const EMERGENCY_REQUEST_STATUS = {
  PENDING: "pending",
  ACCEPTED: "accepted",
  REJECTED: "rejected",
  CANCELLED: "cancelled", // by patient
  COMPLETED: "completed",
  EXPIRED: "expired", // bed hold time over
}

// CHANGED: request is still open
const ACTIVE_EMERGENCY_REQUEST_STATUS = ["pending", "accepted"]

// CHANGED: what the hospital can do next (same idea as EMERGENCY_NEXT_STATUS)
const EMERGENCY_REQUEST_NEXT_STATUS = {
  pending: ["accepted", "rejected"],
  accepted: ["completed"],
  rejected: [],
  cancelled: [],
  completed: [],
  expired: [],
}

const BED_HOLD_MINUTES = 30 // CHANGED: accepted bed is held this long (use 1 while testing)
const EMERGENCY_REQUEST_NOTE_MAX = 200 // CHANGED
const EMERGENCY_ETA_MAX = 300 // CHANGED: minutes

// CHANGED: ambulance tracking
const AMBULANCE_AVG_SPEED_KMPH = 30 // city traffic speed used for ETA
const ROAD_DISTANCE_FACTOR = 1.3 // roads are ~30% longer than a straight line
const TRACK_STALE_SECONDS = 60 // no driver update for 60s -> "signal lost"

// CHANGED: where the ambulance is going now
const TRIP_PHASES = {
  TO_PATIENT: "to-patient",
  TO_HOSPITAL: "to-hospital",
}

// CHANGED: hospital Reports periods (same values as reportPeriods in React)
const REPORT_PERIODS = ["week", "month", "year"]

// CHANGED: patient blood request -> hospitals / blood banks / donors
const BLOOD_REQUEST_FEE = 20 // ₹ per provider
const BLOOD_REFUND_AMOUNT = 20 // Full provider fee returned when the provider rejects or expires
const BLOOD_UNIT_PRICE = 20 // CHANGED: ₹ per unit, charged once per request (not per provider)
const BLOOD_REPLY_DAYS = 21 // Provider must reply within 21 days
const BLOOD_UNPAID_DELETE_MINUTES = 60 // unpaid request is deleted after this
const BLOOD_TARGETS_MAX = 10 // max providers in one request

const BLOOD_TARGET_TYPES = {
  HOSPITAL: "hospital",
  BLOOD_BANK: "bloodBank", // blood bank + camp
  DONOR: "donor",
}

// whole request (one form)
const PATIENT_BLOOD_STATUS = {
  AWAITING_PAYMENT: "awaitingPayment",
  WAITING: "waiting", // paid, waiting for a provider
  ACCEPTED: "accepted",
  DISPATCHED: "dispatched",
  DELIVERED: "delivered",
  DONATED: "donated",
  CLOSED: "closed", // nobody accepted
}

// one provider row
const BLOOD_TARGET_STATUS = {
  PENDING: "pending",
  ACCEPTED: "accepted",
  DISPATCHED: "dispatched",
  DELIVERED: "delivered",
  DONATED: "donated",
  REJECTED: "rejected",
  CANCELLED: "cancelled", // by patient
  AUTO_CANCELLED: "autoCancelled", // another provider accepted
  EXPIRED: "expired", // no reply within BLOOD_REPLY_DAYS
}

const REFUND_STATUS = {
  NONE: "none",
  PROCESSING: "processing",
  REFUNDED: "refunded",
  FAILED: "failed",
}

// CHANGED: what a payment is for
const PAYMENT_TYPES = {
  APPOINTMENT: "appointment",
  BLOOD_REQUEST: "bloodRequest",
}

// CHANGED: camp Donors (CampRegistration) - one place for every value
const CAMP_DONOR_TYPES = { SEVA: "seva", OUTSIDER: "outsider" }
const CAMP_REG_SOURCES = { SELF: "self", INVITE: "invite", ORGANISER: "organiser" }
const CAMP_REG_STATUS = {
  INVITED: "invited",
  DECLINED: "declined",
  REGISTERED: "registered",
  ATTENDED: "attended",
  DONATED: "donated",
  DEFERRED: "deferred",
}
const CAMP_MARK_STATUS = ["attended", "donated", "deferred"] // what the organiser can set

// CHANGED: camp Collections - units saved when a camp ends, then handed over to the partner bank
const COLLECTION_STATUS = {
  SAVED: "saved",
  HANDED_OVER: "handedOver",
  ACCEPTED: "accepted",
  REJECTED: "rejected",
}
const DONOR_RULES = { GAP_DAYS: 90, MIN_AGE: 18, MAX_AGE: 65, MIN_WEIGHT: 45 }
const DONOR_GENDERS = ["Male", "Female", "Other"]

module.exports = {
  COLLECTION_STATUS, // CHANGED: camp Collections
  CAMP_DONOR_TYPES, // CHANGED: camp Donors
  CAMP_REG_SOURCES, // CHANGED: camp Donors
  CAMP_REG_STATUS, // CHANGED: camp Donors
  CAMP_MARK_STATUS, // CHANGED: camp Donors
  DONOR_RULES, // CHANGED: donor eligibility
  DONOR_GENDERS, // CHANGED: donor model
  CAMP_STATUS, // CHANGED: Donation camps
  CAMP_VIEWS, // CHANGED: Donation camps
  BLOOD_REQUEST_FEE, // CHANGED: patient blood request
  BLOOD_REFUND_AMOUNT, // CHANGED
  BLOOD_UNIT_PRICE, // CHANGED
  BLOOD_REPLY_DAYS, // CHANGED: was BLOOD_REPLY_HOURS
  BLOOD_UNPAID_DELETE_MINUTES, // CHANGED
  BLOOD_TARGETS_MAX, // CHANGED
  BLOOD_TARGET_TYPES, // CHANGED
  PATIENT_BLOOD_STATUS, // CHANGED
  BLOOD_TARGET_STATUS, // CHANGED
  REFUND_STATUS, // CHANGED
  PAYMENT_TYPES, // CHANGED
  REPORT_PERIODS, // CHANGED: hospital Reports
  ROLES,
  REGISTER_ROLES,
  APPROVAL_STATUS,
  NOT_SUBMITTED, 
  OTP_TYPES,
  OTP_EXPIRY_SECONDS,
  OTP_MAX_ATTEMPTS,
  OTP_COOLDOWN_SECONDS,
  OTP_MAX_PER_HOUR,
  LOGIN_MAX_ATTEMPTS,
  LOGIN_LOCK_SECONDS,
  ACCESS_TOKEN_EXPIRES_IN,
  REFRESH_TOKEN_SECONDS,
  STATUS,
  BRANCH_STATUS, // CHANGED
  DEPARTMENT_STATUS, // CHANGED: export so the model and validator can use it
  REVIEW_ROLES, // CHANGED
  BED_CATEGORIES, // CHANGED: used by the ward model and validator
  WARD_FACILITIES, // CHANGED
  AMBULANCE_TYPES, // CHANGED
  AMBULANCE_STATUS, // CHANGED
  AMBULANCE_EQUIPMENT, // CHANGED
  ICU_CRITICAL_PERCENT, // CHANGED: admin Beds and ambulances
  BLOOD_GROUPS, // CHANGED: blood stock
  BLOOD_STOCK_ACTIONS, // CHANGED: blood stock
  BLOOD_LOW_LIMIT, // CHANGED: blood stock
  BLOOD_INVENTORY_LOW_LIMIT, // CHANGED: blood bank / camp inventory
  BLOOD_REQUEST_STATUS, // CHANGED: blood requests
  BLOOD_COMPONENTS, // CHANGED
  BLOOD_REQUEST_URGENCY, // CHANGED
  BLOOD_REQUEST_UNITS_MAX, // CHANGED
  BLOOD_REQUEST_NOTE_MAX, // CHANGED
  BLOOD_REQUESTER, // CHANGED: hospital or patient blood request
  EMERGENCY_PRIORITIES, // CHANGED: used by the emergency model and validator
  EMERGENCY_CASE_TYPES, // CHANGED
  ARRIVAL_MODES, // CHANGED
  EMERGENCY_STATUS, // CHANGED
  EMERGENCY_NEXT_STATUS, // CHANGED: controller checks the next status
  ACTIVE_EMERGENCY_STATUS, // CHANGED
  STAFF_STATUS, // CHANGED: used by the staff model and validator
  STAFF_SHIFTS, // CHANGED
  STAFF_PERMISSIONS, // CHANGED
  DOCTOR_GENDERS, // CHANGED: doctor validator
  DOCTOR_ID_PROOFS, // CHANGED: doctor validator
  CONSULTATION_TYPES, // CHANGED: doctor profile model and validator
  DOCTOR_FEE_MAX, // CHANGED: doctor profile validator
  SLOT_DURATIONS, // CHANGED: doctor settings validator and model
  APP_LANGUAGES, // CHANGED: doctor settings validator and model
  HOSPITAL_SLOT_MINUTES, // CHANGED: hospital settings model and validator
  CHAMBER_TYPES, // CHANGED: chamber model, validator and controller
  WEEK_DAYS, // CHANGED: schedule model and validator
  SCHEDULE_SLOT_LENGTHS, // CHANGED: schedule validator
  ALL_CHAMBERS, // CHANGED: leave "all chambers"
  PATIENT_GENDERS, // CHANGED: patient model and validator
  PATIENT_AGE_MIN, // CHANGED
  PATIENT_AGE_MAX, // CHANGED
  APPOINTMENT_STATUS, // CHANGED
  APPOINTMENT_NEXT_STATUS, // CHANGED
  APPOINTMENT_REASON_MAX, // CHANGED
  PAYMENT_STATUS, // CHANGED
  APPOINTMENT_PAYMENT_STATUS, // CHANGED
  PAYMENT_HOLD_MINUTES, // CHANGED
  PRESCRIPTION_DIAGNOSIS_MAX, // CHANGED
  PRESCRIPTION_ADVICE_MAX, // CHANGED
  PRESCRIPTION_MEDICINES_MAX, // CHANGED
  MEDICAL_RECORD_TYPES, // CHANGED: medical record model and validator
  MEDICAL_RECORD_TITLE_MAX, // CHANGED
  MEDICAL_RECORD_NOTES_MAX, // CHANGED
  REVIEW_RATING_MIN, // CHANGED: review model and validator
  REVIEW_RATING_MAX, 
  REVIEW_COMMENT_MIN, 
  REVIEW_COMMENT_MAX, 
  NOTIFICATION_TYPES, // notification model and controllers
  NOTIFICATION_LIST_LIMIT, 
  FAVORITE_TYPES, //  favorite model, validator and controller
  REVIEW_TARGETS, 
  REVIEWER_ROLES, // CHANGED
    QUEUE_STATUS, // doctor Queue
  DEFAULT_CONSULT_MINUTES, 
  FOLLOW_UP_STATUS, // CHANGED: doctor Follow-ups
  EMERGENCY_REQUEST_TYPES, // CHANGED: emergency request model, validator, controllers
  EMERGENCY_REQUEST_STATUS, // CHANGED
  ACTIVE_EMERGENCY_REQUEST_STATUS, // CHANGED
  EMERGENCY_REQUEST_NEXT_STATUS, // CHANGED
  BED_HOLD_MINUTES, // CHANGED
  EMERGENCY_REQUEST_NOTE_MAX, // CHANGED
  EMERGENCY_ETA_MAX, // CHANGED
  AMBULANCE_AVG_SPEED_KMPH, // CHANGED: distance.utils
  ROAD_DISTANCE_FACTOR, // CHANGED
  TRACK_STALE_SECONDS, // CHANGED
  TRIP_PHASES, // CHANGED: emergency request model + track controller
}
