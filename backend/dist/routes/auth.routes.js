"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const auth_controller_1 = require("../controllers/auth.controller");
const validation_middleware_1 = require("../middleware/validation.middleware");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
const controller = new auth_controller_1.AuthController();
const googleAuthLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === 'production' ? 30 : 300,
    message: {
        success: false,
        message: 'Terlalu banyak percobaan masuk dengan Google, coba lagi nanti.',
    },
    skip: (req) => req.method === 'OPTIONS',
});
const registerOtpLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === 'production' ? 10 : 100,
    message: {
        success: false,
        message: 'Terlalu banyak percobaan OTP. Coba lagi nanti.',
    },
    skip: (req) => req.method === 'OPTIONS',
});
const passwordResetLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === 'production' ? 15 : 200,
    message: {
        success: false,
        message: 'Terlalu banyak permintaan reset password, coba lagi nanti.',
    },
    skip: (req) => req.method === 'OPTIONS',
});
router.post('/register', validation_middleware_1.validateRegister, controller.register);
router.post('/register/send-otp', registerOtpLimiter, validation_middleware_1.validateRegisterSendOtp, controller.sendRegisterOtp);
router.post('/register/verify-otp', registerOtpLimiter, validation_middleware_1.validateRegisterVerifyOtp, controller.verifyRegisterOtp);
router.post('/verify-register', registerOtpLimiter, controller.verifyRegister);
router.post('/login', validation_middleware_1.validateLogin, controller.login);
router.post('/google', googleAuthLimiter, validation_middleware_1.validateGoogleAuth, controller.googleAuth);
router.post('/google/complete', auth_middleware_1.authMiddleware, validation_middleware_1.validateGoogleComplete, controller.completeGoogleProfile);
router.post('/logout', auth_middleware_1.authMiddleware, controller.logout);
router.post('/forgot-password', passwordResetLimiter, validation_middleware_1.validateForgotPassword, controller.forgotPassword);
router.post('/reset-password', passwordResetLimiter, validation_middleware_1.validateResetPassword, controller.resetPassword);
exports.default = router;
//# sourceMappingURL=auth.routes.js.map