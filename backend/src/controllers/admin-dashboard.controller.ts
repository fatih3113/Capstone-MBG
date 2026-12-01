import { Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { ApiResponse } from '../utils/api-response';
import { JwtRequest } from '../middleware/auth.middleware';

const prisma = new PrismaClient();

export class AdminDashboardController {

  /**
   * GET /admin/dashboard
   * Ringkasan semua data untuk dashboard admin
   */
  overview = async (req: JwtRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { startDate, endDate } = req.query as Record<string, string>;
      const dateFilter: any = {};
      if (startDate) dateFilter.gte = new Date(startDate);
      if (endDate) dateFilter.lte = new Date(endDate);

      const [
        totalMenuRequests,
        totalFoodRatings,
        totalFeedbacks,
        avgRating,
        consumptionSummary,
        menuRequestsByStatus,
        topFavorites,
      ] = await Promise.all([
        prisma.menuRequest.count(
          startDate || endDate ? { where: { submittedAt: dateFilter } } : undefined
        ),
        prisma.foodRating.count(
          startDate || endDate ? { where: { ratedAt: dateFilter } } : undefined
        ),
        prisma.foodFeedback.count(
          startDate || endDate ? { where: { submittedAt: dateFilter } } : undefined
        ),

        // Rata-rata rating seluruh makanan
        prisma.foodRating.aggregate({
          _avg: { rating: true },
          where: startDate || endDate ? { ratedAt: dateFilter } : undefined,
        }),

        // Distribusi status konsumsi (bukan berat, hanya pilihan user)
        prisma.foodFeedback.groupBy({
          by: ['consumptionStatus'],
          _count: { id: true },
          where: startDate || endDate ? { submittedAt: dateFilter } : undefined,
        }),

        // Status usulan menu
        prisma.menuRequest.groupBy({
          by: ['status'],
          _count: { id: true },
        }),

        // Top 5 makanan favorit berdasarkan rata-rata rating
        prisma.foodRating.groupBy({
          by: ['foodName'],
          _avg: { rating: true },
          _count: { id: true },
          orderBy: [
            { _avg: { rating: 'desc' } },
            { _count: { id: 'desc' } },
          ],
          take: 5,
          where: startDate || endDate ? { ratedAt: dateFilter } : undefined,
        }),
      ]);

      res.json(ApiResponse.success({
        summary: {
          totalMenuRequests,
          totalFoodRatings,
          totalFeedbacks,
          avgFoodRating: Math.round((avgRating._avg.rating ?? 0) * 10) / 10,
        },
        menuRequestsByStatus: menuRequestsByStatus.map((s) => ({
          status: s.status,
          count: s._count.id,
        })),
        consumptionSummary: consumptionSummary.map((c) => ({
          status: c.consumptionStatus ?? 'tidak_diisi',
          count: c._count.id,
          note: 'Jumlah laporan pilihan pengguna, bukan berat sisa aktual',
        })),
        topFavorites: topFavorites.map((f, i) => ({
          rank: i + 1,
          foodName: f.foodName,
          avgRating: Math.round((f._avg.rating ?? 0) * 10) / 10,
          voteCount: f._count.id,
        })),
      }));
    } catch (error) {
      next(error);
    }
  };
}
