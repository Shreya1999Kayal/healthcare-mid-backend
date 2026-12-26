const BloodCamp = require("../../models/bloodBank/BloodCamp")
const CampRegistration = require("../../models/bloodBank/CampRegistration")
const CampCollection = require("../../models/bloodBank/CampCollection")
const Donor = require("../../models/donor/Donor")
const { getTodayDate } = require("../../utils/bloodCamp.utils.js")
const {
  BLOOD_GROUPS,
  CAMP_STATUS,
  CAMP_DONOR_TYPES,
  CAMP_REG_STATUS,
  COLLECTION_STATUS,
} = require("../../utils/constants.utils.js")

// CHANGED: camp Collections - shared by the camp side and the blood bank side

// current time in India as "HH:mm" (same +5:30 idea as getTodayDate)
const getNowTime = () => {
  const indiaNow = new Date(Date.now() + 330 * 60 * 1000)
  return indiaNow.toISOString().slice(11, 16)
}

// a camp has ended = past day, or today and its end time has passed
const hasCampEnded = (camp, today, nowTime) => {
  if (camp.date < today) return true
  if (camp.date === today && camp.endTime <= nowTime) return true
  return false
}

// units by blood group from the Donors section (only "donated" rows count)
const countCampUnits = async (bloodCampId) => {
  const donatedList = await CampRegistration.find({ bloodCampId, status: CAMP_REG_STATUS.DONATED })

  // seva donors keep their blood group in the Donor record
  const userIds = donatedList.filter((reg) => reg.donorUserId).map((reg) => reg.donorUserId)
  const donors = await Donor.find({ userId: { $in: userIds } }).select("userId bloodGroup")

  const units = {}
  for (let i = 0; i < BLOOD_GROUPS.length; i++) {
    units[BLOOD_GROUPS[i]] = 0
  }

  let totalUnits = 0
  for (let i = 0; i < donatedList.length; i++) {
    const reg = donatedList[i]
    let group = ""
    if (reg.donorType === CAMP_DONOR_TYPES.SEVA) {
      const donor = donors.find((item) => String(item.userId) === String(reg.donorUserId))
      group = donor ? donor.bloodGroup : ""
    } else {
      group = reg.outsider.bloodGroup
    }

    const count = reg.unitsDonated || 1 // organiser saves 1 or 2 units when marking "donated"
    if (units[group] !== undefined) {
      units[group] = units[group] + count
      totalUnits = totalUnits + count
    }
  }

  return { units, totalUnits }
}

// create the collection, or update it only while it is still saved / rejected (locked after hand over)
const saveCampCollection = async (camp) => {
  const { units, totalUnits } = await countCampUnits(camp._id)

  let collection = await CampCollection.findOne({ bloodCampId: camp._id })
  if (!collection) {
    collection = await CampCollection.create({
      bloodCampId: camp._id,
      campId: camp.campId,
      bankId: camp.partnerBankId,
      units,
      totalUnits,
    })
    return collection
  }

  if (collection.status === COLLECTION_STATUS.SAVED || collection.status === COLLECTION_STATUS.REJECTED) {
    collection.units = units
    collection.totalUnits = totalUnits
    collection.bankId = camp.partnerBankId // partner may have been changed before the camp
    await collection.save()
  }

  return collection
}

// "Saved for each camp when it ends": every ended, not cancelled camp of this organiser
// that has no collection yet gets one (runs when the organiser opens Collections)
const saveEndedCampCollections = async (organiserId) => {
  const today = getTodayDate()
  const nowTime = getNowTime()

  const camps = await BloodCamp.find({ campId: organiserId, status: { $ne: CAMP_STATUS.CANCELLED } })
  const saved = await CampCollection.find({ campId: organiserId }).select("bloodCampId")

  for (let i = 0; i < camps.length; i++) {
    const camp = camps[i]
    const already = saved.find((item) => String(item.bloodCampId) === String(camp._id))
    if (!already && hasCampEnded(camp, today, nowTime)) {
      await saveCampCollection(camp)
    }
  }
}

// CHANGED: camps already handed over / accepted -> their donors and units can't change
const getLockedCampIds = async (bloodCampIds) => {
  const list = await CampCollection.find({
    bloodCampId: { $in: bloodCampIds },
    status: { $in: [COLLECTION_STATUS.HANDED_OVER, COLLECTION_STATUS.ACCEPTED] },
  }).select("bloodCampId")
  return list.map((item) => String(item.bloodCampId))
}

// CHANGED: one camp
const isCampLocked = async (bloodCampId) => {
  const lockedIds = await getLockedCampIds([bloodCampId])
  return lockedIds.length > 0
}

// CHANGED: a donor was marked / corrected -> recount the collection if this camp already has one
const refreshCampCollection = async (camp) => {
  const exists = await CampCollection.findOne({ bloodCampId: camp._id })
  if (exists) await saveCampCollection(camp)
}

// CHANGED: "Collected" on the camp cards -> { campEventId: units }
const getUnitsByCamp = async (organiserId) => {
  const list = await CampRegistration.find({ campId: organiserId, status: CAMP_REG_STATUS.DONATED })
  const unitsByCamp = {}
  for (const reg of list) {
    const key = String(reg.bloodCampId)
    unitsByCamp[key] = (unitsByCamp[key] || 0) + (reg.unitsDonated || 1)
  }
  return unitsByCamp
}

// every list reads the same populated fields
const populateCollection = (query) => {
  return query
    .populate("bloodCampId", "title date venue city")
    .populate("bankId", "bankName city")
    .populate("campId", "bankName city")
}

// What React gets (CampCollection type)
const toCollectionData = (collection) => {
  const camp = collection.bloodCampId
  const bank = collection.bankId
  const organiser = collection.campId
  return {
    id: String(collection._id),
    campTitle: camp ? camp.title : "",
    campDate: camp ? camp.date : "",
    venue: camp ? `${camp.venue}, ${camp.city}` : "",
    bankName: bank ? bank.bankName : "",
    organiserName: organiser ? organiser.bankName : "",
    units: collection.units,
    totalUnits: collection.totalUnits,
    status: collection.status,
    handedOverAt: collection.handedOverAt,
    acceptedAt: collection.acceptedAt,
    rejectReason: collection.rejectReason,
  }
}

module.exports = {
  countCampUnits,
  getLockedCampIds, // CHANGED
  isCampLocked, // CHANGED
  refreshCampCollection, // CHANGED
  getUnitsByCamp, // CHANGED
  saveCampCollection,
  saveEndedCampCollections,
  populateCollection,
  toCollectionData,
}
