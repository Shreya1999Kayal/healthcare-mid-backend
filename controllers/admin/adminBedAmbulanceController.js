// CHANGED: new file. Admin "Beds and ambulances" page (view only), same style as adminEmergencyController
const Hospital = require("../../models/hospital/Hospital")
const HospitalBed = require("../../models/hospital/HospitalBed")
const Ambulance = require("../../models/hospital/Ambulance")
const { sendSuccess } = require("../../utils/response.utils.js")
const { STATUS, AMBULANCE_STATUS, ICU_CRITICAL_PERCENT } = require("../../utils/constants.utils.js")

class AdminBedAmbulanceController {
  // ================= BEDS + AMBULANCES: OVERVIEW OF ALL HOSPITALS =================
  // whole list in one call, the page filters it (search / hospital / ambulance status)
  getOverview = async (req, res) => {
    // 1. every ward (one document = one ward) and every ambulance
    const wards = await HospitalBed.find().select("hospitalId category total occupied")
    const ambulances = await Ambulance.find()
      .populate("hospitalId", "hospitalName city")
      .sort({ createdAt: -1 }) // latest first

    // 2. only hospitals that have wards or ambulances
    const wardHospitalIds = wards.map((ward) => ward.hospitalId.toString())
    const ambulanceHospitalIds = ambulances.filter((item) => item.hospitalId).map((item) => item.hospitalId._id.toString())
    const hospitals = await Hospital.find({ _id: { $in: [...wardHospitalIds, ...ambulanceHospitalIds] } })
      .select("hospitalName city")
      .sort({ hospitalName: 1 }) // A to Z

    // 3. one row per hospital (ICU = "icu" wards, general = every other ward, same as hospital Dashboard)
    const beds = hospitals.map((hospital) => {
      const hospitalWards = wards.filter((ward) => ward.hospitalId.toString() === hospital._id.toString())

      let generalTotal = 0
      let generalFree = 0
      let icuTotal = 0
      let icuFree = 0

      hospitalWards.forEach((ward) => {
        const free = Math.max(ward.total - ward.occupied, 0)
        if (ward.category === "icu") {
          icuTotal += ward.total
          icuFree += free
        } else {
          generalTotal += ward.total
          generalFree += free
        }
      })

      // ICU status rule: no ICU = none, 0 free or <= 20% free = critical
      let icuStatus = "ok"
      if (icuTotal === 0) icuStatus = "none"
      else if (icuFree === 0 || (icuFree / icuTotal) * 100 <= ICU_CRITICAL_PERCENT) icuStatus = "critical"

      return {
        id: hospital._id.toString(),
        hospital: hospital.hospitalName,
        city: hospital.city,
        generalTotal,
        generalFree,
        icuTotal,
        icuFree,
        icuStatus,
      }
    })

    // 4. ambulance rows (same fields as the frontend AdminAmbulance type)
    const ambulanceRows = ambulances.map((item) => ({
      id: item._id.toString(),
      vehicleNo: item.vehicleNo,
      hospitalId: item.hospitalId ? item.hospitalId._id.toString() : "",
      hospital: item.hospitalId ? item.hospitalId.hospitalName : "Hospital removed",
      driver: item.driver,
      driverPhone: item.driverPhone,
      ambulanceType: item.type,
      status: item.status,
    }))

    // 5. summary cards (all hospitals)
    let freeGeneral = 0
    let freeIcu = 0
    beds.forEach((row) => {
      freeGeneral += row.generalFree
      freeIcu += row.icuFree
    })

    const summary = {
      freeGeneral,
      freeIcu,
      ambulancesAvailable: ambulanceRows.filter((item) => item.status === AMBULANCE_STATUS.AVAILABLE).length,
      ambulancesTotal: ambulanceRows.length,
    }

    // 6. hospital dropdown
    const hospitalOptions = hospitals.map((hospital) => ({
      value: hospital._id.toString(),
      label: hospital.hospitalName,
    }))

    return sendSuccess(res, STATUS.OK, "Beds and ambulances fetched successfully.", {
      summary,
      beds,
      ambulances: ambulanceRows,
      hospitalOptions,
    })
  }
}

module.exports = new AdminBedAmbulanceController()
