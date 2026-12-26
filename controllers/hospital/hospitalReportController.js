const Appointment = require("../../models/appointment/Appointment")
const EmergencyCase = require("../../models/hospital/EmergencyCase")
const HospitalBed = require("../../models/hospital/HospitalBed")
const Feedback = require("../../models/patient/Feedback")
const { sendSuccess } = require("../../utils/response.utils.js")
const {
  STATUS,
  APPOINTMENT_STATUS,
  APPOINTMENT_PAYMENT_STATUS,
  APPROVAL_STATUS,
  REVIEW_TARGETS,
  REPORT_PERIODS,
} = require("../../utils/constants.utils.js")
const {
  BED_LABELS,
  toIso,
  isInRange,
  getReportRange,
  getReportBuckets,
  getHospitalChamberAndDoctorIds,
} = require("../../services/hospital/hospitalReportService")

// CHANGED: new file - Reports and analytics from real data (replaces mock hospitalReports)
// req.hospital comes from loadHospital
class HospitalReportController {
  // KPI numbers for one period
  countNumbers = (appointments, cases) => {
    const completed = appointments.filter((item) => item.status === APPOINTMENT_STATUS.COMPLETED)
    const patientIds = completed.map((item) => item.patientId.toString())

    let revenue = 0
    for (const item of appointments) {
      if (item.paymentStatus === APPOINTMENT_PAYMENT_STATUS.PAID) revenue = revenue + item.fee
    }

    return {
      patients: new Set(patientIds).size, // different patients
      appointments: appointments.filter((item) => item.status !== APPOINTMENT_STATUS.CANCELLED).length,
      admissions: cases.filter((item) => item.admitted).length,
      emergency: cases.length,
      revenue: revenue,
    }
  }

