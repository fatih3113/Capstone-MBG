import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { ApiResponse } from '../utils/api-response';
import { JwtRequest } from '../middleware/auth.middleware';

const prisma = new PrismaClient();

/**
 * Tentukan filter sekolah untuk menu:
 *  1. Jika query ?school_id= diberikan → pakai itu.
 *  2. Jika tidak, pakai sekolah milik user (schoolId).
 *  3. Jika user hanya punya sppgId (hasil register) → semua sekolah di SPPG itu.
 *  4. Jika tidak ada sama sekali → tanpa filter (perilaku lama).
 */
async function buildSchoolFilter(req: JwtRequest): Promise<Record<string, any>> {
  const { school_id } = req.query;
  if (school_id) return { schoolId: school_id as string };

  if (req.userId) {
    const me = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { schoolId: true, sppgId: true },
    });
    if (me?.schoolId) return { schoolId: me.schoolId };
    if (me?.sppgId) return { school: { sppgId: me.sppgId } };
  }
  return {};
}

/** Hitung total nutrisi per hidangan menu berdasarkan takaran porsi (gram) */
function computeTotalNutrition(items: any[]) {
  let calories = 0;
  let protein = 0;
  let fat = 0;
  let carbs = 0;
  let fiber = 0;
  let calcium = 0;
  let iron = 0;

  for (const item of items) {
    const nut = item.food?.nutrition;
    const portion = item.portionGram || 100;
    const factor = portion / 100;
    if (nut) {
      calories += Number(nut.calories || 0) * factor;
      protein += Number(nut.protein || 0) * factor;
      fat += Number(nut.fat || 0) * factor;
      carbs += Number(nut.carbs || 0) * factor;
      fiber += Number(nut.fiber || 0) * factor;
      calcium += Number(nut.calcium || 0) * factor;
      iron += Number(nut.iron || 0) * factor;
    }
  }

  return {
    calories: Math.round(calories * 10) / 10,
    protein: Math.round(protein * 10) / 10,
    fat: Math.round(fat * 10) / 10,
    carbs: Math.round(carbs * 10) / 10,
    fiber: Math.round(fiber * 10) / 10,
    calcium: Math.round(calcium * 10) / 10,
    iron: Math.round(iron * 10) / 10,
  };
}

/** Panggil ML service untuk evaluasi 7 zat gizi */
async function getMlAssessment(sasaran: string, total: ReturnType<typeof computeTotalNutrition>) {
  try {
    const mlUrl = process.env.ML_SERVICE_URL || 'http://localhost:8000';
    const res = await fetch(`${mlUrl}/predict-status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sasaran,
        energi_kkal: total.calories,
        protein_g: total.protein,
        lemak_g: total.fat,
        karbohidrat_g: total.carbs,
        serat_g: total.fiber,
        kalsium_mg: total.calcium,
        besi_mg: total.iron,
      }),
      signal: AbortSignal.timeout(2000),
    });

    if (res.ok) {
      return await res.json();
    }
  } catch (err: any) {
    // ML offline / timeout: fallback
  }

  return {
    status_energi: 'belum_dapat_dinilai',
    status_protein: 'belum_dapat_dinilai',
    status_lemak: 'belum_dapat_dinilai',
    status_karbohidrat: 'belum_dapat_dinilai',
    status_serat: 'belum_dapat_dinilai',
    status_kalsium: 'belum_dapat_dinilai',
    status_besi: 'belum_dapat_dinilai',
    model_available: false,
    catatan: 'Layanan Machine Learning tidak aktif atau sedang memuat.',
  };
}

async function enrichMenu(menu: any) {
  const total = computeTotalNutrition(menu.items || []);
  const targetSasaran = menu.sasaran || (
    menu.school?.level === 'SMA' || menu.school?.level === 'SMK' ? 'sma_smk' :
    menu.school?.level === 'SMP' ? 'smp_mts' :
    menu.school?.level === 'SD' ? 'sd_4_6' : 'sma_smk'
  );
  const ml = await getMlAssessment(targetSasaran, total);

  return {
    ...menu,
    sasaran: targetSasaran,
    totalNutrition: total,
    mlAssessment: ml,
    sppgName: menu.school?.sppg?.nama || menu.school?.sppg?.name || 'SPPG Penyedia',
  };
}

export class MbgMenuController {

  /**
   * GET /mbg-menu — Menu mingguan (Senin-Jumat) dari sekolah/SPPG user
   */
  getWeeklyMenu = async (req: JwtRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const schoolFilter = await buildSchoolFilter(req);

      // Hitung awal minggu (Senin) hingga akhir minggu (Minggu)
      const monday = new Date();
      monday.setDate(monday.getDate() - (monday.getDay() || 7) + 1);
      monday.setHours(0, 0, 0, 0);

      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      sunday.setHours(23, 59, 59, 999);

      let menus = await prisma.mbgMenu.findMany({
        where: {
          ...schoolFilter,
          date: { gte: monday, lte: sunday },
        },
        include: {
          items: {
            include: {
              food: { include: { nutrition: true } },
            },
          },
          school: {
            include: { sppg: true },
          },
        },
        orderBy: { date: 'asc' },
      });

      // Fallback: jika minggu ini belum ada jadwal, tampilkan 5 jadwal terbaru untuk sekolah ini
      if (menus.length === 0) {
        menus = await prisma.mbgMenu.findMany({
          where: schoolFilter,
          include: {
            items: {
              include: {
                food: { include: { nutrition: true } },
              },
            },
            school: {
              include: { sppg: true },
            },
          },
          orderBy: { date: 'desc' },
          take: 5,
        });
        menus.reverse();
      }

      const enriched = await Promise.all(menus.map(enrichMenu));
      res.json(ApiResponse.success(enriched));
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /mbg-menu/today — Menu hari ini
   */
  getTodayMenu = async (req: JwtRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const schoolFilter = await buildSchoolFilter(req);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const menu = await prisma.mbgMenu.findFirst({
        where: {
          ...schoolFilter,
          date: today,
        },
        include: {
          items: {
            include: {
              food: { include: { nutrition: true } },
            },
          },
          school: {
            include: { sppg: true },
          },
        },
      });

      if (!menu) {
        res.status(404).json(ApiResponse.error('Menu hari ini tidak tersedia', 404));
        return;
      }

      const enriched = await enrichMenu(menu);
      res.json(ApiResponse.success(enriched));
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /mbg-menu/date/:date — Menu berdasarkan tanggal
   */
  getMenuByDate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const date = new Date(req.params.date);

      if (isNaN(date.getTime())) {
        res.status(400).json(ApiResponse.error('Format tanggal tidak valid. Gunakan YYYY-MM-DD', 400));
        return;
      }

      date.setHours(0, 0, 0, 0);

      const menu = await prisma.mbgMenu.findFirst({
        where: { date },
        include: {
          items: {
            include: {
              food: { include: { nutrition: true } },
            },
          },
          school: {
            include: { sppg: true },
          },
        },
      });

      if (!menu) {
        res.status(404).json(ApiResponse.error('Menu untuk tanggal ini tidak ditemukan', 404));
        return;
      }

      const enriched = await enrichMenu(menu);
      res.json(ApiResponse.success(enriched));
    } catch (error) {
      next(error);
    }
  };
}
