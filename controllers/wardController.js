import Ward from '../models/Ward.js';
import asyncHandler from '../utils/asyncHandler.js';
import { parsePagination, buildPaginatedResult } from '../utils/pagination.js';

export const createWard = asyncHandler(async (req, res) => {
  const ward = await Ward.create(req.body);

  res.status(201).json({
    success: true,
    data: ward,
  });
});

export const listWards = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query, 'name');
  const filter = {};

  if (req.query.type) {
    filter.type = req.query.type;
  }

  const [items, total] = await Promise.all([
    Ward.find(filter).sort(sort).skip(skip).limit(limit),
    Ward.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: buildPaginatedResult(items, total, page, limit),
  });
});
