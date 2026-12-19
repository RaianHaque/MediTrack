import MedicalRecord from '../models/MedicalRecord.js';
import Patient from '../models/Patient.js';
import Admission from '../models/Admission.js';
import { logAudit } from '../services/auditService.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import { parsePagination, buildPaginatedResult } from '../utils/pagination.js';

const populateRecord = (query) => query
  .populate('patient', 'patientId name gender bloodGroup')
  .populate('doctor', 'name email role specialization')
  .populate('admission', 'status admittedAt dischargedAt');

export const createRecord = asyncHandler(async (req, res) => {
  const patient = await Patient.findOne({ _id: req.params.id, isDeleted: false });
  if (!patient) {
    throw new ApiError(404, 'Patient not found');
  }

  if (req.body.admission) {
    const admission = await Admission.findOne({
      _id: req.body.admission,
      patient: patient._id,
    });
    if (!admission) {
      throw new ApiError(400, 'Admission not found for this patient');
    }
  }

  const record = await MedicalRecord.create({
    ...req.body,
    patient: patient._id,
    doctor: req.user._id,
  });

  await logAudit({
    user: req.user._id,
    action: 'CREATE_RECORD',
    resource: 'MedicalRecord',
    resourceId: record._id,
  });

  const populated = await populateRecord(MedicalRecord.findById(record._id));
  res.status(201).json({
    success: true,
    data: populated,
  });
});

export const listPatientRecords = asyncHandler(async (req, res) => {
  const patient = await Patient.findOne({ _id: req.params.id, isDeleted: false });
  if (!patient) {
    throw new ApiError(404, 'Patient not found');
  }

  const { page, limit, skip, sort } = parsePagination(req.query, '-createdAt');
  const filter = { patient: patient._id };

  const [items, total] = await Promise.all([
    populateRecord(MedicalRecord.find(filter).sort(sort).skip(skip).limit(limit)),
    MedicalRecord.countDocuments(filter),
  ]);

  await logAudit({
    user: req.user._id,
    action: 'READ_RECORD',
    resource: 'Patient',
    resourceId: patient._id,
  });

  res.json({
    success: true,
    data: buildPaginatedResult(items, total, page, limit),
  });
});

export const getRecordById = asyncHandler(async (req, res) => {
  const record = await populateRecord(MedicalRecord.findById(req.params.id));
  if (!record) {
    throw new ApiError(404, 'Medical record not found');
  }

  await logAudit({
    user: req.user._id,
    action: 'READ_RECORD',
    resource: 'MedicalRecord',
    resourceId: record._id,
  });

  res.json({
    success: true,
    data: record,
  });
});

export const updateRecord = asyncHandler(async (req, res) => {
  const record = await MedicalRecord.findById(req.params.id);
  if (!record) {
    throw new ApiError(404, 'Medical record not found');
  }

  // Doctors can only edit records they authored; admin can edit any.
  if (req.user.role === 'doctor' && String(record.doctor) !== String(req.user._id)) {
    throw new ApiError(403, 'Doctors can only edit medical records they authored');
  }

  if (req.body.admission) {
    const admission = await Admission.findOne({
      _id: req.body.admission,
      patient: record.patient,
    });
    if (!admission) {
      throw new ApiError(400, 'Admission not found for this patient');
    }
  }

  Object.assign(record, req.body);
  await record.save();

  await logAudit({
    user: req.user._id,
    action: 'UPDATE_RECORD',
    resource: 'MedicalRecord',
    resourceId: record._id,
  });

  const populated = await populateRecord(MedicalRecord.findById(record._id));
  res.json({
    success: true,
    data: populated,
  });
});
