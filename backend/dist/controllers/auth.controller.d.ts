import { Request, Response, NextFunction } from 'express';
import { JwtRequest } from '../middleware/auth.middleware';
export declare class AuthController {
    /**
     * POST /auth/register
     */
    register: (req: Request, res: Response, next: NextFunction) => Promise<void>;
    /**
     * POST /auth/login
     */
    login: (req: Request, res: Response, next: NextFunction) => Promise<void>;
    /**
     * POST /auth/google — Login / Register otomatis memakai Google ID token
     */
    googleAuth: (req: Request, res: Response, next: NextFunction) => Promise<void>;
    /**
     * POST /auth/google/complete — Lengkapi Data Diri, Alergi, dan SPPG & Lembaga
     */
    completeGoogleProfile: (req: JwtRequest, res: Response, next: NextFunction) => Promise<void>;
    /**
     * POST /auth/logout
     */
    logout: (_req: Request, res: Response) => Promise<void>;
    /**
     * POST /auth/forgot-password
     */
    forgotPassword: (req: Request, res: Response, next: NextFunction) => Promise<void>;
    /**
     * POST /auth/reset-password
     */
    resetPassword: (req: Request, res: Response, next: NextFunction) => Promise<void>;
}
//# sourceMappingURL=auth.controller.d.ts.map