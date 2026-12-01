import { Response, NextFunction } from 'express';
import { JwtRequest } from '../middleware/auth.middleware';
export declare class NutritionController {
    /**
     * GET /nutrition?food_ids=id1,id2,...
     * Ambil data gizi untuk beberapa food sekaligus
     */
    getNutritionByFoodIds: (req: JwtRequest, res: Response, next: NextFunction) => Promise<void>;
    /**
     * GET /nutrition/food/:foodId
     * Ambil data gizi berdasarkan foodId
     */
    getNutritionByFood: (req: JwtRequest, res: Response, next: NextFunction) => Promise<void>;
}
//# sourceMappingURL=nutrition.controller.d.ts.map