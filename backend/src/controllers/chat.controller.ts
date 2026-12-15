import { Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { ApiResponse } from '../utils/api-response';
import { logger } from '../utils/logger';
import { JwtRequest } from '../middleware/auth.middleware';

const prisma = new PrismaClient();

export class ChatController {
  /**
   * POST /api/v1/chat
   * Meneruskan pertanyaan pengguna ke layanan RAG di ml-service beserta konteks alergi & menu hari ini.
   */
  chat = async (
    req: JwtRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      if (!rawMessage) {
        res.status(422).json(ApiResponse.error('Pertanyaan tidak boleh kosong', 422));
        return;
      }
      if (rawMessage.length > 2000) {
        res.status(422).json(ApiResponse.error('Pertanyaan maksimal 2000 karakter', 422));
        return;
      }

      const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
      const history = rawHistory
        .filter(
          (item: any) =>
            item &&
            typeof item.content === 'string' &&
            (item.role === 'user' || item.role === 'assistant'),
        )
        .slice(-6)
        .map((item: any) => ({
          role: item.role as string,
          content: item.content.trim().slice(0, 2000),
        }));

      const user = await prisma.user.findUnique({
        where: { id: req.userId! },
        select: {
          name: true,
          schoolId: true,
          schoolLevel: true,
          allergies: true,
          allergyOther: true,
        },
      });

      let todayMenuText: string | undefined;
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

        const mlData: any = await mlResp.json().catch(() => ({}));
        if (!mlResp.ok) {
          logger.error(`[CHAT] ml-service error ${mlResp.status}: ${JSON.stringify(mlData)}`);
          res.status(503).json(
            ApiResponse.error(
              'Asisten Gizi sedang mengalami gangguan sementara. Silakan coba lagi.',
              503,
            ),
          );
          return;
        }

        res.json(
          ApiResponse.success({
            answer: mlData.answer,
            sources: Array.isArray(mlData.sources) ? mlData.sources : [],
            retrieval_mode: mlData.retrieval_mode ?? 'unknown',
            model: mlData.model ?? '',
          }),
        );
      } catch (err: any) {
        clearTimeout(timer);
        logger.error(`[CHAT] Gagal menghubungi ml-service: ${err?.message || err}`);
        res.status(503).json(
          ApiResponse.error(
            'Layanan Asisten Gizi belum aktif. Pastikan ML Service berjalan di port 8000.',
            503,
          ),
        );
      }
    } catch (error) {
      next(error);
    }
  };
}
