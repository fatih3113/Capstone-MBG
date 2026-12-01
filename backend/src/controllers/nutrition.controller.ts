import { Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { ApiResponse } from '../utils/api-response';
import { JwtRequest } from '../middleware/auth.middleware';

const prisma = new PrismaClient();

export class NutritionController {

  /**
   * GET /nutrition?food_ids=id1,id2,...
   * Ambil data gizi untuk beberapa food sekaligus
   */
  getNutritionByFoodIds = async (req: JwtRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { food_ids } = req.query as Record<string, string>;
      if (!food_ids) {
        res.status(400).json(ApiResponse.error('Parameter food_ids wajib diisi', 400));
        return;
      }

      const ids = food_ids.split(',').map((id) => id.trim()).filter(Boolean);

      const nutritions = await prisma.nutrition.findMany({
        where: { foodId: { in: ids } },
        include: { food: { select: { id: true, name: true, category: true } } },
      });

      res.json(ApiResponse.success(nutritions));
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /nutrition/food/:foodId
   * Ambil data gizi berdasarkan foodId
   */
  getNutritionByFood = async (req: JwtRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const nutrition = await prisma.nutrition.findUnique({
        where: { foodId: req.params.foodId },
        include: { food: true },
      });

      if (!nutrition) {
        res.status(404).json(ApiResponse.error('Data gizi tidak ditemukan', 404));
        return;
      }

      res.json(ApiResponse.success(nutrition));
    } catch (error) {
      next(error);
    }
  };
}
