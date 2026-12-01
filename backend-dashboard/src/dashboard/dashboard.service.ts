import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { findAkgTarget, defaultSasaranFromLevel } from '../akg/akg.constants';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(startDate?: string, endDate?: string, sppgId?: string) {
    const dateFilter = this.buildDateFilter(startDate, endDate);

    // Filter per SPPG (Admin SPPG). Super Admin: sppgId undefined -> tanpa filter.
    const byUser = sppgId ? { user: { sppgId } } : {};
    const userScope = sppgId ? { sppgId } : {};
    const schoolScope = sppgId ? { sppgId } : {};

    const whereMenuRequest = { ...(dateFilter ? { submittedAt: dateFilter } : {}), ...byUser };
    const whereRating = { ...(dateFilter ? { ratedAt: dateFilter } : {}), ...byUser };
    const whereFeedback = { ...(dateFilter ? { submittedAt: dateFilter } : {}), ...byUser };
    const whereMenu = {
      ...(dateFilter ? { date: dateFilter } : {}),
      ...(sppgId ? { school: { sppgId } } : {}),
    };

    const [
      totalMenuRequests,
      totalFoodRatings,
      totalFeedbacks,
      totalMenusScheduled,
      avgRatingAgg,
      menuRequestsByStatus,
      consumptionDistribution,
      topFavorites,
      recentMenusRaw,
      posyanduCount,
      schoolCount,
      posyanduUsers,
      totalUsers,
      posyanduMenusCount,
    ] = await Promise.all([
      // Total usulan menu
      this.prisma.menuRequest.count({ where: whereMenuRequest }),

      // Total rating
      this.prisma.foodRating.count({ where: whereRating }),

      // Total feedback
      this.prisma.foodFeedback.count({ where: whereFeedback }),

      // Total jadwal menu MBG
      this.prisma.mbgMenu.count({ where: whereMenu }),

      // Rata-rata rating
      this.prisma.foodRating.aggregate({
        _avg: { rating: true },
        where: whereRating,
      }),

      // Distribusi status usulan menu
      this.prisma.menuRequest.groupBy({
        by: ['status'],
        _count: { id: true },
        where: whereMenuRequest,
        orderBy: { _count: { id: 'desc' } },
      }),

      // Distribusi status konsumsi
      this.prisma.foodFeedback.groupBy({
        by: ['consumptionStatus'],
        _count: { id: true },
        where: whereFeedback,
      }),

      // Top 5 makanan favorit
      this.prisma.foodRating.groupBy({
        by: ['foodName'],
        _count: { id: true },
        where: whereRating,
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),

      // 10 jadwal menu MBG terbaru
      this.prisma.mbgMenu.findMany({
        take: 10,
        orderBy: { date: 'desc' },
        where: whereMenu,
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

      // ── Ringkasan per lembaga ──────────────────────────────
      // Jumlah lembaga Posyandu
      this.prisma.school.count({ where: { level: 'Posyandu', ...schoolScope } }),

      // Jumlah lembaga Sekolah (selain Posyandu)
      this.prisma.school.count({ where: { level: { not: 'Posyandu' }, ...schoolScope } }),

      // Pengguna Posyandu
      this.prisma.user.count({ where: { role: 'student', schoolLevel: 'Posyandu', ...userScope } }),

      // Total pengguna mobile
      this.prisma.user.count({ where: { role: 'student', ...userScope } }),

      // Menu untuk Posyandu
      this.prisma.mbgMenu.count({
        where: {
          ...whereMenu,
          school: { level: 'Posyandu', ...schoolScope },
        },
      }),
    ]);

    // Evaluasi status gizi untuk recent menus
    let totalMenusMeetingTarget = 0;
    const recentMenus = recentMenusRaw.map((m) => {
      let totalCalories = 0;
      let totalProtein = 0;
      let totalCarbs = 0;
      let totalFat = 0;

      for (const item of m.items) {
        const nut = item.food.nutrition;
        const factor = (item.portionGram || 100) / 100;
        if (nut) {
          totalCalories += (nut.calories || 0) * factor;
          totalProtein += (nut.protein || 0) * factor;
          totalCarbs += (nut.carbs || 0) * factor;
          totalFat += (nut.fat || 0) * factor;
        }
      }

      const sasaranKey = (m as any).sasaran || defaultSasaranFromLevel(m.school?.level);
      const target = findAkgTarget(sasaranKey);

      let statusEnergi: 'di_bawah' | 'dalam_rentang' | 'di_atas' = 'di_bawah';
      if (target) {
        const tm = target.perMakan;
        if (totalCalories < tm.energiMin) statusEnergi = 'di_bawah';
        else if (totalCalories > tm.energiMax) statusEnergi = 'di_atas';
        else {
          statusEnergi = 'dalam_rentang';
          totalMenusMeetingTarget++;
        }
      }

      return {
        id: m.id,
        date: m.date.toISOString().split('T')[0],
        dayName: m.dayName,
        school: m.school,
        sasaran: sasaranKey,
        sasaranLabel: target?.sasaranLabel ?? sasaranKey,
        nutrition: {
          calories: Math.round(totalCalories * 10) / 10,
          protein: Math.round(totalProtein * 10) / 10,
          carbs: Math.round(totalCarbs * 10) / 10,
          fat: Math.round(totalFat * 10) / 10,
        },
        statusEnergi,
        foods: m.items.map((i) => i.food.name),
      };
    });

    const menusMeetingTargetPct =
      recentMenusRaw.length > 0
        ? +((totalMenusMeetingTarget / recentMenusRaw.length) * 100).toFixed(1)
        : 100;

    return {
      summary: {
        totalMenuRequests,
        totalFoodRatings,
        totalFeedbacks,
        totalMenusScheduled,
        menusMeetingTargetPct,
        avgFoodRating: avgRatingAgg._avg.rating
          ? +avgRatingAgg._avg.rating.toFixed(2)
          : null,
      },
      institutionSummary: {
        sekolah: {
          institutions: schoolCount,
          users: totalUsers - posyanduUsers,
          menus: totalMenusScheduled - posyanduMenusCount,
        },
        posyandu: {
          institutions: posyanduCount,
          users: posyanduUsers,
          menus: posyanduMenusCount,
        },
      },
      menuRequestsByStatus: menuRequestsByStatus.map((s) => ({
        status: s.status,
        count: s._count.id,
      })),
      consumptionSummary: consumptionDistribution.map((c) => ({
        status: c.consumptionStatus ?? 'tidak_diisi',
        count: c._count.id,
      })),
      topFavorites: topFavorites.map((f) => ({
        foodName: f.foodName,
        voteCount: f._count.id,
      })),
      recentMenus,
    };
  }

  private buildDateFilter(startDate?: string, endDate?: string) {
    if (!startDate && !endDate) return undefined;
    const filter: { gte?: Date; lte?: Date } = {};
    if (startDate) filter.gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.lte = end;
    }
    return filter;
  }
}
