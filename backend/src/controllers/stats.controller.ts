import { Response, NextFunction } from 'express';
import { ApiResponse } from '../utils/api-response';
import { JwtRequest } from '../middleware/auth.middleware';

export class StatsController {

  /**
   * GET /stats/summary — Ringkasan ringkas aktivitas
   */
  getSummary = async (req: JwtRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.json(ApiResponse.success({
        message: 'Statistik personal berbasis menu MBG aktif.',
      }));
    } catch (error) {
      next(error);
    }
  };
}
