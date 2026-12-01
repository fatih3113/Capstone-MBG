import { Response, NextFunction } from 'express';
import { JwtRequest } from '../middleware/auth.middleware';
export declare class StatsController {
    /**
     * GET /stats/summary — Ringkasan ringkas aktivitas
     */
    getSummary: (req: JwtRequest, res: Response, next: NextFunction) => Promise<void>;
}
//# sourceMappingURL=stats.controller.d.ts.map