"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NutritionController = void 0;
const client_1 = require("@prisma/client");
const api_response_1 = require("../utils/api-response");
const prisma = new client_1.PrismaClient();
class NutritionController {
    constructor() {
        /**
         * GET /nutrition?food_ids=id1,id2,...
         * Ambil data gizi untuk beberapa food sekaligus
         */
        this.getNutritionByFoodIds = async (req, res, next) => {
            try {
                const { food_ids } = req.query;
                if (!food_ids) {
                    res.status(400).json(api_response_1.ApiResponse.error('Parameter food_ids wajib diisi', 400));
                    return;
                }
                const ids = food_ids.split(',').map((id) => id.trim()).filter(Boolean);
                const nutritions = await prisma.nutrition.findMany({
                    where: { foodId: { in: ids } },
                    include: { food: { select: { id: true, name: true, category: true } } },
                });
                res.json(api_response_1.ApiResponse.success(nutritions));
            }
            catch (error) {
                next(error);
            }
        };
        /**
         * GET /nutrition/food/:foodId
         * Ambil data gizi berdasarkan foodId
         */
        this.getNutritionByFood = async (req, res, next) => {
            try {
                const nutrition = await prisma.nutrition.findUnique({
                    where: { foodId: req.params.foodId },
                    include: { food: true },
                });
                if (!nutrition) {
                    res.status(404).json(api_response_1.ApiResponse.error('Data gizi tidak ditemukan', 404));
                    return;
                }
                res.json(api_response_1.ApiResponse.success(nutrition));
            }
            catch (error) {
                next(error);
            }
        };
    }
}
exports.NutritionController = NutritionController;
//# sourceMappingURL=nutrition.controller.js.map