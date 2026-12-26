const BloodCamp = require("../../models/bloodBank/BloodCamp")
const BloodBank = require("../../models/bloodBank/BloodBank")
const CampRegistration = require("../../models/bloodBank/CampRegistration") // CHANGED
const Donor = require("../../models/donor/Donor")
const User = require("../../models/user/User")
const { createNotification } = require("../common/notificationService")
const { getLockedCampIds } = require("./campCollectionService") // CHANGED
const { getTodayDate, getCampView } = require("../../utils/bloodCamp.utils.js")
const {
  ROLES,
  APPROVAL_STATUS,
  CAMP_STATUS,
  CAMP_DONOR_TYPES,
  CAMP_REG_STATUS, // CHANGED
  NOTIFICATION_TYPES,
} = require("../../utils/constants.utils.js")

// CHANGED: shared by the camp side and the donor side

// BloodCamp.registrations: +1 when someone becomes "registered", -1 when removed
const changeRegistrations = async (bloodCampId, by) => {
  await BloodCamp.updateOne({ _id: bloodCampId }, { $inc: { registrations: by } })
}

// every list/row reads the same populated fields
const populateRegistration = (query) => {
  return query.populate("bloodCampId", "title date status city venue address").populate("donorUserId", "name phone city")
}

// What React gets (CampDonorRow) - seva details come from the Donor record
const toRegistrationRows = async (list) => {
  const userIds = list.filter((reg) => reg.donorUserId).map((reg) => reg.donorUserId._id)
  const donors = await Donor.find({ userId: { $in: userIds } })
  const today = getTodayDate()

  // CHANGED: camps whose units are already handed over
  const campIds = list.filter((reg) => reg.bloodCampId).map((reg) => reg.bloodCampId._id)
  const lockedIds = await getLockedCampIds(campIds)

  return list.map((reg) => {
    const camp = reg.bloodCampId
    const user = reg.donorUserId
    const isSeva = reg.donorType === CAMP_DONOR_TYPES.SEVA
    const donor = isSeva && user ? donors.find((item) => String(item.userId) === String(user._id)) : null

    return {
      id: String(reg._id),
      bloodCampId: camp ? String(camp._id) : "",
      campTitle: camp ? camp.title : "",
      campDate: camp ? camp.date : "",
      campCity: camp ? camp.city : "",
      campVenue: camp ? camp.venue : "",
      campAddress: camp ? camp.address : "",
      campView: camp ? getCampView(camp.date, today) : "past",
      campCancelled: camp ? camp.status === CAMP_STATUS.CANCELLED : false,
      donorType: reg.donorType,
      source: reg.source,
      status: reg.status,
      name: isSeva ? (donor ? donor.fullName : user ? user.name : "Seva donor") : reg.outsider.name,
      phone: isSeva ? (user ? user.phone : "") : reg.outsider.phone,
      bloodGroup: isSeva ? (donor ? donor.bloodGroup : "") : reg.outsider.bloodGroup,
      city: isSeva ? (donor ? donor.city : user ? user.city : "") : "",
      gender: isSeva ? (donor ? donor.gender : "") : reg.outsider.gender,
      totalDonations: donor ? donor.totalDonations : null, // null = outsider -> "—"
      lastDonationDate: donor ? donor.lastDonationDate : "",
      deferReason: reg.deferReason,
      unitsDonated: reg.unitsDonated,
      collectionLocked: camp ? lockedIds.includes(String(camp._id)) : false, // CHANGED
    }
  })
}

// only camps of an approved, active organiser are open to donors
const isApprovedOrganiser = async (campId) => {
  const bank = await BloodBank.findById(campId)
  if (!bank) return false
  const owner = await User.findOne({
    _id: bank.userId,
    role: ROLES.CAMP,
    approvalStatus: APPROVAL_STATUS.APPROVED,
    isActive: true,
    isDeleted: false,
  })
  return Boolean(owner)
}

// tell the organiser (Donors section)
const notifyCampOrganiser = async (camp, message) => {
  const bank = await BloodBank.findById(camp.campId)
  if (!bank) return
  await createNotification({
    userId: bank.userId,
    role: ROLES.CAMP,
    type: NOTIFICATION_TYPES.BLOOD,
    message,
    link: "donors",
  })
}

// CHANGED: camp cancelled / moved -> tell every donor who may still come
// returns the message for the organiser (outsiders have no Seva account, so they must be called)
const notifyCampDonors = async (camp, message) => {
  const list = await CampRegistration.find({
    bloodCampId: camp._id,
    status: { $in: [CAMP_REG_STATUS.INVITED, CAMP_REG_STATUS.REGISTERED, CAMP_REG_STATUS.ATTENDED] },
  })
  const sevaDonors = list.filter((reg) => reg.donorUserId)
  const outsiders = list.length - sevaDonors.length

  await Promise.all(
    sevaDonors.map((reg) =>
      createNotification({
        userId: reg.donorUserId,
        role: ROLES.DONOR,
        type: NOTIFICATION_TYPES.BLOOD,
        message: message.slice(0, 300), // Notification.message allows 300 characters
        link: "camp-invites",
      }),
    ),
  )

  let result = ""
  if (sevaDonors.length > 0) result += ` ${sevaDonors.length} donor(s) notified.`
  if (outsiders > 0) result += ` Please call ${outsiders} outsider donor(s).`
  return result
}

module.exports = {
  notifyCampDonors, // CHANGED
  changeRegistrations,
  populateRegistration,
  toRegistrationRows,
  isApprovedOrganiser,
  notifyCampOrganiser,
}
