const PatientBloodTarget = require("../../models/blood/PatientBloodTarget")
const CampRegistration = require("../../models/bloodBank/CampRegistration")
const { BLOOD_TARGET_TYPES, BLOOD_TARGET_STATUS, CAMP_DONOR_TYPES, CAMP_REG_STATUS } =
  require("../../utils/constants.utils.js")
const { DONOR_RULES } = require("../../utils/constants.utils.js") // CHANGED
const { addDays } = require("../../utils/donorEligibility.utils.js") // CHANGED

const toIndiaDate = (value) => {
  if (!value) return ""
  return new Date(new Date(value).getTime() + 330 * 60 * 1000).toISOString().slice(0, 10)
}

const getDonorDonationRecords = async (donorUserId, donor) => {
  const [patientTargets, campRegistrations] = await Promise.all([
    PatientBloodTarget.find({
      targetUserId: donorUserId,
      targetType: BLOOD_TARGET_TYPES.DONOR,
      status: BLOOD_TARGET_STATUS.DONATED,
    })
      .select("requestId units donatedAt createdAt")
      .populate("requestId", "hospitalName")
      .lean(),

    CampRegistration.find({
      donorUserId,
      donorType: CAMP_DONOR_TYPES.SEVA,
      status: CAMP_REG_STATUS.DONATED,
    })
      .select("bloodCampId unitsDonated donatedAt createdAt")
      .populate("bloodCampId", "title date city venue")
      .lean(),
  ])

  const patientRecords = patientTargets
    .filter((target) => target.requestId)
    .map((target) => ({
      id: "patient-" + String(target._id),
      source: "patient",
      donatedOn: toIndiaDate(target.donatedAt || target.createdAt),
      place: target.requestId.hospitalName || "Patient blood request",
      units: target.units,
    }))

  const campRecords = campRegistrations
    .filter((registration) => registration.bloodCampId)
    .map((registration) => {
      const camp = registration.bloodCampId
      const location = [camp.venue, camp.city].filter(Boolean).join(", ")
      return {
        id: "camp-" + String(registration._id),
        source: "camp",
        donatedOn: camp.date || toIndiaDate(registration.donatedAt || registration.createdAt),
        place: [camp.title, location].filter(Boolean).join(" · "),
        units: registration.unitsDonated,
      }
    })

  const records = [...patientRecords, ...campRecords]
    .filter((record) => record.donatedOn)
    .sort((first, second) => second.donatedOn.localeCompare(first.donatedOn))

  const lastDonationDate = [donor.lastDonationDate, ...records.map((record) => record.donatedOn)]
    .filter(Boolean)
    .sort()
    .at(-1) || ""

  return { records, lastDonationDate }
}

// CHANGED: "" = ok, otherwise the date of a donation less than 90 days before OR after this date
const getNearbyDonationDate = async (donorUserId, donor, date) => {
  const { records, lastDonationDate } = await getDonorDonationRecords(donorUserId, donor)
  const dates = records.map((record) => record.donatedOn)
  if (lastDonationDate) dates.push(lastDonationDate)

  const nearby = dates.find(
    (item) => item < addDays(date, DONOR_RULES.GAP_DAYS) && date < addDays(item, DONOR_RULES.GAP_DAYS),
  )
  return nearby || ""
}

module.exports = { getDonorDonationRecords, getNearbyDonationDate } // CHANGED
