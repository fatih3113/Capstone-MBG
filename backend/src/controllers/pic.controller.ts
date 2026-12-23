import { Response, NextFunction } from 'express';
import axios from 'axios';
import FormData from 'form-data';
import { PrismaClient } from '@prisma/client';
import { validationResult } from 'express-validator';
import { PicRequest } from '../middleware/pic.middleware';
import { ApiResponse } from '../utils/api-response';
import { logger } from '../utils/logger';

const prisma = new PrismaClient();

/** Mengembalikan Date UTC tengah malam dari tanggal WIB (YYYY-MM-DD) agar cocok kolom @db.Date. */
function parseDateOnly(raw?: unknown): Date {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return new Date(`${raw.trim()}T00:00:00.000Z`);
  }
  const wibNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const ymd = wibNow.toISOString().slice(0, 10);
  return new Date(`${ymd}T00:00:00.000Z`);
}

function serializeLog(log: any) {
  return {
    id: log.id,
    school_id: log.schoolId,
    school_name: log.school?.name ?? null,
    sppg_id: log.sppgId,
    pic_user_id: log.picUserId,
    pic_name: log.picUser?.name ?? null,
    date: log.date instanceof Date ? log.date.toISOString().slice(0, 10) : String(log.date).slice(0, 10),
    received_count: log.receivedCount,
    received_at: log.receivedAt ? log.receivedAt.toISOString() : null,
    food_condition: log.foodCondition,
    received_notes: log.receivedNotes,
    returned_count: log.returnedCount,
    damaged_count: log.damagedCount,
    missing_count: log.missingCount,
    returned_at: log.returnedAt ? log.returnedAt.toISOString() : null,
    returned_notes: log.returnedNotes,
    status: log.status,
    created_at: log.createdAt ? log.createdAt.toISOString() : null,
    updated_at: log.updatedAt ? log.updatedAt.toISOString() : null,
  };
}

export class PicController {
  /**
   * GET /api/v1/pic/dashboard
   * Ringkasan operasional harian untuk PIC Sekolah.
   */
  getDashboard = async (req: PicRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pic = req.picUser!;
      const today = parseDateOnly();
      const thirtyDaysAgo = new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000);

      const [school, todayMenu, studentCount, allergyCount, todayLog, recentLogs] =
        await Promise.all([
          prisma.school.findUnique({
            where: { id: pic.schoolId },
            select: {
              id: true,
              name: true,
              level: true,
              city: true,
              address: true,
              sppg: { select: { id: true, nama: true, kontak: true } },
            },
          }),
          prisma.mbgMenu.findUnique({
            where: { schoolId_date: { schoolId: pic.schoolId, date: today } },
            include: {
              items: {
                include: {
                  food: {
                    select: { id: true, name: true, category: true, imageUrl: true },
                  },
                },
              },
            },
          }),
          prisma.user.count({
            where: { role: 'student', schoolId: pic.schoolId, accountStatus: 'ACTIVE' },
          }),
          prisma.user.count({
            where: {
              role: 'student',
              schoolId: pic.schoolId,
              accountStatus: 'ACTIVE',
              allergies: { isEmpty: false },
            },
          }),
          prisma.omprengLog.findUnique({
            where: { schoolId_date: { schoolId: pic.schoolId, date: today } },
            include: {
              school: { select: { name: true } },
              picUser: { select: { name: true } },
            },
          }),
          prisma.omprengLog.findMany({
            where: { schoolId: pic.schoolId, date: { gte: thirtyDaysAgo } },
            select: {
              receivedCount: true,
              returnedCount: true,
              damagedCount: true,
              missingCount: true,
            },
          }),
        ]);

      const summary30d = recentLogs.reduce(
        (acc, item) => {
          acc.total_received += item.receivedCount;
          acc.total_returned += item.returnedCount ?? 0;
          acc.total_damaged += item.damagedCount;
          acc.total_missing += item.missingCount;
          return acc;
        },
        { total_received: 0, total_returned: 0, total_damaged: 0, total_missing: 0 },
      );

