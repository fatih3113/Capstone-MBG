"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.picMiddleware = void 0;
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
/**
 * Middleware khusus role SCHOOL_PIC (PIC Sekolah).
 * Memastikan akun aktif, berperan SCHOOL_PIC, dan sudah terhubung ke satu sekolah.
 */
const picMiddleware = async (req, res, next) => {
    try {
        if (!req.userId) {
            res.status(401).json({ success: false, message: 'Autentikasi diperlukan' });
            return;
        }
        const user = await prisma.user.findUnique({
            where: { id: req.userId },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                accountStatus: true,
                schoolId: true,
                sppgId: true,
                school: { select: { sppgId: true } },
            },
        });
        if (!user) {
            res.status(401).json({ success: false, message: 'Akun tidak ditemukan' });
            return;
        }
        if (user.accountStatus !== 'ACTIVE') {
            res.status(403).json({
                success: false,
                message: 'Akun PIC Sekolah Anda belum aktif atau dinonaktifkan.',
            });
            return;
        }
        if (user.role !== 'SCHOOL_PIC') {
            res.status(403).json({
                success: false,
                message: 'Akses ditolak: fitur ini khusus untuk PIC Sekolah.',
            });
            return;
        }
        if (!user.schoolId) {
            res.status(403).json({
                success: false,
                message: 'Akun PIC Sekolah belum terhubung ke sekolah mana pun.',
            });
            return;
        }
        req.picUser = {
            id: user.id,
            name: user.name,
            email: user.email,
            schoolId: user.schoolId,
            sppgId: user.sppgId ?? user.school?.sppgId ?? null,
        };
        next();
    }
    catch (error) {
        next(error);
    }
};
exports.picMiddleware = picMiddleware;
//# sourceMappingURL=pic.middleware.js.map