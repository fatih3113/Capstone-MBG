"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatController = void 0;
const client_1 = require("@prisma/client");
const api_response_1 = require("../utils/api-response");
const logger_1 = require("../utils/logger");
const prisma = new client_1.PrismaClient();
class ChatController {
    constructor() {
        /**
         * POST /api/v1/chat
         * Meneruskan pertanyaan pengguna ke layanan RAG di ml-service beserta konteks alergi & menu hari ini.
         */
        this.chat = async (req, res, next) => {
            try {
                const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
                if (!rawMessage) {
                    res.status(422).json(api_response_1.ApiResponse.error('Pertanyaan tidak boleh kosong', 422));
                    return;
                }
                if (rawMessage.length > 2000) {
                    res.status(422).json(api_response_1.ApiResponse.error('Pertanyaan maksimal 2000 karakter', 422));
                    return;
                }
                const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
                const history = rawHistory
                    .filter((item) => item &&
                    typeof item.content === 'string' &&
                    (item.role === 'user' || item.role === 'assistant'))
                    .slice(-6)
                    .map((item) => ({
                    role: item.role,
                    content: item.content.trim().slice(0, 2000),
                }));
                const user = await prisma.user.findUnique({
                    where: { id: req.userId },
                    select: {
                        name: true,
                        schoolId: true,
                        schoolLevel: true,
                        allergies: true,
                        allergyOther: true,
                    },
                });
                let todayMenuText;
                if (user?.schoolId) {
                    const now = new Date();
                    const todayDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
                    const todayMenu = await prisma.mbgMenu.findFirst({
                        where: {
                            schoolId: user.schoolId,
                            date: todayDate,
                        },
                        include: {
                            items: {
                                include: {
                                    food: { select: { name: true, category: true } },
                                },
                            },
                        },
                    });
                    if (todayMenu && todayMenu.items.length > 0) {
                        todayMenuText = todayMenu.items
                            .map((i) => `${i.food.name} (${Math.round(i.portionGram)} g)`)
                            .join(', ');
                    }
                }
                const mlBase = (process.env.ML_SERVICE_URL || 'http://localhost:8000').replace(/\/+$/, '');
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), 30000);
                try {
                    const mlResp = await fetch(`${mlBase}/chat`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            message: rawMessage,
                            history,
                            user_context: {
                                name: user?.name,
                                school_level: user?.schoolLevel,
                                allergies: user?.allergies ?? [],
                                allergy_other: user?.allergyOther,
                                today_menu: todayMenuText,
                            },
                        }),
                        signal: controller.signal,
                    });
                    clearTimeout(timer);
                    const mlData = await mlResp.json().catch(() => ({}));
                    if (!mlResp.ok) {
                        logger_1.logger.error(`[CHAT] ml-service error ${mlResp.status}: ${JSON.stringify(mlData)}`);
                        res.status(503).json(api_response_1.ApiResponse.error('Asisten Gizi sedang mengalami gangguan sementara. Silakan coba lagi.', 503));
                        return;
                    }
                    res.json(api_response_1.ApiResponse.success({
                        answer: mlData.answer,
                        sources: Array.isArray(mlData.sources) ? mlData.sources : [],
                        retrieval_mode: mlData.retrieval_mode ?? 'unknown',
                        model: mlData.model ?? '',
                    }));
                }
                catch (err) {
                    clearTimeout(timer);
                    logger_1.logger.error(`[CHAT] Gagal menghubungi ml-service: ${err?.message || err}`);
                    res.status(503).json(api_response_1.ApiResponse.error('Layanan Asisten Gizi belum aktif. Pastikan ML Service berjalan di port 8000.', 503));
                }
            }
            catch (error) {
                next(error);
            }
        };
    }
}
exports.ChatController = ChatController;
//# sourceMappingURL=chat.controller.js.map