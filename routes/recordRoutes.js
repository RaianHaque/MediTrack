import express from 'express';
import {
  createRecord,
  listPatientRecords,
  getRecordById,
  updateRecord,
} from '../controllers/recordController.js';
import { protect, authorize } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  createRecordSchema,
  listPatientRecordsSchema,
  recordIdParamSchema,
  updateRecordSchema,
} from '../validators/recordValidator.js';

export const patientRecordRouter = express.Router({ mergeParams: true });
patientRecordRouter.post('/', validate(createRecordSchema), protect, authorize('doctor', 'admin'), createRecord);
patientRecordRouter.get('/', validate(listPatientRecordsSchema), protect, authorize('doctor', 'admin'), listPatientRecords);

const recordRouter = express.Router();
recordRouter.get('/:id', validate(recordIdParamSchema), protect, authorize('doctor', 'admin'), getRecordById);
recordRouter.put('/:id', validate(updateRecordSchema), protect, authorize('doctor', 'admin'), updateRecord);

export default recordRouter;
