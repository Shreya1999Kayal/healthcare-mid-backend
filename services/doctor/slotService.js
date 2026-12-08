// CHANGED: new file, same slot logic as React doctorSchedule.helper (so both give the same slots)

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

// "09:30" -> 570
const toMinutes = (time) => {
  const [hours, minutes] = time.split(":").map(Number)
  return hours * 60 + minutes
}

// 570 -> "9:30 AM" (same text React shows)
const formatMinutes = (total) => {
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  const hour = hours % 12 || 12
  return `${hour}:${String(minutes).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`
}

const formatTimeRange = (start, end) => `${formatMinutes(toMinutes(start))} - ${formatMinutes(toMinutes(end))}`

// "2026-12-03" -> "Thu" (UTC so the server's timezone doesn't change the day)
const getWeekDay = (iso) => dayNames[new Date(`${iso}T00:00:00Z`).getUTCDay()]

// Today as "yyyy-mm-dd" in India time (Render server runs in UTC)
const getTodayIso = () => {
  const india = new Date(Date.now() + 330 * 60 * 1000) // UTC + 5:30
  const year = india.getUTCFullYear()
  const month = String(india.getUTCMonth() + 1).padStart(2, "0")
  const day = String(india.getUTCDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

// Start time of every slot that fully fits before the end time
const buildSlots = (start, end, slotMinutes) => {
  const slots = []
  for (let time = toMinutes(start); time + slotMinutes <= toMinutes(end); time += slotMinutes) {
    slots.push(formatMinutes(time))
  }
  return slots
}

// Order: paused -> leave -> special -> weekly days (same as React getSlotPreview)
// bookedTimes = ["9:30 AM", ...] from appointments (empty until Appointment is built)
const getSlotPreview = ({ chamber, schedule, leave, special, date, bookedTimes }) => {
  if (!chamber.available) {
    return { status: "paused", label: "Not taking bookings", hours: "", slots: [] }
  }

  if (leave) {
    return { status: "leave", label: `On leave: ${leave.reason}`, hours: "", slots: [] }
  }

  if (!schedule) {
    return { status: "closed", label: "Weekly schedule not set", hours: "", slots: [] }
  }

  const hours = special || (schedule.days.includes(getWeekDay(date)) ? schedule : null)
  if (!hours) {
    return { status: "closed", label: "No chamber on this day", hours: "", slots: [] }
  }

  return {
    status: "open",
    label: special ? `Special hours: ${special.note}` : "Regular hours",
    hours: formatTimeRange(hours.start, hours.end),
    slots: buildSlots(hours.start, hours.end, schedule.slotMinutes).map((time) => ({
      time,
      booked: bookedTimes.includes(time),
    })),
  }
}

module.exports = { toMinutes, getTodayIso, getSlotPreview }
