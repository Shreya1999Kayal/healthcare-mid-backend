const Chamber = require("../../models/doctor/Chamber")
const Hospital = require("../../models/hospital/Hospital")
const User = require("../../models/user/User")
const Schedule = require("../../models/doctor/Schedule") // CHANGED
const Leave = require("../../models/doctor/Leave") // CHANGED
const SpecialSchedule = require("../../models/doctor/SpecialSchedule") // CHANGED
const { sendSuccess, sendError } = require("../../utils/response.utils.js")
const { STATUS, ROLES, APPROVAL_STATUS, CHAMBER_TYPES } = require("../../utils/constants.utils.js")

// CHANGED: new file, same flow as staffController

// Hospital fields React needs on the card
const HOSPITAL_FIELDS = { path: "hospitalId", select: "hospitalName address city pincode phone" }

// What React gets for one chamber (hospital type reads from the hospital)
const toChamberData = (chamber) => {
  const isHospital = chamber.chamberType === CHAMBER_TYPES.HOSPITAL
  const hospital = chamber.hospitalId // populated hospital, or null

  if (isHospital) {
    return {
      id: chamber._id,
      chamberType: chamber.chamberType,
      hospitalId: hospital ? hospital._id : null,
      name: hospital ? hospital.hospitalName : "Hospital removed",
      address: hospital ? hospital.address : "",
      city: hospital ? hospital.city : "",
      pincode: hospital ? hospital.pincode : "",
      phone: hospital ? hospital.phone : "",
      room: chamber.room,
      fee: chamber.fee,
      available: chamber.available,
    }
  }

  return {
    id: chamber._id,
    chamberType: chamber.chamberType,
    hospitalId: null,
    name: chamber.clinicName,
    address: chamber.address,
    city: chamber.city,
    pincode: chamber.pincode,
    phone: chamber.phone,
    room: chamber.room,
    fee: chamber.fee,
    available: chamber.available,
  }
}

// Only this doctor's chamber (another doctor's id gives "not found")
const findMyChamber = (req) =>
  Chamber.findOne({ _id: req.params.id, doctorId: req.doctor._id }).populate(HOSPITAL_FIELDS)

// Hospital must exist, be approved by admin and be active
const findApprovedHospital = async (hospitalId) => {
  const hospital = await Hospital.findById(hospitalId)
  if (!hospital) return null

  const user = await User.findById(hospital.userId)
  if (!user || user.approvalStatus !== APPROVAL_STATUS.APPROVED || !user.isActive) return null

  return hospital
}

// Empty the fields of the other type (so switching type leaves no old data)
const clearOtherFields = (body) => {
  if (body.chamberType === CHAMBER_TYPES.HOSPITAL) {
    return { ...body, clinicName: "", address: "", city: "", pincode: "", phone: "" }
  }
  return { ...body, hospitalId: null }
}

class ChamberController {
  // ================= HOSPITAL DROPDOWN =================
  getHospitalOptions = async (req, res) => {
    const users = await User.find({
      role: ROLES.HOSPITAL,
      approvalStatus: APPROVAL_STATUS.APPROVED,
      isActive: true,
    }).select("_id")

    const userIds = users.map((user) => user._id)

    const hospitals = await Hospital.find({ userId: { $in: userIds } })
      .select("hospitalName city")
      .sort({ hospitalName: 1 })

    return sendSuccess(res, STATUS.OK, "Hospitals fetched successfully.", {
      hospitals: hospitals.map((hospital) => ({
        id: hospital._id,
        name: hospital.hospitalName,
        city: hospital.city,
      })),
    })
  }

  // ================= LIST =================
  getChambers = async (req, res) => {
    const chambers = await Chamber.find({ doctorId: req.doctor._id })
      .populate(HOSPITAL_FIELDS)
      .sort({ createdAt: 1 })

    return sendSuccess(res, STATUS.OK, "Chambers fetched successfully.", {
      chambers: chambers.map(toChamberData),
    })
  }

