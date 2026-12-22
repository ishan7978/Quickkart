import { Router } from 'express';
import { z } from 'zod';
import {
  handleForgotPassword,
  handleLogin,
  handleMe,
  handleRegister,
  handleRequestPhoneOtp,
  handleVerifyPhoneOtp,
  handleResetPassword,
  handleUpdatePreferences
} from '../controllers/authController';
import { requireAuth } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimiter';
import { validateRequest } from '../middleware/validate';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/[0-9]/, 'Password must include a number')
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required').max(128)
});

const phoneSchema = z.object({ phone: z.string().trim().min(8, 'Mobile number is required').max(20) });

const verifyOtpSchema = z.object({
  phone: z.string().trim().min(8).max(20),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  name: z.string().trim().min(2).max(80).optional()
});

const preferencesSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  preferredCurrency: z.string().trim().length(3).optional(),
  themePreference: z.enum(['system', 'light', 'dark']).optional()
});

const forgotSchema = z.object({
  email: z.string().trim().email('Valid email is required')
});

const resetSchema = z.object({
  token: z.string().trim().min(32).max(200),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/[0-9]/, 'Password must include a number')
});

router.post(
  '/register',
  authRateLimiter,
  validateRequest({ body: registerSchema }),
  handleRegister
);

router.post(
  '/login',
  authRateLimiter,
  validateRequest({ body: loginSchema }),
  handleLogin
);

router.post('/phone/request-otp', authRateLimiter, validateRequest({ body: phoneSchema }), handleRequestPhoneOtp);

router.post('/phone/verify', authRateLimiter, validateRequest({ body: verifyOtpSchema }), handleVerifyPhoneOtp);

router.post(
  '/forgot-password',
  authRateLimiter,
  validateRequest({ body: forgotSchema }),
  handleForgotPassword
);

router.post(
  '/reset-password',
  authRateLimiter,
  validateRequest({ body: resetSchema }),
  handleResetPassword
);

router.get('/me', requireAuth, handleMe);

router.patch(
  '/preferences',
  requireAuth,
  validateRequest({ body: preferencesSchema }),
  handleUpdatePreferences
);

export default router;
