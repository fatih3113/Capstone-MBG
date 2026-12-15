"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const auth_middleware_1 = require("../middleware/auth.middleware");
const chat_controller_1 = require("../controllers/chat.controller");
const router = (0, express_1.Router)();
const controller = new chat_controller_1.ChatController();
const chatLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === 'production' ? 40 : 300,
    message: {
        success: false,
        message: 'Terlalu banyak pertanyaan dalam waktu singkat, coba lagi sebentar.',
    },
    skip: (req) => req.method === 'OPTIONS',
});
router.post('/', auth_middleware_1.authMiddleware, chatLimiter, controller.chat);
exports.default = router;
//# sourceMappingURL=chat.routes.js.map