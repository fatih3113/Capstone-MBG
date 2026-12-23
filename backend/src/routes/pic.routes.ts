import { Router } from 'express';
import { body } from 'express-validator';
import multer from 'multer';
import { authMiddleware } from '../middleware/auth.middleware';
import { picMiddleware } from '../middleware/pic.middleware';
import { PicController } from '../controllers/pic.controller';

const router = Router();
const controller = new PicController();

const uploadScanImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('File harus berupa gambar (JPG/PNG).'));
    }
  },
});

router.use(authMiddleware, picMiddleware);

router.get('/dashboard', controller.getDashboard);
router.get('/ompreng', controller.getOmprengLogs);
router.post('/ompreng/scan', uploadScanImage.single('image'), controller.scanOmpreng);

router.post(
  '/ompreng/receive',
  [
    body('received_count')
      .isInt({ min: 0, max: 10000 })
      .withMessage('Jumlah ompreng diterima harus berupa angka bulat >= 0'),
    body('food_condition')
      .optional()
      .isIn(['BAIK', 'BERMASALAH'])
      .withMessage('Kondisi makanan harus BAIK atau BERMASALAH'),
    body('received_notes')
      .optional({ nullable: true })
      .isString()
      .isLength({ max: 500 })
      .withMessage('Catatan maksimal 500 karakter'),
    body('date')
      .optional({ nullable: true })
      .matches(/^\d{4}-\d{2}-\d{2}$/)
      .withMessage('Format tanggal harus YYYY-MM-DD'),
  ],
  controller.receiveOmpreng,
);

router.post(
  '/ompreng/return',
  [
    body('returned_count')
      .isInt({ min: 0, max: 10000 })
      .withMessage('Jumlah ompreng dikembalikan harus berupa angka bulat >= 0'),
    body('damaged_count')
      .optional()
      .isInt({ min: 0, max: 10000 })
      .withMessage('Jumlah ompreng rusak harus berupa angka bulat >= 0'),
    body('returned_notes')
      .optional({ nullable: true })
      .isString()
      .isLength({ max: 500 })
      .withMessage('Catatan maksimal 500 karakter'),
    body('date')
      .optional({ nullable: true })
      .matches(/^\d{4}-\d{2}-\d{2}$/)
      .withMessage('Format tanggal harus YYYY-MM-DD'),
  ],
  controller.returnOmpreng,
);

router.get('/allergies', controller.getSchoolAllergies);
router.get('/incidents', controller.getIncidents);

router.post(
  '/incidents',
  [
    body('severity')
      .optional()
      .isIn(['LOW', 'MEDIUM', 'HIGH'])
      .withMessage('Tingkat keparahan harus LOW, MEDIUM, atau HIGH'),
    body('affected_count')
      .optional()
      .isInt({ min: 0, max: 10000 })
      .withMessage('Jumlah terdampak harus angka bulat >= 0'),
    body('description')
      .trim()
      .isLength({ min: 5, max: 1000 })
      .withMessage('Deskripsi insiden minimal 5 karakter'),
    body('incident_date')
      .optional({ nullable: true })
      .matches(/^\d{4}-\d{2}-\d{2}$/)
      .withMessage('Format tanggal harus YYYY-MM-DD'),
  ],
  controller.reportIncident,
);

export default router;
