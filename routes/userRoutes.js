import express from 'express';
import { listUsers } from '../controllers/userController.js';
import { protect, authorize } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { listUsersSchema } from '../validators/userValidator.js';

const router = express.Router();

router.get('/', validate(listUsersSchema), protect, authorize('admin', 'staff', 'doctor'), listUsers);

export default router;
