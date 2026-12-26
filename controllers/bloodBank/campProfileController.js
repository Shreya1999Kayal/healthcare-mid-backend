const BloodBank = require("../../models/bloodBank/BloodBank")
const User = require("../../models/user/User")
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, APPROVAL_STATUS, NOTIFICATION_TYPES } = require("../../utils/constants.utils.js") // CHANGED: + NOTIFICATION_TYPES
const { createNotification } = require("../../services/common/notificationService") // CHANGED
const { isUsableBank } = require("../../utils/bloodCamp.utils.js") // CHANGED: shared helper

// CHANGED: isUsableBank moved to utils/bloodCamp.utils.js (shared with bloodCampController)

// CHANGED: same shape as CampProfile in React (publicId stays on the backend)
const getCampProfileData = (camp, partner) => {
  return {
    bankName: camp.bankName,
    bankType: camp.bankType,
    linkedHospital: camp.linkedHospital,
    medicalOfficer: camp.medicalOfficer, // organiser name
    officerRegNo: camp.officerRegNo, // organiser registration no
    phone: camp.phone,
    email: camp.email,
    city: camp.city,
    address: camp.address,
    about: camp.about,
    partnerBankId: partner ? String(partner._id) : "",
    partnerBank: partner
      ? { id: String(partner._id), bankName: partner.bankName, city: partner.city, phone: partner.phone }
      : null,
    photoUrl: camp.profilePhoto?.url || "",
  }
}

class CampProfileController {
  // one reply for get + update; a bank that was deactivated later shows as "no partner"
  sendProfile = async (res, message, camp) => {
    const partner = camp.partnerBankId ? await BloodBank.findById(camp.partnerBankId) : null
    const usable = await isUsableBank(partner)

    return sendSuccess(res, STATUS.OK, message, {
      profile: getCampProfileData(camp, usable ? partner : null),
    })
  }

  // ================= GET PROFILE =================
  getProfile = async (req, res) => {
    return this.sendProfile(res, "Profile fetched successfully.", req.bloodBank) // req.bloodBank from loadBloodBank
  }

  // ================= PARTNER BANK LIST (verified Seva blood banks only) =================
  getPartnerBanks = async (req, res) => {
    const owners = await User.find({
      role: ROLES.BLOOD_BANK,
      approvalStatus: APPROVAL_STATUS.APPROVED,
      isActive: true,
    }).select("_id")

    const ownerIds = owners.map((owner) => owner._id)
    const banks = await BloodBank.find({ userId: { $in: ownerIds } })
      .select("bankName city phone")
      .sort({ bankName: 1 })

    const partnerBanks = banks.map((bank) => ({
      id: String(bank._id),
      bankName: bank.bankName,
      city: bank.city,
      phone: bank.phone,
    }))

    return sendSuccess(res, STATUS.OK, "Partner blood banks fetched successfully.", { partnerBanks })
  }

  // ================= UPDATE PROFILE =================
  updateProfile = async (req, res) => {
    const camp = req.bloodBank
    const { partnerBankId, ...details } = req.body // only fields allowed by campProfileSchema

    // the chosen bank must still be verified
    if (partnerBankId) {
      const partner = await BloodBank.findById(partnerBankId)
      const usable = await isUsableBank(partner)
      if (!usable) {
        return sendError(res, STATUS.BAD_REQUEST, "Choose a verified Seva blood bank.")
      }
    }

    camp.set(details)
    camp.partnerBankId = partnerBankId || null // "" -> no partner
    await camp.save()

    // CHANGED: profile updated -> notify the organiser (React section is "campProfile")
    await createNotification({
      userId: req.user._id,
      role: ROLES.CAMP,
      type: NOTIFICATION_TYPES.SYSTEM,
      message: "Your camp profile was updated.",
      link: "campProfile",
    })

    return this.sendProfile(res, "Profile updated successfully.", camp)
  }
}

module.exports = new CampProfileController()
