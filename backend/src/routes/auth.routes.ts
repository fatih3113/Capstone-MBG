
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AuthController } from '../controllers/auth.controller';
import {
  validateForgotPassword,
  validateGoogleAuth,
  validateGoogleComplete,
  validateLogin,
  validateRegister,
  validateRegisterSendOtp,
  validateRegisterVerifyOtp,
  validateResetPassword,
} from '../middleware/validation.middleware';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();
const controller = new AuthController();

const googleAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 30 : 300,
  message: {
    success: false,
    message: 'Terlalu banyak percobaan masuk dengan Google, coba lagi nanti.',
  },
  skip: (req) => req.method === 'OPTIONS',
});

const registerOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 10 : 100,
  message: {
    success: false,
    message: 'Terlalu banyak percobaan OTP. Coba lagi nanti.',
  },
  skip: (req) => req.method === 'OPTIONS',
});

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 15 : 200,
  message: {
    success: false,
    message: 'Terlalu banyak permintaan reset password, coba lagi nanti.',
  },
  skip: (req) => req.method === 'OPTIONS',
});

router.post('/register', validateRegister, controller.register);

router.post(
  '/register/send-otp',
  registerOtpLimiter,
  validateRegisterSendOtp,
  controller.sendRegisterOtp,
);

router.post(
  '/register/verify-otp',
  registerOtpLimiter,
  validateRegisterVerifyOtp,
  controller.verifyRegisterOtp,
);

router.post(
  '/verify-register',
  registerOtpLimiter,
  controller.verifyRegister,
);

router.post('/login', validateLogin, controller.login);

router.post('/google', googleAuthLimiter, validateGoogleAuth, controller.googleAuth);

router.post('/google/complete', authMiddleware, validateGoogleComplete, controller.completeGoogleProfile);

router.post('/logout', authMiddleware, controller.logout);

router.post('/forgot-password', passwordResetLimiter, validateForgotPassword, controller.forgotPassword);

router.post('/reset-password', passwordResetLimiter, validateResetPassword, controller.resetPassword);


export default router;
