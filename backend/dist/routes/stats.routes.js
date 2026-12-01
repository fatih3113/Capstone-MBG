"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const stats_controller_1 = require("../controllers/stats.controller");
const router = (0, express_1.Router)();
const ctrl = new stats_controller_1.StatsController();
// GET /api/v1/stats/summary — Ringkasan
router.get('/summary', auth_middleware_1.authMiddleware, ctrl.getSummary);
exports.default = router;
//# sourceMappingURL=stats.routes.js.map