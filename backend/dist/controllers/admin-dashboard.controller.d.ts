import { Response, NextFunction } from 'express';
import { JwtRequest } from '../middleware/auth.middleware';
export declare class AdminDashboardController {
    /**
     * GET /admin/dashboard
     * Ringkasan semua data untuk dashboard admin
     */
    overview: (req: JwtRequest, res: Response, next: NextFunction) => Promise<void>;
}
//# sourceMappingURL=admin-dashboard.controller.d.ts.map