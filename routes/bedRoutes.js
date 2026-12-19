import express from 'express';
import { createBed, listBeds, updateBedStatus } from '../controllers/bedController.js';
import { protect, authorize } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  createBedSchema,
  listBedsSchema,
  updateBedStatusSchema,
} from '../validators/bedValidator.js';

const router = express.Router();

router.post('/', validate(createBedSchema), protect, authorize('admin'), createBed);
router.get('/', validate(listBedsSchema), protect, authorize('admin', 'staff', 'doctor'), listBeds);
router.patch('/:id/status', validate(updateBedStatusSchema), protect, authorize('admin'), updateBedStatus);

export default router;
