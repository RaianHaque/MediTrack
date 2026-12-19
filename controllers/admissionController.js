import Admission from '../models/Admission.js';
import {
  admitPatient,
  transferPatient,
  dischargePatient,
  populateAdmission,
} from '../services/admissionService.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import { parsePagination, buildPaginatedResult } from '../utils/pagination.js';

export const createAdmission = asyncHandler(async (req, res) => {
  const admission = await admitPatient({
    patientId: req.body.patientId,
    bedId: req.body.bedId,
    doctorId: req.body.doctorId,
    reason: req.body.reason,
    admittedBy: req.user._id,
  });

  res.status(201).json({
    success: true,
    data: admission,
  });
});

export const listAdmissions = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query, '-admittedAt');
  const filter = {};

  if (req.query.status) {
    filter.status = req.query.status;
  }
  if (req.query.patient) {
    filter.patient = req.query.patient;
  }

  const [items, total] = await Promise.all([
    populateAdmission(Admission.find(filter).sort(sort).skip(skip).limit(limit)),
    Admission.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: buildPaginatedResult(items, total, page, limit),
  });
});

export const getAdmissionById = asyncHandler(async (req, res) => {
  const admission = await populateAdmission(Admission.findById(req.params.id));
  if (!admission) {
    throw new ApiError(404, 'Admission not found');
  }

  res.json({
    success: true,
    data: admission,
  });
});

export const transfer = asyncHandler(async (req, res) => {
  const admission = await transferPatient({
    admissionId: req.params.id,
    newBedId: req.body.newBedId,
    userId: req.user._id,
  });

  res.json({
    success: true,
    data: admission,
  });
});

export const discharge = asyncHandler(async (req, res) => {
  const admission = await dischargePatient({
    admissionId: req.params.id,
    dischargeSummary: req.body.dischargeSummary,
    userId: req.user._id,
  });

  res.json({
    success: true,
    data: admission,
  });
});
