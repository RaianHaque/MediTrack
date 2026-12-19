import express from 'express';
import { getBedDashboard, getStatsDashboard } from '../controllers/dashboardController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.get('/beds', protect, authorize('admin', 'staff', 'doctor'), getBedDashboard);
router.get('/stats', protect, authorize('admin', 'staff', 'doctor'), getStatsDashboard);

export default router;
