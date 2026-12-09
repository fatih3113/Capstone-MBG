import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { ApiResponse } from '../utils/api-response';
import { JwtRequest } from '../middleware/auth.middleware';

const prisma = new PrismaClient();

export class MenuRequestController {

  /**
   * POST /reports/menu-requests
   * Siswa mengusulkan menu baru (maksimal 2 usulan per 7 hari + cegah duplikat aktif)
   */
  create = async (req: JwtRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawMenuName = typeof req.body?.menuName === 'string' ? req.body.menuName : '';
      const cleanName = rawMenuName.trim().replace(/\s+/g, ' ');
      const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : null;

      if (!cleanName) {
        res.status(400).json(ApiResponse.error('Nama menu wajib diisi', 400));
        return;
      }

      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      // 1. Cek duplikat menu aktif dalam 7 hari terakhir oleh siswa yang sama
      const recentRequests = await prisma.menuRequest.findMany({
        where: {
          userId: req.userId!,
          submittedAt: { gte: sevenDaysAgo },
        },
        orderBy: { submittedAt: 'desc' },
        take: 20,
      });

      const normalizedInput = cleanName.toLowerCase();
      const hasActiveDuplicate = recentRequests.some(
        (r) =>
          r.menuName.trim().replace(/\s+/g, ' ').toLowerCase() === normalizedInput &&
          r.status !== 'rejected',
      );
      if (hasActiveDuplicate) {
        res.status(400).json(
          ApiResponse.error(
            `Kamu sudah mengusulkan "${cleanName}" minggu ini dan masih dalam proses/tercatat.`,
            400,
          ),
        );
        return;
      }

      // 2. Cek batas kuota mingguan (maksimal 2 usulan dalam 7 hari terakhir)
      const weeklyCount = await prisma.menuRequest.count({
        where: {
          userId: req.userId!,
          submittedAt: { gte: sevenDaysAgo },
        },
      });

      if (weeklyCount >= 2) {
        res.status(429).json(
          ApiResponse.error(
            'Kuota usulan minggu ini habis (maksimal 2 usulan per minggu). Coba lagi minggu depan.',
            429,
          ),
        );
        return;
      }

      const record = await prisma.menuRequest.create({
        data: {
          userId: req.userId!,
          menuName: cleanName,
          reason: reason || null,
          status: 'received',
        },
      });

      res.status(201).json(ApiResponse.success(record, 'Usulan menu berhasil dikirim'));
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /reports/menu-requests/my
   * Siswa melihat riwayat usulan sendiri
   */
  listMine = async (req: JwtRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const records = await prisma.menuRequest.findMany({
        where: { userId: req.userId! },
        orderBy: { submittedAt: 'desc' },
      });
      res.json(ApiResponse.success(records));
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /reports/menu-requests (admin only)
   * Admin melihat semua usulan, dengan filter status & search
   */
  listAll = async (req: JwtRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { status, search, includeExpired, page = '1', limit = '20' } = req.query as Record<string, string>;
      const skip = (parseInt(page) - 1) * parseInt(limit);

      const where: any = {};
      if (includeExpired !== 'true') {
        where.submittedAt = { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) };
      }
      if (status) where.status = status;
      if (search) {
        where.OR = [
          { menuName: { contains: search, mode: 'insensitive' } },
          { reason: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [records, total] = await Promise.all([
        prisma.menuRequest.findMany({
          where,
          include: {
            user: { select: { id: true, name: true, email: true, schoolLevel: true } },
          },
          orderBy: { submittedAt: 'desc' },
          skip,
          take: parseInt(limit),
        }),
        prisma.menuRequest.count({ where }),
      ]);

      res.json(ApiResponse.success({ records, total, page: parseInt(page), limit: parseInt(limit) }));
    } catch (error) {
      next(error);
    }
  };

  /**
   * PATCH /reports/menu-requests/:id/status (admin only)
   * Admin mengubah status + catatan usulan
   */
  updateStatus = async (req: JwtRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { status, adminNote } = req.body;
      const validStatuses = ['received', 'reviewing', 'considered', 'approved', 'rejected'];
      if (!validStatuses.includes(status)) {
        res.status(400).json(ApiResponse.error('Status tidak valid', 400));
        return;
      }

      const record = await prisma.menuRequest.findUnique({ where: { id: req.params.id } });
      if (!record) {
        res.status(404).json(ApiResponse.error('Usulan tidak ditemukan', 404));
        return;
      }

      const updated = await prisma.menuRequest.update({
        where: { id: req.params.id },
        data: { status, adminNote: adminNote?.trim() ?? record.adminNote },
      });

      res.json(ApiResponse.success(updated, 'Status usulan diperbarui'));
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /reports/menu-requests/grouped
   * Mengelompokkan usulan menu yang sama (case-insensitive) beserta jumlah pengusul
   * dan status apakah pengguna saat ini sudah ikut mengusulkan (`votedByMe`).
   */
  groupedSummary = async (req: JwtRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const currentUser = await prisma.user.findUnique({
        where: { id: req.userId! },
        select: { role: true, sppgId: true },
      });

      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const where: Record<string, unknown> = {
        status: { not: 'rejected' },
        submittedAt: { gte: sevenDaysAgo },
      };
      if (currentUser?.role === 'student' && currentUser.sppgId) {
        where.user = { sppgId: currentUser.sppgId };
      }

      const rows = await prisma.menuRequest.findMany({
        where,
        select: { menuName: true, userId: true },
      });

      const groups = new Map<
        string,
        { menuName: string; userIds: Set<string>; total: number }
      >();

      for (const row of rows) {
        const cleanName = row.menuName.trim().replace(/\s+/g, ' ');
        if (!cleanName) continue;
        const key = cleanName.toLowerCase();
        const existing = groups.get(key);
        if (existing) {
          existing.total += 1;
          existing.userIds.add(row.userId);
        } else {
          groups.set(key, {
            menuName: cleanName,
            userIds: new Set([row.userId]),
            total: 1,
          });
        }
      }

      const result = Array.from(groups.values())
        .sort((a, b) => b.total - a.total)
        .slice(0, 20)
        .map((g) => ({
          menuName: g.menuName,
          _count: { id: g.total },
          count: g.total,
          votedByMe: g.userIds.has(req.userId!),
        }));

      res.json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /reports/menu-requests/export?startDate=&endDate= (admin only)
   * Ekspor CSV permintaan menu
   */
  exportCsv = async (req: JwtRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { startDate, endDate } = req.query as Record<string, string>;
      const where: any = {};
      if (startDate) where.submittedAt = { ...where.submittedAt, gte: new Date(startDate) };
      if (endDate) where.submittedAt = { ...where.submittedAt, lte: new Date(endDate) };

      const records = await prisma.menuRequest.findMany({
        where,
        include: { user: { select: { name: true, email: true, schoolLevel: true } } },
        orderBy: { submittedAt: 'desc' },
      });

      const header = 'Tanggal,Nama Pengguna,Email,Jenjang,Menu Diusulkan,Alasan,Status,Catatan Admin\n';
      const rows = records.map((r) =>
        [
          r.submittedAt.toISOString(),
          `"${r.user.name}"`,
          r.user.email,
          r.user.schoolLevel ?? '',
          `"${r.menuName}"`,
          `"${r.reason ?? ''}"`,
          r.status,
          `"${r.adminNote ?? ''}"`,
        ].join(',')
      );

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="menu_requests.csv"');
      res.send('\uFEFF' + header + rows.join('\n'));
    } catch (error) {
      next(error);
    }
  };
}