  // ================= ONE =================
  getSingleChamber = async (req, res) => {
    const chamber = await findMyChamber(req)
    if (!chamber) {
      return sendError(res, STATUS.NOT_FOUND, "Chamber not found.")
    }

    return sendSuccess(res, STATUS.OK, "Chamber fetched successfully.", { chamber: toChamberData(chamber) })
  }

  // ================= ADD =================
  createChamber = async (req, res) => {
    if (req.body.chamberType === CHAMBER_TYPES.HOSPITAL) {
      const hospital = await findApprovedHospital(req.body.hospitalId)
      if (!hospital) {
        return sendError(res, STATUS.NOT_FOUND, "Hospital not found or not approved.")
      }

      // Same hospital only once per doctor
      const duplicate = await Chamber.findOne({ doctorId: req.doctor._id, hospitalId: hospital._id })
      if (duplicate) {
        return sendError(res, STATUS.CONFLICT, `You already have a chamber at ${hospital.hospitalName}.`)
      }
    }

    const chamber = await Chamber.create({
      ...clearOtherFields(req.body),
      doctorId: req.doctor._id, // from logged in doctor, never from body
    })
    await chamber.populate(HOSPITAL_FIELDS)

    const data = toChamberData(chamber)
    return sendSuccess(res, STATUS.CREATED, `${data.name} added.`, { chamber: data })
  }

  // ================= EDIT =================
  updateChamber = async (req, res) => {
    const chamber = await findMyChamber(req)
    if (!chamber) {
      return sendError(res, STATUS.NOT_FOUND, "Chamber not found.")
    }

    if (req.body.chamberType === CHAMBER_TYPES.HOSPITAL) {
      const hospital = await findApprovedHospital(req.body.hospitalId)
      if (!hospital) {
        return sendError(res, STATUS.NOT_FOUND, "Hospital not found or not approved.")
      }

      // Same hospital in another chamber of this doctor
      const duplicate = await Chamber.findOne({
        doctorId: req.doctor._id,
        hospitalId: hospital._id,
        _id: { $ne: chamber._id },
      })
      if (duplicate) {
        return sendError(res, STATUS.CONFLICT, `You already have a chamber at ${hospital.hospitalName}.`)
      }
    }

    chamber.set(clearOtherFields(req.body)) // doctorId is not in the validator, so it can't change
    await chamber.save()
    await chamber.populate(HOSPITAL_FIELDS)

    const data = toChamberData(chamber)
    return sendSuccess(res, STATUS.OK, `${data.name} updated.`, { chamber: data })
  }

  // ================= TAKING BOOKINGS ON / OFF =================
  toggleAvailability = async (req, res) => {
    const chamber = await findMyChamber(req)
    if (!chamber) {
      return sendError(res, STATUS.NOT_FOUND, "Chamber not found.")
    }

    chamber.available = req.body.available
    await chamber.save()

    const data = toChamberData(chamber)
    const message = data.available ? `${data.name} is taking bookings.` : `${data.name} is paused.`
    return sendSuccess(res, STATUS.OK, message, { chamber: data })
  }

  // ================= DELETE =================
  deleteChamber = async (req, res) => {
    const chamber = await findMyChamber(req)
    if (!chamber) {
      return sendError(res, STATUS.NOT_FOUND, "Chamber not found.")
    }

    await chamber.deleteOne()

    // CHANGED: remove this chamber's schedule, special days and its own leaves ("all" leaves stay)
    await Schedule.deleteMany({ chamberId: chamber._id })
    await SpecialSchedule.deleteMany({ chamberId: chamber._id })
    await Leave.deleteMany({ chamberId: chamber._id })

    return sendSuccess(res, STATUS.OK, "Chamber deleted.", { id: chamber._id })
  }
}

module.exports = new ChamberController()
