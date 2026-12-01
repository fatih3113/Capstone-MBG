import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { StatsController } from '../controllers/stats.controller';

const router = Router();
const ctrl = new StatsController();

// GET /api/v1/stats/summary — Ringkasan
router.get('/summary', authMiddleware, ctrl.getSummary);

export default router;
