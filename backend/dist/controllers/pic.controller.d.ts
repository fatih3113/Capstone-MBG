import { Response, NextFunction } from 'express';
import { PicRequest } from '../middleware/pic.middleware';
export declare class PicController {
    /**
     * GET /api/v1/pic/dashboard
     * Ringkasan operasional harian untuk PIC Sekolah.
     */
    getDashboard: (req: PicRequest, res: Response, next: NextFunction) => Promise<void>;
    /**
     * GET /api/v1/pic/ompreng
     * Riwayat & rekap ompreng sekolah PIC.
     */
    getOmprengLogs: (req: PicRequest, res: Response, next: NextFunction) => Promise<void>;
    /**
     * POST /api/v1/pic/ompreng/receive
     * Mencatat/memperbarui jumlah ompreng yang datang di sekolah.
     */
    receiveOmpreng: (req: PicRequest, res: Response, next: NextFunction) => Promise<void>;
    /**
     * POST /api/v1/pic/ompreng/return
     * Mencatat jumlah ompreng yang dikembalikan beserta rusak/hilang.
     */
    returnOmpreng: (req: PicRequest, res: Response, next: NextFunction) => Promise<void>;
    /**
     * POST /api/v1/pic/ompreng/scan
     * Meneruskan foto ompreng ke ml-service YOLO (best.pt) untuk menghitung jumlah ompreng otomatis.
     */
    scanOmpreng: (req: PicRequest, res: Response, next: NextFunction) => Promise<void>;
    /**
     * GET /api/v1/pic/allergies
     * Daftar siswa di sekolah PIC yang memiliki alergi makanan.
     */
    getSchoolAllergies: (req: PicRequest, res: Response, next: NextFunction) => Promise<void>;
    /**
     * GET /api/v1/pic/incidents
     * Riwayat laporan insiden keamanan pangan yang dikirim dari sekolah PIC.
     */
    getIncidents: (req: PicRequest, res: Response, next: NextFunction) => Promise<void>;
    /**
     * POST /api/v1/pic/incidents
     * Melaporkan insiden keamanan/kualitas pangan ke SPPG.
     */
    reportIncident: (req: PicRequest, res: Response, next: NextFunction) => Promise<void>;
}
//# sourceMappingURL=pic.controller.d.ts.map