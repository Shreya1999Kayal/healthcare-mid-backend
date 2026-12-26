const Hospital = require("../../models/hospital/Hospital")
const Doctor = require("../../models/doctor/Doctor") // CHANGED: doctor applications
const BloodBank = require("../../models/bloodBank/BloodBank") // CHANGED: blood bank / camp applications
const Donor = require("../../models/donor/Donor")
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

  // CHANGED: one blood bank / camp + its login account -> one row for the admin page
  toBloodBankApplication(bank) {
    const user = bank.userId
    return {
      id: bank._id,
      applicantId: user._id,
      role: user.role, // "bloodBank" or "camp"
      name: bank.bankName,
      city: bank.city,
      status: user.approvalStatus,
      submittedOn: bank.submittedOn,
      reviewedOn: bank.reviewedOn,
      adminRemarks: user.rejectionReason,
      details: {
        bankName: bank.bankName,
        licenceNo: bank.licenceNo,
        bankType: bank.bankType,
        linkedHospital: bank.linkedHospital,
        establishedYear: bank.establishedYear,
        medicalOfficer: bank.medicalOfficer,
        officerRegNo: bank.officerRegNo,
        email: bank.email,
        phone: bank.phone,
        city: bank.city,
        pincode: bank.pincode,
        address: bank.address,
      },
      documents: bank.documents,
    }
  }

  // CHANGED: every blood bank / camp that sent the form
  async getBloodBankApplications() {
    const banks = await BloodBank.find()
      .populate({ path: "userId", select: "role approvalStatus rejectionReason isDeleted" })
      .sort({ submittedOn: -1 })

    return banks
      .filter((bank) => bank.userId && !bank.userId.isDeleted)
      .map((bank) => this.toBloodBankApplication(bank))
  }

  toDonorApplication(donor) {
    const user = donor.userId
    return {
      id: donor._id,
      applicantId: user._id,
      role: ROLES.DONOR,
      name: donor.fullName,
      city: donor.city,
      status: user.approvalStatus,
      submittedOn: donor.submittedOn,
      reviewedOn: donor.reviewedOn,
      adminRemarks: user.rejectionReason,
      details: {
        fullName: donor.fullName,
        dateOfBirth: donor.dateOfBirth,
        gender: donor.gender,
        bloodGroup: donor.bloodGroup,
        weight: donor.weight,
        phone: donor.phone,
        email: donor.email,
        pincode: donor.pincode,
        address: donor.address,
      },
      documents: donor.documents,
    }
  }

  async getDonorApplications() {
    const donors = await Donor.find()
      .populate({ path: "userId", select: "role approvalStatus rejectionReason isDeleted" })
      .sort({ submittedOn: -1 })
    return donors
      .filter((donor) => donor.userId && !donor.userId.isDeleted)
      .map((donor) => this.toDonorApplication(donor))
  }

  // CHANGED: hospitals + doctors + blood banks in one list for the admin, newest first
  async getAllApplications() {
    const hospitals = await this.getHospitalApplications()
    const doctors = await this.getDoctorApplications()
    const bloodBanks = await this.getBloodBankApplications() // CHANGED
    const donors = await this.getDonorApplications()
    return [...hospitals, ...doctors, ...bloodBanks, ...donors].sort((a, b) => new Date(b.submittedOn) - new Date(a.submittedOn))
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
    // CHANGED: blood bank and camp use the same form
    if (user.role === ROLES.BLOOD_BANK || user.role === ROLES.CAMP) {
      const bank = await BloodBank.exists({ userId: user._id })
      return Boolean(bank)
    }
    if (user.role === ROLES.DONOR) {
      return Boolean(await Donor.exists({ userId: user._id }))
    }
    return false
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
    // CHANGED: blood bank / camp
    if (user.role === ROLES.BLOOD_BANK || user.role === ROLES.CAMP) {
      await BloodBank.updateOne({ userId: user._id }, { reviewedOn })
    }
    if (user.role === ROLES.DONOR) {
      await Donor.updateOne({ userId: user._id }, { reviewedOn })
    }
    return reviewedOn
  }
}

module.exports = new VerificationService()
