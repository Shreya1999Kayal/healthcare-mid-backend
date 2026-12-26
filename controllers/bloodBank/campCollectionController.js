const mongoose = require("mongoose")
const CampCollection = require("../../models/bloodBank/CampCollection")
const BloodCamp = require("../../models/bloodBank/BloodCamp")
const CampRegistration = require("../../models/bloodBank/CampRegistration") // CHANGED
const BloodBank = require("../../models/bloodBank/BloodBank")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { createNotification } = require("../../services/common/notificationService")
const { getOrCreateInventory, getGroupRow } = require("../../services/blood/bloodInventoryService")
const { isUsableBank } = require("../../utils/bloodCamp.utils.js")
const {
  saveCampCollection,
  saveEndedCampCollections,
  populateCollection,
  toCollectionData,
} = require("../../services/blood/campCollectionService")
const { STATUS, ROLES, BLOOD_GROUPS, COLLECTION_STATUS, CAMP_REG_STATUS, NOTIFICATION_TYPES } = require("../../utils/constants.utils.js")

// CHANGED: camp Collections (camp side) + Camp handovers (blood bank side)
class CampCollectionController {
  // bad id -> null (404), not a crash
  isValidId = (id) => mongoose.Types.ObjectId.isValid(id)

  // only this organiser's collection
  findMyCollection = async (req) => {
    if (!this.isValidId(req.params.collectionId)) return null
    return CampCollection.findOne({ _id: req.params.collectionId, campId: req.bloodBank._id })
  }

  sendCollection = async (res, message, collection) => {
    const full = await populateCollection(CampCollection.findById(collection._id))
    return sendSuccess(res, STATUS.OK, message, { collection: toCollectionData(full) })
  }

  // tell a blood bank / camp login (BloodBank record -> its userId)
  notifyRecord = async (recordId, role, message, link) => {
    const record = await BloodBank.findById(recordId)
    if (!record) return
    await createNotification({ userId: record.userId, role, type: NOTIFICATION_TYPES.BLOOD, message, link })
  }

  // ================= CAMP: GET ALL MY COLLECTIONS =================
  getCollections = async (req, res) => {
    try {
      await saveEndedCampCollections(req.bloodBank._id) // camps that ended since last time get saved now

      const list = await populateCollection(CampCollection.find({ campId: req.bloodBank._id })).sort({ createdAt: -1 })

      // CHANGED: donors still "registered" / "attended" -> warning before hand over
      const unmarked = await CampRegistration.find({
        campId: req.bloodBank._id,
        status: { $in: [CAMP_REG_STATUS.REGISTERED, CAMP_REG_STATUS.ATTENDED] },
      }).select("bloodCampId")

      const collections = list.map((item) => ({
        ...toCollectionData(item),
        unmarkedDonors: unmarked.filter(
          (reg) => item.bloodCampId && String(reg.bloodCampId) === String(item.bloodCampId._id),
        ).length, // CHANGED
      }))

      const counts = { all: collections.length }
      const statuses = Object.values(COLLECTION_STATUS)
      for (let i = 0; i < statuses.length; i++) {
        counts[statuses[i]] = collections.filter((item) => item.status === statuses[i]).length
      }

      return sendSuccess(res, STATUS.OK, "Collections fetched successfully.", { collections, counts })
    } catch (error) {
      console.log("Error in getCollections - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load collections.")
    }
  }

  // ================= CAMP: RECOUNT FROM DONORS =================
  recountCollection = async (req, res) => {
    try {
      const collection = await this.findMyCollection(req)
      if (!collection) return sendError(res, STATUS.NOT_FOUND, "Collection not found.")

      if (collection.status === COLLECTION_STATUS.HANDED_OVER || collection.status === COLLECTION_STATUS.ACCEPTED) {
        return sendError(res, STATUS.BAD_REQUEST, "Collection is locked after hand over.")
      }

      const camp = await BloodCamp.findById(collection.bloodCampId)
      if (!camp) return sendError(res, STATUS.NOT_FOUND, "Camp not found.")

      const updated = await saveCampCollection(camp)
      return this.sendCollection(res, "Units recounted.", updated)
    } catch (error) {
      console.log("Error in recountCollection - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not recount units.")
    }
  }

