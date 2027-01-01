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
          role: true,
          schoolId: true,
          sppgId: true,
          schoolLevel: true,
          allergies: true,
          allergyOther: true,
          school: { select: { sppgId: true } },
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
      const timer = setTimeout(() => controller.abort(), 55000);

      try {
        const mlResp = await fetch(`${mlBase}/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: rawMessage,
            history,
            user_context: {
              name: user?.name,
              role: user?.role ?? 'student',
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

        const pendingActions: any[] = Array.isArray(mlData.pending_actions)
          ? mlData.pending_actions
          : [];
        const executedActions: Array<{ type: string; status: string; message: string }> = [];

        for (const act of pendingActions) {
          if (!act || typeof act !== 'object') continue;

          if (act.type === 'submit_menu_request') {
            const cleanName = String(act.menu_name || '').trim().replace(/\s+/g, ' ');
            const reason = act.reason ? String(act.reason).trim() : null;
            if (!cleanName) continue;

            const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
            const recentRequests = await prisma.menuRequest.findMany({
              where: { userId: req.userId!, submittedAt: { gte: sevenDaysAgo } },
              take: 20,
            });
            const hasDuplicate = recentRequests.some(
              (r) =>
                r.menuName.trim().replace(/\s+/g, ' ').toLowerCase() === cleanName.toLowerCase() &&
                r.status !== 'rejected',
            );
            if (hasDuplicate) {
              executedActions.push({
                type: 'submit_menu_request',
                status: 'blocked',
                message: `Usulan "${cleanName}" sudah pernah dikirim minggu ini.`,
              });
              continue;
            }
            if (recentRequests.length >= 2) {
              executedActions.push({
                type: 'submit_menu_request',
                status: 'blocked',
                message: 'Kuota usulan menu minggu ini sudah penuh (maksimal 2 usulan per minggu).',
              });
              continue;
            }

            await prisma.menuRequest.create({
              data: {
                userId: req.userId!,
                menuName: cleanName,
                reason,
                status: 'received',
              },
            });
            executedActions.push({
              type: 'submit_menu_request',
              status: 'success',
              message: `Usulan menu "${cleanName}" berhasil disimpan ke sistem.`,
            });
          } else if (act.type === 'report_food_incident') {
            const role = String(user?.role || '').toLowerCase();
            const allowedRoles = ['pic', 'pic_sekolah', 'admin', 'sppg_admin', 'bgn_admin'];
            const sppgId = user?.sppgId || user?.school?.sppgId;
            if (!allowedRoles.includes(role) || !sppgId) {
              executedActions.push({
                type: 'report_food_incident',
                status: 'blocked',
                message: 'Laporan insiden resmi hanya dapat dikirim oleh PIC Sekolah / Admin yang terhubung dengan SPPG.',
              });
              continue;
            }

            const description = String(act.description || '').trim();
            if (!description) continue;
            const severity = ['LOW', 'MEDIUM', 'HIGH'].includes(String(act.severity || '').toUpperCase())
              ? String(act.severity).toUpperCase()
              : 'LOW';
            const affectedCount = Math.max(0, Number(act.affected_count ?? 1) || 0);
            const now = new Date();
            const incidentDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

            await prisma.foodSafetyIncident.create({
              data: {
                sppgId,
                schoolId: user?.schoolId || null,
                reportedBy: req.userId!,
                incidentDate,
                severity,
                affectedCount,
                description,
                status: 'OPEN',
              },
            });
            executedActions.push({
              type: 'report_food_incident',
              status: 'success',
              message: `Laporan insiden (${severity}) berhasil dicatat ke dashboard SPPG.`,
            });
          }
        }

        let finalAnswer = String(mlData.answer || '');
        if (executedActions.length > 0) {
          const actionNotes = executedActions.map((a) => `• ${a.message}`).join('\n');
          finalAnswer = `${finalAnswer}\n\n[Status Aksi Agen]\n${actionNotes}`.trim();
        }

        res.json(
          ApiResponse.success({
            answer: finalAnswer,
            sources: Array.isArray(mlData.sources) ? mlData.sources : [],
            retrieval_mode: mlData.retrieval_mode ?? 'unknown',
            model: mlData.model ?? '',
            tools_used: Array.isArray(mlData.tools_used) ? mlData.tools_used : [],
            executed_actions: executedActions,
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
