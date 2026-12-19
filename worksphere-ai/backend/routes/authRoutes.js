import { Router } from 'express';
import {
  changePassword,
  changePasswordSchema,
  forgotPassword,
  forgotPasswordSchema,
  getMe,
  login,
  loginSchema,
  logout,
  register,
  registerSchema,
  resetPassword,
  resetPasswordSchema,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.post('/register', authRateLimiter, validate(registerSchema), register);
router.post('/login', authRateLimiter, validate(loginSchema), login);
router.post('/forgot-password', authRateLimiter, validate(forgotPasswordSchema), forgotPassword);
router.post('/reset-password', authRateLimiter, validate(resetPasswordSchema), resetPassword);

router.get('/me', authenticate, getMe);
router.post('/logout', authenticate, logout);
router.post('/change-password', authenticate, validate(changePasswordSchema), changePassword);

export default router;
