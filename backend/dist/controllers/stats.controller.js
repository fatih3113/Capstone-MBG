"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StatsController = void 0;
const api_response_1 = require("../utils/api-response");
class StatsController {
    constructor() {
        /**
         * GET /stats/summary — Ringkasan ringkas aktivitas
         */
        this.getSummary = async (req, res, next) => {
            try {
                res.json(api_response_1.ApiResponse.success({
                    message: 'Statistik personal berbasis menu MBG aktif.',
                }));
            }
            catch (error) {
                next(error);
            }
        };
    }
}
exports.StatsController = StatsController;
//# sourceMappingURL=stats.controller.js.map