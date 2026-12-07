"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const crypto_1 = __importDefault(require("crypto"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const express_validator_1 = require("express-validator");
const client_1 = require("@prisma/client");
const api_response_1 = require("../utils/api-response");
const logger_1 = require("../utils/logger");
const mailer_1 = require("../utils/mailer");
const allergy_1 = require("../utils/allergy");
const google_auth_1 = require("../utils/google-auth");
const registration_1 = require("../utils/registration");
const prisma = new client_1.PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'mbg_nutrition_secret_key_change_in_production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const BLOCKED_GOOGLE_ROLES = new Set(['admin', 'BGN_ADMIN', 'SPPG_ADMIN']);
const signUserToken = (user) => jsonwebtoken_1.default.sign({ userId: user.id, email: user.email }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
/** Cetak detail error validasi ke terminal (password & id_token disamarkan). */
const logValidationErrors = (label, errors) => {
    const detail = errors.map((e) => {
        const field = e.path ?? e.param;
        const masked = field === 'password' || field === 'id_token';
        return { field, message: e.msg, value: masked ? '***' : e.value };
    });
    logger_1.logger.warn(`${label}: ${JSON.stringify(detail)}`);
};
class AuthController {
    constructor() {
        /**
         * POST /auth/register
         */
        this.register = async (req, res, next) => {
            try {
                const errors = (0, express_validator_1.validationResult)(req);
                if (!errors.isEmpty()) {
                    logValidationErrors('[REGISTER] Validasi gagal', errors.array());
                    res.status(422).json(api_response_1.ApiResponse.validationError(errors.array()));
                    return;
                }
                const { name, email, password, school_id, sppg_id, sppg_code, class: className, gender, age, new_institution, } = req.body;
                // Data alergi
                const allergy = (0, allergy_1.parseAllergyInput)(req.body);
                if (!allergy.ok) {
                    logger_1.logger.warn(`[REGISTER] Data alergi ditolak: ${allergy.message}`);
                    res.status(422).json(api_response_1.ApiResponse.error(allergy.message, 422));
                    return;
                }
                // Cek email duplikat
                const existingUser = await prisma.user.findUnique({ where: { email } });
                if (existingUser) {
                    res.status(409).json(api_response_1.ApiResponse.error('Email sudah terdaftar', 409));
                    return;
                }
                // Resolusi SPPG memakai helper bersama
                const sppgRes = await (0, registration_1.resolveSppgId)(prisma, { sppg_code, sppg_id });
                if (!sppgRes.ok) {
                    res.status(422).json(api_response_1.ApiResponse.error(sppgRes.message, 422));
                    return;
                }
                const resolvedSppgId = sppgRes.sppgId;
                const passwordHash = await bcryptjs_1.default.hash(password, 12);
                // Transaksi: resolusi lembaga + pembuatan user
                const user = await prisma.$transaction(async (tx) => {
                    const { schoolId: resolvedSchoolId, schoolLevel } = await (0, registration_1.resolveInstitutionInTx)(tx, {
                        school_id,
                        new_institution,
                        resolvedSppgId,
                    });
                    return tx.user.create({
                        data: {
                            name,
                            email,
                            passwordHash,
                            authProvider: 'local',
                            schoolId: resolvedSchoolId,
                            schoolLevel,
                            sppgId: resolvedSppgId,
                            class_: className,
                            gender: gender || undefined,
                            age: age !== undefined && age !== null && age !== '' ? parseInt(age) : null,
                            ...(0, allergy_1.allergyDbFields)(allergy),
                        },
                        select: {
                            id: true, name: true, email: true,
                            class_: true, gender: true, age: true,
                            schoolId: true, schoolLevel: true, createdAt: true,
                        },
                    });
                });
                logger_1.logger.info(`New user registered: ${email}`);
                res.status(201).json(api_response_1.ApiResponse.success(user, 'Registrasi berhasil'));
            }
            catch (error) {
                if (error?.message?.startsWith('VALIDATION:')) {
                    const msg = error.message.replace('VALIDATION:', '');
                    res.status(422).json(api_response_1.ApiResponse.error(msg, 422));
                    return;
                }
                next(error);
            }
        };
        /**
         * POST /auth/login
         */
        this.login = async (req, res, next) => {
            try {
                const errors = (0, express_validator_1.validationResult)(req);
                if (!errors.isEmpty()) {
                    logValidationErrors('[LOGIN] Validasi gagal', errors.array());
                    res.status(422).json(api_response_1.ApiResponse.validationError(errors.array()));
                    return;
                }
                const { email, password } = req.body;
                const user = await prisma.user.findUnique({
                    where: { email },
                    include: {
                        school: { select: { name: true } },
                        sppg: { select: { nama: true, provinsi: true, kabupatenKota: true } },
                    },
                });
                if (!user) {
                    res.status(401).json(api_response_1.ApiResponse.error('Email atau password salah', 401));
                    return;
                }
                if (!user.passwordHash) {
                    res.status(401).json(api_response_1.ApiResponse.error('Akun ini terdaftar dengan Google. Gunakan tombol Lanjutkan dengan Google.', 401));
                    return;
                }
                if (user.accountStatus !== 'ACTIVE') {
                    res.status(403).json(api_response_1.ApiResponse.error('Akun Anda belum aktif atau ditolak', 403));
                    return;
                }
                const isPasswordValid = await bcryptjs_1.default.compare(password, user.passwordHash);
                if (!isPasswordValid) {
                    res.status(401).json(api_response_1.ApiResponse.error('Email atau password salah', 401));
                    return;
                }
                const token = signUserToken(user);
                const userData = (0, registration_1.formatAuthUserResponse)(user);
                const profileComplete = (0, registration_1.isProfileComplete)(user);
                logger_1.logger.info(`User logged in: ${email}`);
                res.json(api_response_1.ApiResponse.success({ token, user: userData, profile_complete: profileComplete }, 'Login berhasil'));
            }
            catch (error) {
                next(error);
            }
        };
        /**
         * POST /auth/google — Login / Register otomatis memakai Google ID token
         */
        this.googleAuth = async (req, res, next) => {
            try {
                const errors = (0, express_validator_1.validationResult)(req);
                if (!errors.isEmpty()) {
                    logValidationErrors('[GOOGLE AUTH] Validasi gagal', errors.array());
                    res.status(422).json(api_response_1.ApiResponse.validationError(errors.array()));
                    return;
                }
                const googleProfile = await (0, google_auth_1.verifyGoogleIdToken)(req.body.id_token);
                const userInclude = {
                    school: { select: { name: true } },
                    sppg: { select: { nama: true, provinsi: true, kabupatenKota: true } },
                };
                // 1. Cari berdasar googleId terlebih dahulu
                let user = await prisma.user.findUnique({
                    where: { googleId: googleProfile.googleId },
                    include: userInclude,
                });
                let isNewUser = false;
                if (!user) {
                    // 2. Cari berdasar email yang sudah terdaftar (case-insensitive)
                    const existingByEmail = await prisma.user.findFirst({
                        where: { email: { equals: googleProfile.email, mode: 'insensitive' } },
                        include: userInclude,
                    });
                    if (existingByEmail) {
                        if (BLOCKED_GOOGLE_ROLES.has(existingByEmail.role)) {
                            res.status(403).json(api_response_1.ApiResponse.error('Akun ini tidak dapat masuk lewat Google', 403));
                            return;
                        }
                        if (existingByEmail.accountStatus !== 'ACTIVE') {
                            res.status(403).json(api_response_1.ApiResponse.error('Akun Anda belum aktif atau ditolak', 403));
                            return;
                        }
                        // Tautkan googleId ke akun yang sudah ada (email_verified sudah dipastikan true)
                        user = await prisma.user.update({
                            where: { id: existingByEmail.id },
                            data: { googleId: googleProfile.googleId },
                            include: userInclude,
                        });
                    }
                    else {
                        // 3. Buat akun dasar baru (student, tanpa password)
                        user = await prisma.user.create({
                            data: {
                                name: googleProfile.name,
                                email: googleProfile.email,
                                googleId: googleProfile.googleId,
                                authProvider: 'google',
                                passwordHash: null,
                                role: 'student',
                                accountStatus: 'ACTIVE',
                            },
                            include: userInclude,
                        });
                        isNewUser = true;
                    }
                }
                else {
                    if (BLOCKED_GOOGLE_ROLES.has(user.role)) {
                        res.status(403).json(api_response_1.ApiResponse.error('Akun ini tidak dapat masuk lewat Google', 403));
                        return;
                    }
                    if (user.accountStatus !== 'ACTIVE') {
                        res.status(403).json(api_response_1.ApiResponse.error('Akun Anda belum aktif atau ditolak', 403));
                        return;
                    }
                }
                const token = signUserToken(user);
                const userData = (0, registration_1.formatAuthUserResponse)(user);
                const profileComplete = (0, registration_1.isProfileComplete)(user);
                logger_1.logger.info(`Google auth success for userId=${user.id} isNewUser=${isNewUser}`);
                res.json(api_response_1.ApiResponse.success({
                    token,
                    user: userData,
                    is_new_user: isNewUser,
                    profile_complete: profileComplete,
                }, isNewUser ? 'Akun Google berhasil dibuat' : 'Login dengan Google berhasil'));
            }
            catch (error) {
                if (error instanceof google_auth_1.GoogleAuthError) {
                    res.status(error.statusCode).json(api_response_1.ApiResponse.error(error.message, error.statusCode));
                    return;
                }
                next(error);
            }
        };
        /**
         * POST /auth/google/complete — Lengkapi Data Diri, Alergi, dan SPPG & Lembaga
         */
        this.completeGoogleProfile = async (req, res, next) => {
            try {
                const errors = (0, express_validator_1.validationResult)(req);
                if (!errors.isEmpty()) {
                    logValidationErrors('[GOOGLE COMPLETE] Validasi gagal', errors.array());
                    res.status(422).json(api_response_1.ApiResponse.validationError(errors.array()));
                    return;
                }
                const userId = req.userId;
                if (!userId) {
                    res.status(401).json(api_response_1.ApiResponse.error('Token autentikasi diperlukan', 401));
                    return;
                }
                const { name, school_id, sppg_id, sppg_code, class: className, gender, age, new_institution, } = req.body;
                // Data alergi wajib diisi saat melengkapi profil
                const allergy = (0, allergy_1.parseAllergyInput)(req.body);
                if (!allergy.ok) {
                    res.status(422).json(api_response_1.ApiResponse.error(allergy.message, 422));
                    return;
                }
                if (!allergy.provided) {
                    res.status(422).json(api_response_1.ApiResponse.error('Data alergi wajib diisi (pilih alergi atau Tidak ada alergi)', 422));
                    return;
                }
                // Resolusi SPPG wajib ada
                const sppgRes = await (0, registration_1.resolveSppgId)(prisma, { sppg_code, sppg_id });
                if (!sppgRes.ok) {
                    res.status(422).json(api_response_1.ApiResponse.error(sppgRes.message, 422));
                    return;
                }
                if (!sppgRes.sppgId) {
                    res.status(422).json(api_response_1.ApiResponse.error('Kode SPPG wajib diisi', 422));
                    return;
                }
                const resolvedSppgId = sppgRes.sppgId;
                if (!school_id && !new_institution) {
                    res.status(422).json(api_response_1.ApiResponse.error('Pilih sekolah/posyandu atau daftarkan lembaga baru', 422));
                    return;
                }
                const updatedUser = await prisma.$transaction(async (tx) => {
                    const current = await tx.user.findUnique({ where: { id: userId } });
                    if (!current) {
                        throw new Error('NOT_FOUND:Pengguna tidak ditemukan');
                    }
                    const { schoolId: resolvedSchoolId, schoolLevel } = await (0, registration_1.resolveInstitutionInTx)(tx, {
                        school_id,
                        new_institution,
                        resolvedSppgId,
                    });
                    return tx.user.update({
                        where: { id: userId },
                        data: {
                            name: String(name).trim(),
                            gender,
                            age: parseInt(age, 10),
                            class_: className ? String(className).trim() : null,
                            sppgId: resolvedSppgId,
                            schoolId: resolvedSchoolId,
                            schoolLevel,
                            ...(0, allergy_1.allergyDbFields)(allergy),
                        },
                        include: {
                            school: { select: { name: true } },
                            sppg: { select: { nama: true, provinsi: true, kabupatenKota: true } },
                        },
                    });
                });
                const userData = (0, registration_1.formatAuthUserResponse)(updatedUser);
                const profileComplete = (0, registration_1.isProfileComplete)(updatedUser);
                logger_1.logger.info(`Google user profile completed: userId=${userId}`);
                res.json(api_response_1.ApiResponse.success({ user: userData, profile_complete: profileComplete }, 'Profil berhasil dilengkapi'));
            }
            catch (error) {
                if (error?.message?.startsWith('NOT_FOUND:')) {
                    res.status(404).json(api_response_1.ApiResponse.error(error.message.replace('NOT_FOUND:', ''), 404));
                    return;
                }
                if (error?.message?.startsWith('VALIDATION:')) {
                    res.status(422).json(api_response_1.ApiResponse.error(error.message.replace('VALIDATION:', ''), 422));
                    return;
                }
                next(error);
            }
        };
        /**
         * POST /auth/logout
         */
        this.logout = async (_req, res) => {
            res.json(api_response_1.ApiResponse.success(null, 'Logout berhasil'));
        };
        /**
         * POST /auth/forgot-password
         */
        this.forgotPassword = async (req, res, next) => {
            try {
                const errors = (0, express_validator_1.validationResult)(req);
                if (!errors.isEmpty()) {
                    res.status(422).json(api_response_1.ApiResponse.validationError(errors.array()));
                    return;
                }
                const { email } = req.body;
                const neutralMessage = 'Jika email terdaftar, kode reset password telah dikirim';
                if (typeof email !== 'string' || !email.trim()) {
                    res.json(api_response_1.ApiResponse.success(null, neutralMessage));
                    return;
                }
                const normalizedEmail = email.trim().toLowerCase();
                const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
                // Akun Google / tanpa password / tidak aktif: balas pesan netral dan jangan membuat token reset
                if (user && user.passwordHash && user.authProvider !== 'google' && user.accountStatus === 'ACTIVE') {
                    const otpCode = crypto_1.default.randomInt(100000, 1000000).toString();
                    const resetTokenHash = crypto_1.default.createHash('sha256').update(otpCode).digest('hex');
                    const resetTokenExpires = new Date(Date.now() + 15 * 60 * 1000);
                    await prisma.user.update({
                        where: { id: user.id },
                        data: { resetTokenHash, resetTokenExpires },
                    });
                    try {
                        await (0, mailer_1.sendPasswordResetEmail)(user.email, user.name, otpCode);
                    }
                    catch (mailError) {
                        logger_1.logger.error(`[FORGOT-PASSWORD] Gagal mengirim email ke ${user.email}:`, mailError);
                    }
                    logger_1.logger.info(`Password reset requested for: ${user.email}`);
                }
                res.json(api_response_1.ApiResponse.success(null, neutralMessage));
            }
            catch (error) {
                next(error);
            }
        };
        /**
         * POST /auth/reset-password
         */
        this.resetPassword = async (req, res, next) => {
            try {
                const errors = (0, express_validator_1.validationResult)(req);
                if (!errors.isEmpty()) {
                    res.status(422).json(api_response_1.ApiResponse.validationError(errors.array()));
                    return;
                }
                const { email, code, token, new_password, password } = req.body ?? {};
                const otpCode = typeof code === 'string' && code.trim() ? code.trim() : typeof token === 'string' ? token.trim() : '';
                const newPassword = typeof new_password === 'string' && new_password.length > 0
                    ? new_password
                    : typeof password === 'string'
                        ? password
                        : '';
                if (!otpCode || !newPassword) {
                    res.status(422).json(api_response_1.ApiResponse.error('Kode reset dan password baru wajib diisi', 422));
                    return;
                }
                const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
                const user = normalizedEmail
                    ? await prisma.user.findUnique({ where: { email: normalizedEmail } })
                    : null;
                if (!user) {
                    res.status(400).json(api_response_1.ApiResponse.error('Kode reset tidak valid atau sudah kedaluwarsa', 400));
                    return;
                }
                // Akun Google / tanpa password: balas pesan netral dan jangan ubah akun
                if (!user.passwordHash || user.authProvider === 'google') {
                    res.json(api_response_1.ApiResponse.success(null, 'Jika permintaan valid, password berhasil diubah'));
                    return;
                }
                if (!user.resetTokenHash || !user.resetTokenExpires) {
                    res.status(400).json(api_response_1.ApiResponse.error('Kode reset tidak valid atau sudah kedaluwarsa', 400));
                    return;
                }
                if (user.resetTokenExpires.getTime() < Date.now()) {
                    await prisma.user.update({
                        where: { id: user.id },
                        data: { resetTokenHash: null, resetTokenExpires: null },
                    });
                    res.status(400).json(api_response_1.ApiResponse.error('Kode reset sudah kedaluwarsa. Silakan minta kode baru', 400));
                    return;
                }
                const providedHash = crypto_1.default.createHash('sha256').update(otpCode).digest();
                const storedHash = Buffer.from(user.resetTokenHash, 'hex');
                if (providedHash.length !== storedHash.length || !crypto_1.default.timingSafeEqual(providedHash, storedHash)) {
                    res.status(400).json(api_response_1.ApiResponse.error('Kode reset tidak valid', 400));
                    return;
                }
                const passwordHash = await bcryptjs_1.default.hash(newPassword, 12);
                await prisma.user.update({
                    where: { id: user.id },
                    data: {
                        passwordHash,
                        resetTokenHash: null,
                        resetTokenExpires: null,
                    },
                });
                logger_1.logger.info(`Password reset completed for: ${user.email}`);
                res.json(api_response_1.ApiResponse.success(null, 'Password berhasil diubah. Silakan login dengan password baru Anda'));
            }
            catch (error) {
                next(error);
            }
        };
    }
}
exports.AuthController = AuthController;
//# sourceMappingURL=auth.controller.js.map