      res.json(
        ApiResponse.success({
          today: today.toISOString().slice(0, 10),
          school,
          student_count: studentCount,
          allergy_student_count: allergyCount,
          today_menu: todayMenu
            ? {
                id: todayMenu.id,
                day_name: todayMenu.dayName,
                sasaran: todayMenu.sasaran,
                items: todayMenu.items.map((it) => ({
                  food_id: it.food.id,
                  name: it.food.name,
                  category: it.food.category,
                  portion_gram: it.portionGram,
                })),
              }
            : null,
          today_ompreng: todayLog ? serializeLog(todayLog) : null,
          summary_30d: summary30d,
        }),
      );
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/v1/pic/ompreng
   * Riwayat & rekap ompreng sekolah PIC.
   */
  getOmprengLogs = async (req: PicRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pic = req.picUser!;
      const startDate = req.query.start_date ? parseDateOnly(req.query.start_date) : undefined;
      const endDate = req.query.end_date ? parseDateOnly(req.query.end_date) : undefined;
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));

      const where: any = { schoolId: pic.schoolId };
      if (startDate || endDate) {
        where.date = {};
        if (startDate) where.date.gte = startDate;
        if (endDate) where.date.lte = endDate;
      }

      const logs = await prisma.omprengLog.findMany({
        where,
        orderBy: { date: 'desc' },
        take: limit,
        include: {
          school: { select: { name: true } },
          picUser: { select: { name: true } },
        },
      });

      const summary = logs.reduce(
        (acc, item) => {
          acc.total_days += 1;
          acc.total_received += item.receivedCount;
          acc.total_returned += item.returnedCount ?? 0;
          acc.total_damaged += item.damagedCount;
          acc.total_missing += item.missingCount;
          return acc;
        },
        {
          total_days: 0,
          total_received: 0,
          total_returned: 0,
          total_damaged: 0,
          total_missing: 0,
        },
      );

      res.json(
        ApiResponse.success({
          summary,
          records: logs.map(serializeLog),
        }),
      );
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/pic/ompreng/receive
   * Mencatat/memperbarui jumlah ompreng yang datang di sekolah.
   */
  receiveOmpreng = async (req: PicRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(422).json(ApiResponse.validationError(errors.array()));
        return;
      }

      const pic = req.picUser!;
      const targetDate = parseDateOnly(req.body.date);
      const receivedCount = Number(req.body.received_count);
      const foodCondition =
        req.body.food_condition === 'BERMASALAH' ? 'BERMASALAH' : 'BAIK';
      const receivedNotes =
        typeof req.body.received_notes === 'string' && req.body.received_notes.trim()
          ? req.body.received_notes.trim()
          : null;

      const existing = await prisma.omprengLog.findUnique({
        where: { schoolId_date: { schoolId: pic.schoolId, date: targetDate } },
      });

      let status = 'RECEIVED';
      let missingCount = 0;
      if (existing && existing.returnedCount !== null) {
        missingCount = Math.max(
          0,
          receivedCount - existing.returnedCount - existing.damagedCount,
        );
        status =
          missingCount > 0 ||
          existing.damagedCount > 0 ||
          existing.returnedCount !== receivedCount
            ? 'DISCREPANCY'
            : 'RETURNED';
      }

      const saved = existing
        ? await prisma.omprengLog.update({
            where: { id: existing.id },
            data: {
              picUserId: pic.id,
              receivedCount,
              receivedAt: existing.receivedAt ?? new Date(),
              foodCondition,
              receivedNotes,
              missingCount,
              status,
            },
            include: {
              school: { select: { name: true } },
              picUser: { select: { name: true } },
            },
          })
        : await prisma.omprengLog.create({
            data: {
              schoolId: pic.schoolId,
              sppgId: pic.sppgId,
              picUserId: pic.id,
              date: targetDate,
              receivedCount,
              receivedAt: new Date(),
              foodCondition,
              receivedNotes,
              status: 'RECEIVED',
            },
            include: {
              school: { select: { name: true } },
              picUser: { select: { name: true } },
            },
          });

      logger.info(
        `[PIC] Ompreng datang dicatat: school=${pic.schoolId} date=${targetDate.toISOString().slice(0, 10)} count=${receivedCount}`,
      );

      res.json(
        ApiResponse.success(
          serializeLog(saved),
          'Jumlah ompreng datang berhasil dicatat',
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/pic/ompreng/return
   * Mencatat jumlah ompreng yang dikembalikan beserta rusak/hilang.
   */
  returnOmpreng = async (req: PicRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(422).json(ApiResponse.validationError(errors.array()));
        return;
      }

      const pic = req.picUser!;
      const targetDate = parseDateOnly(req.body.date);
      const returnedCount = Number(req.body.returned_count);
      const damagedCount = Number(req.body.damaged_count ?? 0);
      const returnedNotes =
        typeof req.body.returned_notes === 'string' && req.body.returned_notes.trim()
          ? req.body.returned_notes.trim()
          : null;

      const existing = await prisma.omprengLog.findUnique({
        where: { schoolId_date: { schoolId: pic.schoolId, date: targetDate } },
      });

      if (!existing) {
        res.status(400).json(
          ApiResponse.error(
            'Catat jumlah ompreng datang terlebih dahulu sebelum mencatat pengembalian.',
            400,
          ),
        );
        return;
      }

      if (returnedCount + damagedCount > existing.receivedCount) {
        res.status(422).json(
          ApiResponse.error(
            `Jumlah dikembalikan + rusak (${returnedCount + damagedCount}) melebihi jumlah diterima (${existing.receivedCount}).`,
            422,
          ),
        );
        return;
      }

      const missingCount = Math.max(
        0,
        existing.receivedCount - returnedCount - damagedCount,
      );
      const status =
        missingCount > 0 || damagedCount > 0 || returnedCount !== existing.receivedCount
          ? 'DISCREPANCY'
          : 'RETURNED';

      const updated = await prisma.omprengLog.update({
        where: { id: existing.id },
        data: {
          picUserId: pic.id,
          returnedCount,
          damagedCount,
          missingCount,
          returnedAt: new Date(),
          returnedNotes,
          status,
        },
        include: {
          school: { select: { name: true } },
          picUser: { select: { name: true } },
        },
      });

      logger.info(
        `[PIC] Ompreng kembali dicatat: school=${pic.schoolId} date=${targetDate.toISOString().slice(0, 10)} returned=${returnedCount} damaged=${damagedCount} missing=${missingCount}`,
      );

      res.json(
        ApiResponse.success(
          serializeLog(updated),
          'Pengembalian ompreng berhasil dicatat',
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/pic/ompreng/scan
   * Meneruskan foto ompreng ke ml-service YOLO (best.pt) untuk menghitung jumlah ompreng otomatis.
   */
  scanOmpreng = async (req: PicRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json(ApiResponse.error('Foto ompreng wajib diunggah.', 400));
        return;
      }

      const mlBase = (process.env.ML_SERVICE_URL || 'http://localhost:8000').replace(/\/+$/, '');
      const form = new FormData();
      form.append('file', req.file.buffer, {
        filename: req.file.originalname || 'ompreng.jpg',
        contentType: req.file.mimetype || 'image/jpeg',
      });

      const mlResp = await axios.post(`${mlBase}/predict/count-ompreng`, form, {
        headers: form.getHeaders(),
        timeout: 45000,
      });

      const data = mlResp.data as {
        count?: number;
        avg_confidence?: number;
        detections?: unknown[];
        annotated_image_base64?: string | null;
      };

      res.json(
        ApiResponse.success(
          {
            count: data.count ?? 0,
            avg_confidence: data.avg_confidence ?? 0,
            detections: data.detections ?? [],
            annotated_image_base64: data.annotated_image_base64 ?? null,
          },
          `Terdeteksi ${data.count ?? 0} ompreng dari foto.`,
        ),
      );
    } catch (error: any) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        if (!status || status >= 500) {
          logger.error(`[PIC] Error scan ompreng ML service: ${error.message}`);
          res.status(503).json(
            ApiResponse.error(
              'Layanan AI hitung ompreng sedang tidak tersedia. Silakan isi jumlah secara manual.',
              503,
            ),
          );
          return;
        }
        res.status(status).json(
          ApiResponse.error(
            (error.response?.data as any)?.detail || 'Foto gagal diproses oleh AI.',
            status,
          ),
        );
        return;
      }
      next(error);
    }
  };

  /**
   * GET /api/v1/pic/allergies
   * Daftar siswa di sekolah PIC yang memiliki alergi makanan.
   */
  getSchoolAllergies = async (
    req: PicRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const pic = req.picUser!;
      const students = await prisma.user.findMany({
        where: {
          role: 'student',
          schoolId: pic.schoolId,
          accountStatus: 'ACTIVE',
          OR: [
            { allergies: { isEmpty: false } },
            { allergyOther: { not: null } },
          ],
        },
        orderBy: [{ class_: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          name: true,
          class_: true,
          allergies: true,
          allergyOther: true,
        },
      });

      res.json(
        ApiResponse.success({
          total: students.length,
          students: students.map((s) => ({
            id: s.id,
            name: s.name,
            class: s.class_,
            allergies: s.allergies,
            allergy_other: s.allergyOther,
          })),
        }),
      );
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/v1/pic/incidents
   * Riwayat laporan insiden keamanan pangan yang dikirim dari sekolah PIC.
   */
  getIncidents = async (req: PicRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pic = req.picUser!;
      const incidents = await prisma.foodSafetyIncident.findMany({
        where: { schoolId: pic.schoolId },
        orderBy: { createdAt: 'desc' },
        take: 30,
        select: {
          id: true,
          incidentDate: true,
          severity: true,
          affectedCount: true,
          description: true,
          status: true,
          createdAt: true,
        },
      });

      res.json(
        ApiResponse.success(
          incidents.map((i) => ({
            id: i.id,
            incident_date: i.incidentDate.toISOString().slice(0, 10),
            severity: i.severity,
            affected_count: i.affectedCount,
            description: i.description,
            status: i.status,
            created_at: i.createdAt.toISOString(),
          })),
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/pic/incidents
   * Melaporkan insiden keamanan/kualitas pangan ke SPPG.
   */
  reportIncident = async (req: PicRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(422).json(ApiResponse.validationError(errors.array()));
        return;
      }

      const pic = req.picUser!;
      if (!pic.sppgId) {
        res.status(400).json(
          ApiResponse.error('Sekolah Anda belum terhubung ke SPPG untuk menerima laporan.', 400),
        );
        return;
      }

      const incident = await prisma.foodSafetyIncident.create({
        data: {
          sppgId: pic.sppgId,
          schoolId: pic.schoolId,
          reportedBy: pic.id,
          incidentDate: parseDateOnly(req.body.incident_date),
          severity: ['LOW', 'MEDIUM', 'HIGH'].includes(req.body.severity)
            ? req.body.severity
            : 'LOW',
          affectedCount: Number(req.body.affected_count ?? 0),
          description: String(req.body.description).trim(),
          status: 'OPEN',
        },
      });

      res.status(201).json(
        ApiResponse.success(
          {
            id: incident.id,
            incident_date: incident.incidentDate.toISOString().slice(0, 10),
            severity: incident.severity,
            affected_count: incident.affectedCount,
            description: incident.description,
            status: incident.status,
          },
          'Laporan insiden berhasil dikirim ke SPPG',
        ),
      );
    } catch (error) {
      next(error);
    }
  };
}
