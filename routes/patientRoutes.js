import express from 'express';
import {
  createPatient,
  listPatients,
  getPatientById,
  updatePatient,
  deletePatient,
} from '../controllers/patientController.js';
import { protect, authorize } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  createPatientSchema,
  updatePatientSchema,
  patientIdParamSchema,
  listPatientsSchema,
} from '../validators/patientValidator.js';

const router = express.Router();

router.post('/', validate(createPatientSchema), protect, authorize('admin', 'staff'), createPatient);
router.get('/', validate(listPatientsSchema), protect, authorize('admin', 'staff', 'doctor'), listPatients);
router.get('/:id', validate(patientIdParamSchema), protect, authorize('admin', 'staff', 'doctor'), getPatientById);
router.put('/:id', validate(updatePatientSchema), protect, authorize('admin', 'staff'), updatePatient);
router.delete('/:id', validate(patientIdParamSchema), protect, authorize('admin'), deletePatient);

export default router;
