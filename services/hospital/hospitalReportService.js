const Chamber = require("../../models/doctor/Chamber")
const HospitalDoctor = require("../../models/hospital/HospitalDoctor")
const { CHAMBER_TYPES } = require("../../utils/constants.utils.js")

// CHANGED: new file - date helpers + shared ids for hospital Reports

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

// same labels as bedCategoryLabels in React
const BED_LABELS = {
  general: "General ward",
  "semi-private": "Semi-private",
  private: "Private room",
  icu: "ICU",
  nicu: "NICU",
  emergency: "Emergency",
}

// Date -> "2026-12-09" (same format as Appointment.date)
const toIso = (date) => {
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

// today + 3 days, today - 6 days ...
const addDays = (date, days) => {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + days)
  return copy
}

// "2026-12-05" is between "2026-12-01" and "2026-12-31"
const isInRange = (iso, from, to) => iso >= from && iso <= to

// this period + the period just before it (for the % change)
const getReportRange = (period) => {
  const today = new Date()
  const year = today.getFullYear()
  const month = today.getMonth()

  if (period === "month") {
    return {
      from: toIso(new Date(year, month, 1)),
      to: toIso(new Date(year, month + 1, 0)), // last day of this month
      prevFrom: toIso(new Date(year, month - 1, 1)),
      prevTo: toIso(new Date(year, month, 0)), // last day of last month
    }
  }

  if (period === "year") {
    return {
      from: toIso(new Date(year, month - 5, 1)),
      to: toIso(new Date(year, month + 1, 0)),
      prevFrom: toIso(new Date(year, month - 11, 1)),
      prevTo: toIso(new Date(year, month - 5, 0)),
    }
  }

  // week = last 7 days
  return {
    from: toIso(addDays(today, -6)),
    to: toIso(today),
    prevFrom: toIso(addDays(today, -13)),
    prevTo: toIso(addDays(today, -7)),
  }
}

// points of the trend chart: 7 days / weeks of this month / 6 months
const getReportBuckets = (period) => {
  const today = new Date()
  const buckets = []

  if (period === "month") {
    const year = today.getFullYear()
    const month = today.getMonth()
    const lastDay = new Date(year, month + 1, 0).getDate()

    for (let start = 1; start <= lastDay; start = start + 7) {
      const end = Math.min(start + 6, lastDay)
      buckets.push({
        label: `Week ${buckets.length + 1}`,
        from: toIso(new Date(year, month, start)),
        to: toIso(new Date(year, month, end)),
      })
    }
    return buckets
  }

  if (period === "year") {
    for (let back = 5; back >= 0; back--) {
      const first = new Date(today.getFullYear(), today.getMonth() - back, 1)
      const last = new Date(today.getFullYear(), today.getMonth() - back + 1, 0)
      buckets.push({ label: MONTHS[first.getMonth()], from: toIso(first), to: toIso(last) })
    }
    return buckets
  }

  for (let back = 6; back >= 0; back--) {
    const day = addDays(today, -back)
    buckets.push({ label: DAYS[day.getDay()], from: toIso(day), to: toIso(day) })
  }
  return buckets
}

// CHANGED: same steps 1 + 2 as hospitalAppointmentController (chambers + doctors of this hospital)
const getHospitalChamberAndDoctorIds = async (hospitalId) => {
  const chambers = await Chamber.find({ hospitalId: hospitalId, chamberType: CHAMBER_TYPES.HOSPITAL }).select("_id")
  const links = await HospitalDoctor.find({ hospitalId: hospitalId }).select("doctorId")

  return {
    chamberIds: chambers.map((chamber) => chamber._id),
    doctorIds: links.map((link) => link.doctorId),
  }
}

module.exports = {
  BED_LABELS,
  toIso,
  isInRange,
  getReportRange,
  getReportBuckets,
  getHospitalChamberAndDoctorIds,
}
