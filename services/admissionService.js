import Admission from '../models/Admission.js';
import Bed from '../models/Bed.js';
import Patient from '../models/Patient.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { logAudit } from './auditService.js';

const MS_PER_HOUR = 1000 * 60 * 60;

const releaseBed = async (bedId) => {
  await Bed.findByIdAndUpdate(bedId, {
    status: 'available',
    currentAdmission: null,
  });
};

const calculateStayBilling = (bedStays) => {
  let totalDays = 0;
  let totalBill = 0;

  for (const stay of bedStays) {
    const end = stay.to ? new Date(stay.to) : new Date();
    const hours = Math.max(0, (end.getTime() - new Date(stay.from).getTime()) / MS_PER_HOUR);
    const stayDays = Math.max(1, Math.ceil(hours / 24));
    totalDays += stayDays;
    totalBill += stayDays * stay.pricePerDay;
  }

  return { days: totalDays, totalBill };
};

export const populateAdmission = (query) => query
  .populate('patient', 'patientId name phone gender bloodGroup')
  .populate('doctor', 'name email role specialization')
  .populate('admittedBy', 'name email role')
  .populate('bedStays.bed', 'bedNumber type pricePerDay status ward');

export const admitPatient = async ({ patientId, bedId, doctorId, reason, admittedBy }) => {
  const patient = await Patient.findOne({ _id: patientId, isDeleted: false });
  if (!patient) {
    throw new ApiError(404, 'Patient not found');
  }

  const doctor = await User.findOne({ _id: doctorId, role: 'doctor', isActive: true });
  if (!doctor) {
    throw new ApiError(400, 'Doctor must be an active user with role doctor');
  }

  const existingAdmission = await Admission.exists({ patient: patient._id, status: 'admitted' });
  if (existingAdmission) {
    throw new ApiError(409, 'Patient already has an active admission');
  }

  // Atomically occupy the bed (standalone MongoDB safe, no transaction needed).
  const bed = await Bed.findOneAndUpdate(
    { _id: bedId, status: 'available' },
    { status: 'occupied' },
    { new: true }
  );

  if (!bed) {
    const bedExists = await Bed.exists({ _id: bedId });
    if (!bedExists) {
      throw new ApiError(404, 'Bed not found');
    }
    throw new ApiError(409, 'Bed not available');
  }

  const now = new Date();
  let admission;
  try {
    admission = await Admission.create({
      patient: patient._id,
      doctor: doctor._id,
      reason,
      status: 'admitted',
      admittedAt: now,
      bedStays: [{
        bed: bed._id,
        pricePerDay: bed.pricePerDay,
        from: now,
        to: null,
      }],
      admittedBy,
    });

    await Bed.findByIdAndUpdate(
      bed._id,
      { currentAdmission: admission._id },
      { new: true }
    );
  } catch (err) {
    // Compensating rollback if creating admission or linking bed fails.
    await releaseBed(bed._id);
    if (err.code === 11000) {
      throw new ApiError(409, 'Patient already has an active admission');
    }
    throw err;
  }

  await logAudit({
    user: admittedBy,
    action: 'ADMIT',
    resource: 'Admission',
    resourceId: admission._id,
  });

  return populateAdmission(Admission.findById(admission._id));
};

export const transferPatient = async ({ admissionId, newBedId, userId }) => {
  const admission = await Admission.findById(admissionId);
  if (!admission) {
    throw new ApiError(404, 'Admission not found');
  }
  if (admission.status !== 'admitted') {
    throw new ApiError(400, 'Cannot transfer a discharged admission');
  }

  const currentStay = admission.bedStays[admission.bedStays.length - 1];
  if (!currentStay) {
    throw new ApiError(400, 'Admission has no active bed stay');
  }
  const oldBedId = currentStay.bed;

  if (String(oldBedId) === String(newBedId)) {
    throw new ApiError(400, 'Patient is already assigned to this bed');
  }

  // Occupy the new bed atomically before modifying the admission.
  const newBed = await Bed.findOneAndUpdate(
    { _id: newBedId, status: 'available' },
    { status: 'occupied' },
    { new: true }
  );

  if (!newBed) {
    const bedExists = await Bed.exists({ _id: newBedId });
    if (!bedExists) {
      throw new ApiError(404, 'New bed not found');
    }
    throw new ApiError(409, 'Bed not available');
  }

  const now = new Date();
  let updated;
  try {
    const updatedStays = admission.bedStays.map((s, idx) => ({
      bed: s.bed,
      pricePerDay: s.pricePerDay,
      from: s.from,
      to: idx === admission.bedStays.length - 1 ? now : s.to,
    }));
    updatedStays.push({
      bed: newBed._id,
      pricePerDay: newBed.pricePerDay,
      from: now,
      to: null,
    });

    updated = await Admission.findOneAndUpdate(
      { _id: admission._id, status: 'admitted' },
      { bedStays: updatedStays },
      { new: true, runValidators: true }
    );

    if (!updated) {
      throw new ApiError(400, 'Cannot transfer a discharged admission');
    }

    await Bed.findByIdAndUpdate(
      newBed._id,
      { currentAdmission: updated._id },
      { new: true }
    );
  } catch (err) {
    await releaseBed(newBed._id);
    throw err;
  }

  await releaseBed(oldBedId);

  await logAudit({
    user: userId,
    action: 'TRANSFER',
    resource: 'Admission',
    resourceId: updated._id,
  });

  return populateAdmission(Admission.findById(updated._id));
};

export const dischargePatient = async ({ admissionId, dischargeSummary, userId }) => {
  const admission = await Admission.findById(admissionId);
  if (!admission) {
    throw new ApiError(404, 'Admission not found');
  }
  if (admission.status !== 'admitted') {
    throw new ApiError(400, 'Already discharged');
  }

  const now = new Date();
  const updatedStays = admission.bedStays.map((s, idx) => ({
    bed: s.bed,
    pricePerDay: s.pricePerDay,
    from: s.from,
    to: idx === admission.bedStays.length - 1 ? now : s.to,
  }));

  const { days, totalBill } = calculateStayBilling(updatedStays);
  const finalBedId = updatedStays[updatedStays.length - 1]?.bed;

  // Atomic status transition protects against concurrent double-discharge.
  const updated = await Admission.findOneAndUpdate(
    { _id: admission._id, status: 'admitted' },
    {
      status: 'discharged',
      dischargedAt: now,
      dischargeSummary: dischargeSummary || '',
      bedStays: updatedStays,
      days,
      totalBill,
    },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new ApiError(400, 'Already discharged');
  }

  if (finalBedId) {
    await releaseBed(finalBedId);
  }

  await logAudit({
    user: userId,
    action: 'DISCHARGE',
    resource: 'Admission',
    resourceId: updated._id,
  });

  return populateAdmission(Admission.findById(updated._id));
};
