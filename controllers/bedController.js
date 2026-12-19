import Bed from '../models/Bed.js';
import Ward from '../models/Ward.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import { parsePagination, buildPaginatedResult } from '../utils/pagination.js';

export const createBed = asyncHandler(async (req, res) => {
  const ward = await Ward.findById(req.body.ward);
  if (!ward) {
    throw new ApiError(404, 'Ward not found');
  }

  const bed = await Bed.create({
    ...req.body,
    status: req.body.status || 'available',
    currentAdmission: null,
  });

  res.status(201).json({
    success: true,
    data: bed,
  });
});

export const listBeds = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query, 'bedNumber');
  const filter = {};

  if (req.query.status) {
    filter.status = req.query.status;
  }
  if (req.query.type) {
    filter.type = req.query.type;
  }
  if (req.query.ward) {
    filter.ward = req.query.ward;
  }

  const [items, total] = await Promise.all([
    Bed.find(filter)
      .populate('ward', 'name type')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Bed.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: buildPaginatedResult(items, total, page, limit),
  });
});

export const updateBedStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;

  // Atomic guard: never allow setting an occupied bed to available or maintenance.
  const bed = await Bed.findOneAndUpdate(
    { _id: req.params.id, status: { $ne: 'occupied' } },
    { status },
    { new: true, runValidators: true }
  ).populate('ward', 'name type');

  if (!bed) {
    const exists = await Bed.exists({ _id: req.params.id });
    if (!exists) {
      throw new ApiError(404, 'Bed not found');
    }
    throw new ApiError(409, 'Occupied bed cannot be changed to maintenance or available manually');
  }

  res.json({
    success: true,
    data: bed,
  });
});
