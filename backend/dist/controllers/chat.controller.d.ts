import { Response, NextFunction } from 'express';
import { JwtRequest } from '../middleware/auth.middleware';
export declare class ChatController {
    /**
     * POST /api/v1/chat
     * Meneruskan pertanyaan pengguna ke layanan RAG di ml-service beserta konteks alergi & menu hari ini.
     */
    chat: (req: JwtRequest, res: Response, next: NextFunction) => Promise<void>;
}
//# sourceMappingURL=chat.controller.d.ts.map