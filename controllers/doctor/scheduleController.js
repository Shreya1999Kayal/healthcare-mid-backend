const mongoose = require("mongoose")
const Chamber = require("../../models/doctor/Chamber")
const Schedule = require("../../models/doctor/Schedule")
const Leave = require("../../models/doctor/Leave")
const SpecialSchedule = require("../../models/doctor/SpecialSchedule")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ALL_CHAMBERS } = require("../../utils/constants.utils.js")
const { toMinutes, getTodayIso, getSlotPreview } = require("../../services/doctor/slotService")
const { getBookedTimes } = require("../../services/appointment/appointmentService") // CHANGED

// CHANGED: new file, same flow as chamberController

// What React gets (same names as ChamberSchedule / DoctorLeave / SpecialSchedule types)
const toScheduleData = (schedule) => ({
  chamberId: schedule.chamberId,
  days: schedule.days,
  start: schedule.start,
  end: schedule.end,
  slotMinutes: schedule.slotMinutes,
})

const toLeaveData = (leave) => ({
  id: leave._id,
  chamberId: leave.chamberId ? leave.chamberId : ALL_CHAMBERS, // null goes back as "all"
  from: leave.from,
  to: leave.to,
  reason: leave.reason,
})

const toSpecialData = (special) => ({
  id: special._id,
  chamberId: special.chamberId,
  date: special.date,
  start: special.start,
  end: special.end,
  note: special.note,
})

// Only this doctor's chamber (a wrong or another doctor's id gives null)
const findMyChamber = (req, chamberId) => {
  if (!mongoose.Types.ObjectId.isValid(chamberId)) return null
  return Chamber.findOne({ _id: chamberId, doctorId: req.doctor._id })
}

// "2026-12-10" -> "Thu" (same short names as WEEK_DAYS)
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const getWeekDay = (date) => DAY_NAMES[new Date(`${date}T00:00:00Z`).getUTCDay()]

// two time ranges overlap when each one starts before the other ends
const isOverlap = (startA, endA, startB, endB) =>
  toMinutes(startA) < toMinutes(endB) && toMinutes(startB) < toMinutes(endA)

// name shown in the error message
const getChamberLabel = (chamber) => {
  if (!chamber) return "another chamber"
  return chamber.clinicName || chamber.hospitalId?.name || "another chamber"
}

// same populate for every clash query
const CHAMBER_POPULATE = {
  path: "chamberId",
  select: "clinicName hospitalId",
  populate: { path: "hospitalId", select: "name" },
}

class ScheduleController {
  // ================= SCHEDULE + LEAVES + SPECIALS OF ONE CHAMBER =================
  getSchedule = async (req, res) => {
    const chamber = await findMyChamber(req, req.query.chamberId)
    if (!chamber) {
      return sendError(res, STATUS.NOT_FOUND, "Chamber not found.")
    }

    const today = getTodayIso()
    const schedule = await Schedule.findOne({ chamberId: chamber._id })

    // this chamber's leaves + "all chambers" leaves, past ones hidden
    const leaves = await Leave.find({
      doctorId: req.doctor._id,
      chamberId: { $in: [chamber._id, null] },
      to: { $gte: today },
    }).sort({ from: 1 })

    const specials = await SpecialSchedule.find({
      chamberId: chamber._id,
      date: { $gte: today },
    }).sort({ date: 1 })

    return sendSuccess(res, STATUS.OK, "Schedule fetched successfully.", {
      schedule: schedule ? toScheduleData(schedule) : null, // null = not set yet
      leaves: leaves.map(toLeaveData),
      specials: specials.map(toSpecialData),
    })
  }

  // ================= SAVE WEEKLY SCHEDULE (add or edit) =================
  saveSchedule = async (req, res) => {
    const chamber = await findMyChamber(req, req.params.chamberId)
    if (!chamber) {
      return sendError(res, STATUS.NOT_FOUND, "Chamber not found.")
    }

    const { start, end, slotMinutes } = req.body
    if (toMinutes(end) - toMinutes(start) < slotMinutes) {
      return sendError(res, STATUS.BAD_REQUEST, "End time must be at least one slot after the start time.")
    }

        // CHANGED: same doctor can't be in two chambers at the same time
    const { days = [] } = req.body
    const otherSchedules = await Schedule.find({
      doctorId: req.doctor._id,
      chamberId: { $ne: chamber._id },
      days: { $in: days },
    }).populate(CHAMBER_POPULATE)

    const clash = otherSchedules.find((other) => isOverlap(start, end, other.start, other.end))
    if (clash) {
      const sameDays = clash.days.filter((day) => days.includes(day)).join(", ")
      return sendError(
        res,
        STATUS.CONFLICT,
        `These hours clash with ${getChamberLabel(clash.chamberId)} (${sameDays}, ${clash.start} - ${clash.end}).`,
      )
    }

    // upsert: makes it the first time, updates it after that
    const schedule = await Schedule.findOneAndUpdate(
      { chamberId: chamber._id },
      { ...req.body, doctorId: req.doctor._id, chamberId: chamber._id },
      { new: true, upsert: true, runValidators: true },
    )

    return sendSuccess(res, STATUS.OK, "Weekly schedule saved.", { schedule: toScheduleData(schedule) })
  }

