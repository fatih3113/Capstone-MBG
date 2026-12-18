import { Response, NextFunction } from 'express';
import { JwtRequest } from './auth.middleware';
export interface PicRequest extends JwtRequest {
    picUser?: {
        id: string;
        name: string;
        email: string;
        schoolId: string;
        sppgId: string | null;
    };
}
/**
 * Middleware khusus role SCHOOL_PIC (PIC Sekolah).
 * Memastikan akun aktif, berperan SCHOOL_PIC, dan sudah terhubung ke satu sekolah.
 */
export declare const picMiddleware: (req: PicRequest, res: Response, next: NextFunction) => Promise<void>;
//# sourceMappingURL=pic.middleware.d.ts.map