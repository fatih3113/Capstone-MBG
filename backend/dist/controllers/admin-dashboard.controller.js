"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminDashboardController = void 0;
const client_1 = require("@prisma/client");
const api_response_1 = require("../utils/api-response");
const prisma = new client_1.PrismaClient();
class AdminDashboardController {
    constructor() {
        /**
         * GET /admin/dashboard
         * Ringkasan semua data untuk dashboard admin
         */
        this.overview = async (req, res, next) => {
            try {
                const { startDate, endDate } = req.query;
                const dateFilter = {};
                if (startDate)
                    dateFilter.gte = new Date(startDate);
                if (endDate)
                    dateFilter.lte = new Date(endDate);
                const [totalMenuRequests, totalFoodRatings, totalFeedbacks, avgRating, consumptionSummary, menuRequestsByStatus, topFavorites,] = await Promise.all([
                    prisma.menuRequest.count(startDate || endDate ? { where: { submittedAt: dateFilter } } : undefined),
                    prisma.foodRating.count(startDate || endDate ? { where: { ratedAt: dateFilter } } : undefined),
                    prisma.foodFeedback.count(startDate || endDate ? { where: { submittedAt: dateFilter } } : undefined),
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
                res.json(api_response_1.ApiResponse.success({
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
            }
            catch (error) {
                next(error);
            }
        };
    }
}
exports.AdminDashboardController = AdminDashboardController;
//# sourceMappingURL=admin-dashboard.controller.js.map