  // ================= ADD LEAVE =================
  addLeave = async (req, res) => {
    const { chamberId, from, to, reason } = req.body

    if (from < getTodayIso()) {
      return sendError(res, STATUS.BAD_REQUEST, "From date can't be in the past.")
    }
    if (to < from) {
      return sendError(res, STATUS.BAD_REQUEST, "End date can't be before the start date.")
    }

    // "all" is saved as null, one chamber must be this doctor's
    let leaveChamberId = null
    if (chamberId !== ALL_CHAMBERS) {
      const chamber = await findMyChamber(req, chamberId)
      if (!chamber) {
        return sendError(res, STATUS.NOT_FOUND, "Chamber not found.")
      }
      leaveChamberId = chamber._id
    }

    const leave = await Leave.create({
      doctorId: req.doctor._id,
      chamberId: leaveChamberId,
      from,
      to,
      reason,
    })

    return sendSuccess(res, STATUS.CREATED, "Dates blocked.", { leave: toLeaveData(leave) })
  }

  // ================= REMOVE LEAVE =================
  removeLeave = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, STATUS.NOT_FOUND, "Leave not found.")
    }

    const leave = await Leave.findOne({ _id: req.params.id, doctorId: req.doctor._id })
    if (!leave) {
      return sendError(res, STATUS.NOT_FOUND, "Leave not found.")
    }

    await leave.deleteOne()

    return sendSuccess(res, STATUS.OK, "Leave removed.", { id: leave._id })
  }

  // ================= ADD SPECIAL DAY =================
  addSpecial = async (req, res) => {
    const { chamberId, date, start, end, note } = req.body

    const chamber = await findMyChamber(req, chamberId)
    if (!chamber) {
      return sendError(res, STATUS.NOT_FOUND, "Chamber not found.")
    }

    if (date < getTodayIso()) {
      return sendError(res, STATUS.BAD_REQUEST, "Date can't be in the past.")
    }
    if (toMinutes(end) <= toMinutes(start)) {
      return sendError(res, STATUS.BAD_REQUEST, "End time must be after the start time.")
    }

    // only one special day per chamber per date
    const duplicate = await SpecialSchedule.findOne({ chamberId: chamber._id, date })
    if (duplicate) {
      return sendError(res, STATUS.CONFLICT, "This chamber already has special hours on that date.")
    }

        // CHANGED: special hours can't clash with another chamber's special hours that day
    const otherSpecials = await SpecialSchedule.find({
      doctorId: req.doctor._id,
      chamberId: { $ne: chamber._id },
      date,
    }).populate(CHAMBER_POPULATE)

    const specialClash = otherSpecials.find((other) => isOverlap(start, end, other.start, other.end))
    if (specialClash) {
      return sendError(
        res,
        STATUS.CONFLICT,
        `These hours clash with special hours at ${getChamberLabel(specialClash.chamberId)} (${specialClash.start} - ${specialClash.end}).`,
      )
    }

    // CHANGED: ...or with another chamber's weekly hours on that weekday
    const weekDay = getWeekDay(date)
    const otherWeekly = await Schedule.find({
      doctorId: req.doctor._id,
      chamberId: { $ne: chamber._id },
      days: weekDay,
    }).populate(CHAMBER_POPULATE)

    const weeklyClash = otherWeekly.find((other) => isOverlap(start, end, other.start, other.end))
    if (weeklyClash) {
      return sendError(
        res,
        STATUS.CONFLICT,
        `These hours clash with ${getChamberLabel(weeklyClash.chamberId)} on ${weekDay} (${weeklyClash.start} - ${weeklyClash.end}).`,
      )
    }

    const special = await SpecialSchedule.create({
      doctorId: req.doctor._id,
      chamberId: chamber._id,
      date,
      start,
      end,
      note,
    })

    return sendSuccess(res, STATUS.CREATED, "Special day added.", { special: toSpecialData(special) })
  }

  // ================= REMOVE SPECIAL DAY =================
  removeSpecial = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, STATUS.NOT_FOUND, "Special day not found.")
    }

    const special = await SpecialSchedule.findOne({ _id: req.params.id, doctorId: req.doctor._id })
    if (!special) {
      return sendError(res, STATUS.NOT_FOUND, "Special day not found.")
    }

    await special.deleteOne()

    return sendSuccess(res, STATUS.OK, "Special day removed.", { id: special._id })
  }

  // ================= SLOT PREVIEW FOR ONE DATE =================
  getSlots = async (req, res) => {
    const chamber = await findMyChamber(req, req.query.chamberId)
    if (!chamber) {
      return sendError(res, STATUS.NOT_FOUND, "Chamber not found.")
    }

    // no date = today
    const date = req.query.date || getTodayIso()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return sendError(res, STATUS.BAD_REQUEST, "Date must be yyyy-mm-dd.")
    }

    const schedule = await Schedule.findOne({ chamberId: chamber._id })

    const leave = await Leave.findOne({
      doctorId: req.doctor._id,
      chamberId: { $in: [chamber._id, null] },
      from: { $lte: date },
      to: { $gte: date },
    })

    const special = await SpecialSchedule.findOne({ chamberId: chamber._id, date })

    // Appointment model is empty for now, so nothing is booked yet
    const bookedTimes = await getBookedTimes(chamber._id, date) // CHANGED: real booked slots

    const preview = getSlotPreview({ chamber, schedule, leave, special, date, bookedTimes })

    return sendSuccess(res, STATUS.OK, "Slots fetched successfully.", { date, ...preview })
  }
}

module.exports = new ScheduleController()
