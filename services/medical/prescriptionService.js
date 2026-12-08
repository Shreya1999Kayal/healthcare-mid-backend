const { CHAMBER_TYPES } = require("../../utils/constants.utils.js")

// CHANGED: same populate idea as APPOINTMENT_POPULATE
const PRESCRIPTION_POPULATE = [
  {
    path: "chamberId",
    select: "chamberType clinicName address room hospitalId",
    populate: { path: "hospitalId", select: "hospitalName address" },
  },
  {
    path: "doctorId",
    select: "userId specialisation qualification registrationNo",
    populate: { path: "userId", select: "name" },
  },
  { path: "patientId", select: "name email" },
  { path: "appointmentId", select: "date time" },
]

// CHANGED: what React gets (same shape style as toAppointmentData)
const toPrescriptionData = (prescription) => {
  const chamber = prescription.chamberId
  const isHospital = chamber && chamber.chamberType === CHAMBER_TYPES.HOSPITAL
  const hospital = chamber ? chamber.hospitalId : null
  const doctor = prescription.doctorId
  const patient = prescription.patientId
  const appointment = prescription.appointmentId

  return {
    id: prescription._id,
    diagnosis: prescription.diagnosis,
    medicines: prescription.medicines,
    advice: prescription.advice,
    followUpDate: prescription.followUpDate,
    visitDate: appointment ? appointment.date : "", // date of the visit
    visitTime: appointment ? appointment.time : "",
    appointmentId: appointment ? appointment._id : null,
    chamber: chamber
      ? {
          id: chamber._id,
          name: isHospital ? (hospital ? hospital.hospitalName : "Hospital removed") : chamber.clinicName,
          address: isHospital ? (hospital ? hospital.address : "") : chamber.address,
          room: chamber.room,
        }
      : null,
    doctor: doctor
      ? {
          id: doctor._id,
          name: doctor.userId ? doctor.userId.name : "",
          specialisation: doctor.specialisation,
          qualification: doctor.qualification, // printed on prescription
          registrationNo: doctor.registrationNo, // printed on prescription
        }
      : null,
    patient: patient ? { id: patient._id, name: patient.name, email: patient.email } : null,
    createdAt: prescription.createdAt,
    updatedAt: prescription.updatedAt,
  }
}

module.exports = {
  PRESCRIPTION_POPULATE,
  toPrescriptionData,
}
