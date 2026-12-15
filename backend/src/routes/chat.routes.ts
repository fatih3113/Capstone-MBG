import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authMiddleware } from '../middleware/auth.middleware';
import { ChatController } from '../controllers/chat.controller';

const router = Router();
const controller = new ChatController();

const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 40 : 300,
  message: {
    success: false,
    message: 'Terlalu banyak pertanyaan dalam waktu singkat, coba lagi sebentar.',
  },
  skip: (req) => req.method === 'OPTIONS',
});

router.post('/', authMiddleware, chatLimiter, controller.chat);

export default router;
