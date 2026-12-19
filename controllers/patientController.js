import Patient from '../models/Patient.js';
import Admission from '../models/Admission.js';
import { nextPatientId } from '../services/patientIdService.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import { parsePagination, buildPaginatedResult } from '../utils/pagination.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const createPatient = asyncHandler(async (req, res) => {
  const patientId = await nextPatientId();
  const patient = await Patient.create({
    ...req.body,
    patientId,
    createdBy: req.user._id,
  });

  res.status(201).json({
    success: true,
    data: patient,
  });
});

export const listPatients = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query, '-createdAt');
  const filter = { isDeleted: false };

  if (req.query.bloodGroup) {
    filter.bloodGroup = req.query.bloodGroup;
  }
  if (req.query.gender) {
    filter.gender = req.query.gender;
  }
  if (req.query.search) {
    const regex = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [
      { name: regex },
      { phone: regex },
      { patientId: regex },
    ];
  }

  const [items, total] = await Promise.all([
    Patient.find(filter)
      .populate('createdBy', 'name email role')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Patient.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: buildPaginatedResult(items, total, page, limit),
  });
});

export const getPatientById = asyncHandler(async (req, res) => {
  const patient = await Patient.findOne({ _id: req.params.id, isDeleted: false })
    .populate('createdBy', 'name email role');

  if (!patient) {
    throw new ApiError(404, 'Patient not found');
  }

  res.json({
    success: true,
    data: patient,
  });
});

export const updatePatient = asyncHandler(async (req, res) => {
  const patient = await Patient.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    req.body,
    { new: true, runValidators: true }
  );

  if (!patient) {
    throw new ApiError(404, 'Patient not found');
  }

  res.json({
    success: true,
    data: patient,
  });
});

export const deletePatient = asyncHandler(async (req, res) => {
  const patient = await Patient.findOne({ _id: req.params.id, isDeleted: false });
  if (!patient) {
    throw new ApiError(404, 'Patient not found');
  }

  const activeAdmission = await Admission.exists({ patient: patient._id, status: 'admitted' });
  if (activeAdmission) {
    throw new ApiError(409, 'Cannot delete a patient with an active admission');
  }

  patient.isDeleted = true;
  await patient.save();

  res.json({
    success: true,
    data: { _id: patient._id, patientId: patient.patientId, isDeleted: true },
  });
});
