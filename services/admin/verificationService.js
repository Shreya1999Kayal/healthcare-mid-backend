const Hospital = require("../../models/hospital/Hospital")
const Doctor = require("../../models/doctor/Doctor") // CHANGED: doctor applications
const { ROLES } = require("../../utils/constants.utils.js")

class VerificationService {
  // One hospital + its login account -> one row for the admin page
  toHospitalApplication(hospital) {
    const user = hospital.userId // filled by populate
    return {
      id: hospital._id,
      applicantId: user._id, // approve / reject use this id
      role: ROLES.HOSPITAL,
      name: hospital.hospitalName,
      city: hospital.city,
      status: user.approvalStatus,
      submittedOn: hospital.submittedOn,
      reviewedOn: hospital.reviewedOn,
      adminRemarks: user.rejectionReason,
      details: {
        hospitalName: hospital.hospitalName,
        registrationNo: hospital.registrationNo,
        hospitalType: hospital.hospitalType,
        ownership: hospital.ownership,
        establishedYear: hospital.establishedYear,
        totalBeds: hospital.totalBeds,
        contactPerson: hospital.contactPerson,
        email: hospital.email,
        phone: hospital.phone,
        emergencyPhone: hospital.emergencyPhone,
        city: hospital.city,
        pincode: hospital.pincode,
        address: hospital.address,
      },
      documents: hospital.documents,
    }
  }

  // Every hospital that sent the verification form, newest first
  async getHospitalApplications() {
    const hospitals = await Hospital.find()
      .populate({ path: "userId", select: "approvalStatus rejectionReason isDeleted" })
      .sort({ submittedOn: -1 })

    // skip hospitals whose account is deleted
    return hospitals
      .filter((hospital) => hospital.userId && !hospital.userId.isDeleted)
      .map((hospital) => this.toHospitalApplication(hospital))
  }

  // CHANGED: one doctor + its login account -> one row for the admin page
  toDoctorApplication(doctor) {
    const user = doctor.userId // filled by populate
    return {
      id: doctor._id,
      applicantId: user._id, // approve / reject use this id
      role: ROLES.DOCTOR,
      name: user.name,
      city: user.city,
      status: user.approvalStatus,
      submittedOn: doctor.submittedOn,
      reviewedOn: doctor.reviewedOn,
      adminRemarks: user.rejectionReason,
      details: {
        name: user.name,
        email: user.email,
        doctorCode: doctor.doctorCode,
        registrationNo: doctor.registrationNo,
        medicalCouncil: doctor.medicalCouncil,
        specialisation: doctor.specialisation,
        qualification: doctor.qualification,
        medicalCollege: doctor.medicalCollege,
        passoutYear: doctor.passoutYear,
        experience: doctor.experience,
        currentHospital: doctor.currentHospital,
        phone: doctor.phone,
        gender: doctor.gender,
        dateOfBirth: doctor.dateOfBirth,
        bloodGroup: doctor.bloodGroup,
        idProofType: doctor.idProofType,
        address: doctor.address,
      },
      documents: doctor.documents,
    }
  }

  // CHANGED: every doctor that sent the application, newest first
  async getDoctorApplications() {
    const doctors = await Doctor.find()
      .populate({ path: "userId", select: "name email city approvalStatus rejectionReason isDeleted" })
      .sort({ submittedOn: -1 })

    // skip doctors whose account is deleted
    return doctors
      .filter((doctor) => doctor.userId && !doctor.userId.isDeleted)
      .map((doctor) => this.toDoctorApplication(doctor))
  }

  // CHANGED: hospitals + doctors in one list for the admin, newest first
  async getAllApplications() {
    const hospitals = await this.getHospitalApplications()
    const doctors = await this.getDoctorApplications()
    return [...hospitals, ...doctors].sort((a, b) => new Date(b.submittedOn) - new Date(a.submittedOn))
  }

  // Has this account sent its verification form?
  async hasSubmitted(user) {
    if (user.role === ROLES.HOSPITAL) {
      const hospital = await Hospital.exists({ userId: user._id })
      return Boolean(hospital)
    }
    // CHANGED: doctor application
    if (user.role === ROLES.DOCTOR) {
      const doctor = await Doctor.exists({ userId: user._id })
      return Boolean(doctor)
    }
    return false // blood bank, camp and donor forms come later
  }

  // Saves the review date on the role's own record
  async markReviewed(user) {
    const reviewedOn = new Date()
    if (user.role === ROLES.HOSPITAL) {
      await Hospital.updateOne({ userId: user._id }, { reviewedOn })
    }
    // CHANGED: doctor application
    if (user.role === ROLES.DOCTOR) {
      await Doctor.updateOne({ userId: user._id }, { reviewedOn })
    }
    return reviewedOn
  }
}

module.exports = new VerificationService()