  // ================= REPORT =================
  // ?period=week|month|year
  getHospitalReport = async (req, res) => {
    const period = REPORT_PERIODS.includes(req.query.period) ? req.query.period : "week"
    const range = getReportRange(period)
    const buckets = getReportBuckets(period)
    const hospitalId = req.hospital._id

    // 1. bookings of my doctors at my chambers (both periods in one query)
    const { chamberIds, doctorIds } = await getHospitalChamberAndDoctorIds(hospitalId)

    let appointments = []
    if (chamberIds.length > 0 && doctorIds.length > 0) {
      appointments = await Appointment.find({
        chamberId: { $in: chamberIds },
        doctorId: { $in: doctorIds },
        status: { $ne: APPOINTMENT_STATUS.PENDING_PAYMENT },
        date: { $gte: range.prevFrom, $lte: range.to },
      }).populate({ path: "doctorId", select: "userId specialisation", populate: { path: "userId", select: "name" } })
    }

    const current = appointments.filter((item) => isInRange(item.date, range.from, range.to))
    const previous = appointments.filter((item) => isInRange(item.date, range.prevFrom, range.prevTo))

    // 2. emergency cases (admitted = a ward was given)
    const caseDocs = await EmergencyCase.find({
      hospitalId: hospitalId,
      createdAt: { $gte: new Date(range.prevFrom) },
    }).select("wardId createdAt")

    const cases = caseDocs.map((item) => ({ day: toIso(item.createdAt), admitted: item.wardId !== null }))
    const currentCases = cases.filter((item) => isInRange(item.day, range.from, range.to))
    const previousCases = cases.filter((item) => isInRange(item.day, range.prevFrom, range.prevTo))

    // 3. wards right now (no history saved, so previous = 0)
    const wards = await HospitalBed.find({ hospitalId: hospitalId }).select("category total occupied")

    let totalBeds = 0
    let occupiedBeds = 0
    for (const ward of wards) {
      totalBeds = totalBeds + ward.total
      occupiedBeds = occupiedBeds + ward.occupied
    }
    const occupancy = totalBeds === 0 ? 0 : Math.round((occupiedBeds / totalBeds) * 100)

    // 4. KPIs
    const now = this.countNumbers(current, currentCases)
    const before = this.countNumbers(previous, previousCases)

    const kpis = [
      { key: "patients", label: "Patients seen", value: now.patients, previous: before.patients, format: "number" },
      { key: "appointments", label: "Appointments", value: now.appointments, previous: before.appointments, format: "number" },
      { key: "admissions", label: "Admissions", value: now.admissions, previous: before.admissions, format: "number" },
      { key: "emergency", label: "Emergency cases", value: now.emergency, previous: before.emergency, format: "number" },
      // CHANGED: null = no old bed data to compare with (was 0)
      { key: "occupancy", label: "Bed occupancy", value: occupancy, previous: null, format: "percent" },
      { key: "revenue", label: "Revenue", value: now.revenue, previous: before.revenue, format: "currency" },
    ]

    // 5. trend chart
    const trend = buckets.map((bucket) => ({
      label: bucket.label,
      appointments: current.filter(
        (item) => item.status !== APPOINTMENT_STATUS.CANCELLED && isInRange(item.date, bucket.from, bucket.to),
      ).length,
      admissions: currentCases.filter((item) => item.admitted && isInRange(item.day, bucket.from, bucket.to)).length,
    }))

    // 6. appointment outcomes (only statuses that exist)
    const appointmentOutcomes = [
      { label: "Completed", value: current.filter((item) => item.status === APPOINTMENT_STATUS.COMPLETED).length },
      { label: "Confirmed", value: current.filter((item) => item.status === APPOINTMENT_STATUS.CONFIRMED).length },
      { label: "Pending", value: current.filter((item) => item.status === APPOINTMENT_STATUS.PENDING).length },
      { label: "Cancelled", value: current.filter((item) => item.status === APPOINTMENT_STATUS.CANCELLED).length },
    ]

    // 7. patients by department (= doctor's specialisation, bookings have no department)
    const departmentCounts = {}
    for (const item of current) {
      if (item.status === APPOINTMENT_STATUS.CANCELLED) continue
      const name = item.doctorId ? item.doctorId.specialisation : "Other"
      departmentCounts[name] = (departmentCounts[name] || 0) + 1
    }
    const departments = Object.keys(departmentCounts)
      .map((name) => ({ label: name, value: departmentCounts[name] }))
      .sort((a, b) => b.value - a.value)

    // 8. bed occupancy % by ward category
    const bedTotals = {}
    for (const ward of wards) {
      if (!bedTotals[ward.category]) bedTotals[ward.category] = { total: 0, occupied: 0 }
      bedTotals[ward.category].total = bedTotals[ward.category].total + ward.total
      bedTotals[ward.category].occupied = bedTotals[ward.category].occupied + ward.occupied
    }
    const bedOccupancy = Object.keys(bedTotals).map((category) => ({
      label: BED_LABELS[category] || category,
      value: Math.round((bedTotals[category].occupied / bedTotals[category].total) * 100),
    }))

    // 9. top 5 doctors by completed visits + their approved rating
    const feedbacks = await Feedback.find({
      doctorId: { $in: doctorIds },
      targetType: REVIEW_TARGETS.DOCTOR,
      status: APPROVAL_STATUS.APPROVED,
    }).select("doctorId rating")

    const doctorRows = {}
    for (const item of current) {
      if (item.status !== APPOINTMENT_STATUS.COMPLETED || !item.doctorId) continue
      const id = item.doctorId._id.toString()
      if (!doctorRows[id]) {
        doctorRows[id] = {
          id: id,
          name: item.doctorId.userId ? item.doctorId.userId.name : "",
          department: item.doctorId.specialisation,
          patients: 0,
        }
      }
      doctorRows[id].patients = doctorRows[id].patients + 1
    }

    const topDoctors = Object.values(doctorRows)
      .sort((a, b) => b.patients - a.patients)
      .slice(0, 5)
      .map((row) => {
        const ratings = feedbacks.filter((item) => item.doctorId.toString() === row.id).map((item) => item.rating)
        const total = ratings.reduce((sum, rating) => sum + rating, 0)
        const rating = ratings.length === 0 ? 0 : Math.round((total / ratings.length) * 10) / 10
        return { name: row.name, department: row.department, patients: row.patients, rating: rating }
      })

    return sendSuccess(res, STATUS.OK, "Report fetched successfully.", {
      report: { kpis, trend, departments, appointmentOutcomes, bedOccupancy, topDoctors },
    })
  }
}

module.exports = new HospitalReportController()
