import express from 'express';
import { createWard, listWards } from '../controllers/wardController.js';
import { protect, authorize } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { createWardSchema, listWardsSchema } from '../validators/wardValidator.js';

const router = express.Router();

router.post('/', validate(createWardSchema), protect, authorize('admin'), createWard);
router.get('/', validate(listWardsSchema), protect, authorize('admin', 'staff', 'doctor'), listWards);

export default router;
