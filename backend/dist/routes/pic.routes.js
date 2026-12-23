"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_validator_1 = require("express-validator");
const multer_1 = __importDefault(require("multer"));
const auth_middleware_1 = require("../middleware/auth.middleware");
const pic_middleware_1 = require("../middleware/pic.middleware");
const pic_controller_1 = require("../controllers/pic.controller");
const router = (0, express_1.Router)();
const controller = new pic_controller_1.PicController();
const uploadScanImage = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        }
        else {
            cb(new Error('File harus berupa gambar (JPG/PNG).'));
        }
    },
});
router.use(auth_middleware_1.authMiddleware, pic_middleware_1.picMiddleware);
router.get('/dashboard', controller.getDashboard);
router.get('/ompreng', controller.getOmprengLogs);
router.post('/ompreng/scan', uploadScanImage.single('image'), controller.scanOmpreng);
router.post('/ompreng/receive', [
    (0, express_validator_1.body)('received_count')
        .isInt({ min: 0, max: 10000 })
        .withMessage('Jumlah ompreng diterima harus berupa angka bulat >= 0'),
    (0, express_validator_1.body)('food_condition')
        .optional()
        .isIn(['BAIK', 'BERMASALAH'])
        .withMessage('Kondisi makanan harus BAIK atau BERMASALAH'),
    (0, express_validator_1.body)('received_notes')
        .optional({ nullable: true })
        .isString()
        .isLength({ max: 500 })
        .withMessage('Catatan maksimal 500 karakter'),
    (0, express_validator_1.body)('date')
        .optional({ nullable: true })
        .matches(/^\d{4}-\d{2}-\d{2}$/)
        .withMessage('Format tanggal harus YYYY-MM-DD'),
], controller.receiveOmpreng);
router.post('/ompreng/return', [
    (0, express_validator_1.body)('returned_count')
        .isInt({ min: 0, max: 10000 })
        .withMessage('Jumlah ompreng dikembalikan harus berupa angka bulat >= 0'),
    (0, express_validator_1.body)('damaged_count')
        .optional()
        .isInt({ min: 0, max: 10000 })
        .withMessage('Jumlah ompreng rusak harus berupa angka bulat >= 0'),
    (0, express_validator_1.body)('returned_notes')
        .optional({ nullable: true })
        .isString()
        .isLength({ max: 500 })
        .withMessage('Catatan maksimal 500 karakter'),
    (0, express_validator_1.body)('date')
        .optional({ nullable: true })
        .matches(/^\d{4}-\d{2}-\d{2}$/)
        .withMessage('Format tanggal harus YYYY-MM-DD'),
], controller.returnOmpreng);
router.get('/allergies', controller.getSchoolAllergies);
router.get('/incidents', controller.getIncidents);
router.post('/incidents', [
    (0, express_validator_1.body)('severity')
        .optional()
        .isIn(['LOW', 'MEDIUM', 'HIGH'])
        .withMessage('Tingkat keparahan harus LOW, MEDIUM, atau HIGH'),
    (0, express_validator_1.body)('affected_count')
        .optional()
        .isInt({ min: 0, max: 10000 })
        .withMessage('Jumlah terdampak harus angka bulat >= 0'),
    (0, express_validator_1.body)('description')
        .trim()
        .isLength({ min: 5, max: 1000 })
        .withMessage('Deskripsi insiden minimal 5 karakter'),
    (0, express_validator_1.body)('incident_date')
        .optional({ nullable: true })
        .matches(/^\d{4}-\d{2}-\d{2}$/)
        .withMessage('Format tanggal harus YYYY-MM-DD'),
], controller.reportIncident);
exports.default = router;
//# sourceMappingURL=pic.routes.js.map