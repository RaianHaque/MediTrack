import express from 'express';
import {
  createAdmission,
  listAdmissions,
  getAdmissionById,
  transfer,
  discharge,
} from '../controllers/admissionController.js';
import { protect, authorize } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  createAdmissionSchema,
  listAdmissionsSchema,
  admissionIdParamSchema,
  transferAdmissionSchema,
  dischargeAdmissionSchema,
} from '../validators/admissionValidator.js';

const router = express.Router();

router.post('/', validate(createAdmissionSchema), protect, authorize('admin', 'staff'), createAdmission);
router.get('/', validate(listAdmissionsSchema), protect, authorize('admin', 'staff', 'doctor'), listAdmissions);
router.get('/:id', validate(admissionIdParamSchema), protect, authorize('admin', 'staff', 'doctor'), getAdmissionById);
router.patch('/:id/transfer', validate(transferAdmissionSchema), protect, authorize('admin', 'staff'), transfer);
router.patch('/:id/discharge', validate(dischargeAdmissionSchema), protect, authorize('admin', 'staff'), discharge);

export default router;
