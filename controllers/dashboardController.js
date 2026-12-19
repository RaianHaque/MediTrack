import Bed from '../models/Bed.js';
import Admission from '../models/Admission.js';
import asyncHandler from '../utils/asyncHandler.js';

const calcPercent = (occupied, total) => (
  total === 0 ? 0 : Number(((occupied / total) * 100).toFixed(2))
);

export const getBedDashboard = asyncHandler(async (req, res) => {
  const [overallAgg, byTypeAgg, byWardAgg] = await Promise.all([
    Bed.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          occupied: { $sum: { $cond: [{ $eq: ['$status', 'occupied'] }, 1, 0] } },
          available: { $sum: { $cond: [{ $eq: ['$status', 'available'] }, 1, 0] } },
          maintenance: { $sum: { $cond: [{ $eq: ['$status', 'maintenance'] }, 1, 0] } },
        },
      },
    ]),
    Bed.aggregate([
      {
        $group: {
          _id: '$type',
          total: { $sum: 1 },
          occupied: { $sum: { $cond: [{ $eq: ['$status', 'occupied'] }, 1, 0] } },
          available: { $sum: { $cond: [{ $eq: ['$status', 'available'] }, 1, 0] } },
          maintenance: { $sum: { $cond: [{ $eq: ['$status', 'maintenance'] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Bed.aggregate([
      {
        $group: {
          _id: '$ward',
          total: { $sum: 1 },
          occupied: { $sum: { $cond: [{ $eq: ['$status', 'occupied'] }, 1, 0] } },
          available: { $sum: { $cond: [{ $eq: ['$status', 'available'] }, 1, 0] } },
          maintenance: { $sum: { $cond: [{ $eq: ['$status', 'maintenance'] }, 1, 0] } },
        },
      },
      {
        $lookup: {
          from: 'wards',
          localField: '_id',
          foreignField: '_id',
          as: 'ward',
        },
      },
      { $unwind: '$ward' },
      {
        $project: {
          _id: 0,
          wardId: '$ward._id',
          wardName: '$ward.name',
          wardType: '$ward.type',
          total: 1,
          occupied: 1,
          available: 1,
          maintenance: 1,
        },
      },
      { $sort: { wardName: 1 } },
    ]),
  ]);

  const summary = overallAgg[0] || { total: 0, occupied: 0, available: 0, maintenance: 0 };

  res.json({
    success: true,
    data: {
      total: summary.total,
      occupied: summary.occupied,
      available: summary.available,
      maintenance: summary.maintenance,
      occupancyPercent: calcPercent(summary.occupied, summary.total),
      byType: byTypeAgg.map((row) => ({
        type: row._id,
        total: row.total,
        occupied: row.occupied,
        available: row.available,
        maintenance: row.maintenance,
        occupancyPercent: calcPercent(row.occupied, row.total),
      })),
      byWard: byWardAgg.map((row) => ({
        ...row,
        occupancyPercent: calcPercent(row.occupied, row.total),
      })),
    },
  });
});

export const getStatsDashboard = asyncHandler(async (req, res) => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const endOfDay = new Date(startOfDay);
  endOfDay.setDate(endOfDay.getDate() + 1);

  const [currentlyAdmitted, admissionsToday, dischargesToday, avgStayAgg] = await Promise.all([
    Admission.countDocuments({ status: 'admitted' }),
    Admission.countDocuments({ admittedAt: { $gte: startOfDay, $lt: endOfDay } }),
    Admission.countDocuments({
      status: 'discharged',
      dischargedAt: { $gte: startOfDay, $lt: endOfDay },
    }),
    Admission.aggregate([
      { $match: { status: 'discharged', days: { $gt: 0 } } },
      { $group: { _id: null, averageLengthOfStay: { $avg: '$days' } } },
    ]),
  ]);

  const avgStay = avgStayAgg[0]?.averageLengthOfStay || 0;

  res.json({
    success: true,
    data: {
      currentlyAdmitted,
      admissionsToday,
      dischargesToday,
      averageLengthOfStay: Number(avgStay.toFixed(2)),
    },
  });
});
