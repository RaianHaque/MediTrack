import express from 'express';
import { login, getMe, register } from '../controllers/authController.js';
import { protect, authorize } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { loginLimiter } from '../middleware/rateLimiters.js';
import { loginSchema, registerSchema } from '../validators/authValidator.js';

const router = express.Router();

router.post('/login', loginLimiter, validate(loginSchema), login);
router.get('/me', protect, getMe);
router.post('/register', validate(registerSchema), protect, authorize('admin'), register);

export default router;
