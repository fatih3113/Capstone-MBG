import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { findAkgTarget, defaultSasaranFromLevel } from '../akg/akg.constants';

@Injectable()
export class NutritionReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Laporan Gizi Menu MBG per sekolah dan tanggal beserta status AKG
   */
  async findAll(
    params: {
      startDate?: string;
      endDate?: string;
      sasaran?: string;
      schoolLevel?: string;
      page?: number;
      limit?: number;
    },
    sppgId?: string,
  ) {
    const { startDate, endDate, sasaran, schoolLevel, page = 1, limit = 20 } = params;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (sppgId) where.school = { sppgId };
    if (schoolLevel) {
      where.school = { ...where.school, level: { contains: schoolLevel, mode: 'insensitive' } };
    }
    if (sasaran) {
      where.sasaran = { contains: sasaran, mode: 'insensitive' };
    }
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        where.date.lte = end;
      }
    }

    const [menus, total] = await Promise.all([
      this.prisma.mbgMenu.findMany({
        where,
        skip,
        take: limit,
        orderBy: { date: 'desc' },
        include: {
          school: { select: { id: true, name: true, level: true, city: true } },
          items: {
            include: {
              food: {
                select: {
                  id: true,
                  name: true,
                  category: true,
                  nutrition: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.mbgMenu.count({ where }),
    ]);

    const formatted = menus.map((m) => {
      // 1. Akumulasi gizi
      let totalKalori = 0;
      let totalProtein = 0;
      let totalLemak = 0;
      let totalKarbo = 0;
      let totalSerat = 0;
      let totalKalsium = 0;
      let totalBesi = 0;

      for (const item of m.items) {
        const nut = item.food.nutrition;
        const factor = (item.portionGram || 100) / 100;
        if (nut) {
          totalKalori += (nut.calories || 0) * factor;
          totalProtein += (nut.protein || 0) * factor;
          totalLemak += (nut.fat || 0) * factor;
          totalKarbo += (nut.carbs || 0) * factor;
          totalSerat += (nut.fiber || 0) * factor;
          totalKalsium += (nut.calcium || 0) * factor;
          totalBesi += (nut.iron || 0) * factor;
        }
      }

      // 2. Evaluasi target AKG
      const sasaranKey = (m as any).sasaran || defaultSasaranFromLevel(m.school?.level);
      const target = findAkgTarget(sasaranKey);

      let statusEnergi: 'di_bawah' | 'dalam_rentang' | 'di_atas' = 'di_bawah';
      let kriteriaTerpenuhi = 0;

      if (target) {
        const tm = target.perMakan;
        if (totalKalori < tm.energiMin) statusEnergi = 'di_bawah';
        else if (totalKalori > tm.energiMax) statusEnergi = 'di_atas';
        else {
          statusEnergi = 'dalam_rentang';
          kriteriaTerpenuhi++;
        }

        if (totalProtein >= tm.proteinMin && totalProtein <= tm.proteinMax) kriteriaTerpenuhi++;
        if (totalLemak >= tm.lemakMin && totalLemak <= tm.lemakMax) kriteriaTerpenuhi++;
        if (totalKarbo >= tm.karbohidratMin && totalKarbo <= tm.karbohidratMax) kriteriaTerpenuhi++;
        if (totalSerat >= tm.seratMin) kriteriaTerpenuhi++;
        if (totalKalsium >= tm.kalsiumMin) kriteriaTerpenuhi++;
        if (totalBesi >= tm.besiMin) kriteriaTerpenuhi++;
      }

      const round1 = (n: number) => Math.round(n * 10) / 10;

      return {
        id: m.id,
        date: m.date.toISOString().split('T')[0],
        dayName: m.dayName,
        school: m.school,
        sasaran: sasaranKey,
        sasaranLabel: target?.sasaranLabel ?? sasaranKey,
        targetPerMakan: target?.perMakan ?? null,
        nutrition: {
          calories: round1(totalKalori),
          protein: round1(totalProtein),
          fat: round1(totalLemak),
          carbs: round1(totalKarbo),
          fiber: round1(totalSerat),
          calcium: round1(totalKalsium),
          iron: round1(totalBesi),
        },
        statusEnergi,
        kriteriaTerpenuhi, // 0 - 7
        totalKriteria: 7,
        isMemenuhiTarget: statusEnergi === 'dalam_rentang',
        foods: m.items.map((i) => ({
          name: i.food.name,
          category: i.food.category,
          portionGram: i.portionGram,
        })),
        disclaimer: 'Status berlaku untuk satu kali makan MBG (30-35% AKG harian), bukan kecukupan gizi seharian.',
      };
    });

    return { records: formatted, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  /**
   * Export CSV Laporan Gizi Menu MBG
   */
  async exportCsv(startDate?: string, endDate?: string, sppgId?: string): Promise<string> {
    const res = await this.findAll({ startDate, endDate, limit: 1000 }, sppgId);
    const header = [
      'Tanggal',
      'Hari',
      'Sekolah / Lembaga',
      'Jenjang',
      'Sasaran AKG',
      'Energi (kkal)',
      'Status Energi MBG',
      'Protein (g)',
      'Lemak (g)',
      'Karbohidrat (g)',
      'Kriteria Terpenuhi',
      'Menu Disajikan',
    ].join(',');

    const rows = res.records.map((r) => [
      r.date,
      `"${r.dayName}"`,
      `"${r.school.name}"`,
      r.school.level,
      `"${r.sasaranLabel}"`,
      r.nutrition.calories,
      r.statusEnergi,
      r.nutrition.protein,
      r.nutrition.fat,
      r.nutrition.carbs,
      `"${r.kriteriaTerpenuhi}/7"`,
      `"${r.foods.map((f: any) => `${f.name} (${f.portionGram}g)`).join('; ')}"`,
    ].join(','));

    const disclaimer = '"*Status berlaku untuk satu kali makan MBG (30-35% AKG harian), bukan kecukupan gizi seharian."';
    return [header, ...rows, '', disclaimer].join('\n');
  }

  /**
   * Ringkasan Statistik Laporan Gizi Menu MBG
   */
  async getAggregateStats(startDate?: string, endDate?: string, sppgId?: string) {
    const res = await this.findAll({ startDate, endDate, limit: 5000 }, sppgId);
    const totalMenus = res.records.length;
    let totalKalori = 0;
    let totalProtein = 0;
    let totalCarbs = 0;
    let totalFat = 0;
    let menuMemenuhiCount = 0;

    for (const r of res.records) {
      totalKalori += r.nutrition.calories;
      totalProtein += r.nutrition.protein;
      totalCarbs += r.nutrition.carbs;
      totalFat += r.nutrition.fat;
      if (r.isMemenuhiTarget) menuMemenuhiCount++;
    }

    const avg = (sum: number) => (totalMenus > 0 ? +(sum / totalMenus).toFixed(1) : 0);

    return {
      totalMenusScheduled: totalMenus,
      menuMemenuhiTargetCount: menuMemenuhiCount,
      persentaseMemenuhiTarget: totalMenus > 0 ? +((menuMemenuhiCount / totalMenus) * 100).toFixed(1) : 0,
      avgCalories: avg(totalKalori),
      avgProtein: avg(totalProtein),
      avgCarbs: avg(totalCarbs),
      avgFat: avg(totalFat),
      disclaimer: 'Status berlaku untuk satu kali makan MBG (30-35% AKG harian), bukan kecukupan gizi seharian.',
    };
  }
}