  // ================= CAMP: HAND OVER TO PARTNER BANK =================
  handOverToBank = async (req, res) => {
    try {
      const collection = await this.findMyCollection(req)
      if (!collection) return sendError(res, STATUS.NOT_FOUND, "Collection not found.")

      if (collection.status !== COLLECTION_STATUS.SAVED && collection.status !== COLLECTION_STATUS.REJECTED) {
        return sendError(res, STATUS.BAD_REQUEST, "Already handed over.")
      }

      // CHANGED: count again just before handing over, so the bank gets the latest units
      const camp = await BloodCamp.findById(collection.bloodCampId)
      if (!camp) return sendError(res, STATUS.NOT_FOUND, "Camp not found.")
      const latest = await saveCampCollection(camp)

      if (latest.totalUnits <= 0) {
        return sendError(res, STATUS.BAD_REQUEST, "No units to hand over. Mark donors as donated first.")
      }

      const bank = await BloodBank.findById(latest.bankId)
      const usable = await isUsableBank(bank)
      if (!usable) return sendError(res, STATUS.BAD_REQUEST, "Partner bank is not verified or active.")

      latest.status = COLLECTION_STATUS.HANDED_OVER
      latest.handedOverAt = new Date()
      latest.rejectReason = ""
      await latest.save()

      await this.notifyRecord(
        latest.bankId,
        ROLES.BLOOD_BANK,
        `${req.bloodBank.bankName} handed over ${latest.totalUnits} unit(s) from "${camp.title}".`,
        "requests",
      )

      return this.sendCollection(res, "Handed over to the bank.", latest)
    } catch (error) {
      console.log("Error in handOverToBank - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not hand over.")
    }
  }

  // ================= BANK: HANDOVERS WAITING FOR ME =================
  getHandovers = async (req, res) => {
    try {
      const list = await populateCollection(
        CampCollection.find({ bankId: req.bloodBank._id, status: COLLECTION_STATUS.HANDED_OVER }),
      ).sort({ handedOverAt: -1 })

      const handovers = list.map((item) => toCollectionData(item))
      return sendSuccess(res, STATUS.OK, "Camp handovers fetched successfully.", { handovers })
    } catch (error) {
      console.log("Error in getHandovers - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not load camp handovers.")
    }
  }

  // ================= BANK: ACCEPT -> INVENTORY GOES UP =================
  acceptHandover = async (req, res) => {
    try {
      if (!this.isValidId(req.params.collectionId)) return sendError(res, STATUS.NOT_FOUND, "Handover not found.")

      // status check + update in one query, so the same collection can't be added twice
      const collection = await CampCollection.findOneAndUpdate(
        { _id: req.params.collectionId, bankId: req.bloodBank._id, status: COLLECTION_STATUS.HANDED_OVER },
        { status: COLLECTION_STATUS.ACCEPTED, acceptedAt: new Date() },
        { new: true },
      )
      if (!collection) return sendError(res, STATUS.BAD_REQUEST, "Handover not found or already processed.")

      // add units to this bank's inventory, group by group
      const inventory = await getOrCreateInventory(req.user)
      for (let i = 0; i < BLOOD_GROUPS.length; i++) {
        const group = BLOOD_GROUPS[i]
        const count = collection.units[group] || 0
        const row = getGroupRow(inventory, group)
        if (count > 0 && row) row.totalUnits = row.totalUnits + count
      }
      await inventory.save()

      const camp = await BloodCamp.findById(collection.bloodCampId)
      await this.notifyRecord(
        collection.campId,
        ROLES.CAMP,
        `${req.bloodBank.bankName} accepted ${collection.totalUnits} unit(s) from "${camp ? camp.title : "your camp"}".`,
        "collections",
      )

      return this.sendCollection(res, "Accepted. Units added to your inventory.", collection)
    } catch (error) {
      console.log("Error in acceptHandover - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not accept the handover.")
    }
  }

  // ================= BANK: REJECT WITH REASON =================
  rejectHandover = async (req, res) => {
    try {
      if (!this.isValidId(req.params.collectionId)) return sendError(res, STATUS.NOT_FOUND, "Handover not found.")

      const collection = await CampCollection.findOneAndUpdate(
        { _id: req.params.collectionId, bankId: req.bloodBank._id, status: COLLECTION_STATUS.HANDED_OVER },
        { status: COLLECTION_STATUS.REJECTED, rejectReason: req.body.reason },
        { new: true },
      )
      if (!collection) return sendError(res, STATUS.BAD_REQUEST, "Handover not found or already processed.")

      const camp = await BloodCamp.findById(collection.bloodCampId)
      await this.notifyRecord(
        collection.campId,
        ROLES.CAMP,
        `${req.bloodBank.bankName} rejected the units from "${camp ? camp.title : "your camp"}": ${req.body.reason}`,
        "collections",
      )

      return this.sendCollection(res, "Handover rejected. The camp can see your reason.", collection)
    } catch (error) {
      console.log("Error in rejectHandover - ", error)
      return sendError(res, STATUS.SERVER_ERROR, "Could not reject the handover.")
    }
  }
}

module.exports = new CampCollectionController()
