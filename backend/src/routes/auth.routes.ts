
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AuthController } from '../controllers/auth.controller';
import {
  validateGoogleAuth,
  validateGoogleComplete,
  validateLogin,
  validateRegister,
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

router.post('/register', validateRegister, controller.register);

router.post('/login', validateLogin, controller.login);

router.post('/google', googleAuthLimiter, validateGoogleAuth, controller.googleAuth);

router.post('/google/complete', authMiddleware, validateGoogleComplete, controller.completeGoogleProfile);

router.post('/logout', authMiddleware, controller.logout);

router.post('/forgot-password', controller.forgotPassword);

router.post('/reset-password', controller.resetPassword);

export default router;
