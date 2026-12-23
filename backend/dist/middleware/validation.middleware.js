"use strict";
// Middleware Validasi Input: memastikan format data yang dikirim oleh pengguna pada payload request (login, register, update profil, simpan scan) sesuai aturan sebelum diproses controller.
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateUpdateProfile = exports.validateGoogleComplete = exports.validateGoogleAuth = exports.validateRegister = exports.validateResetPassword = exports.validateRegisterVerifyOtp = exports.validateRegisterSendOtp = exports.validateForgotPassword = exports.validateLogin = void 0;
const express_validator_1 = require("express-validator");
// Daftar nilai alergi makanan yang diizinkan dan diakui oleh sistem.
const VALID_ALLERGIES = ['kacang', 'telur', 'susu', 'ikan', 'udang', 'gandum', 'kedelai', 'lainnya'];
// Opsi "boleh kosong": nilai null, undefined, atau string kosong "" dianggap sah jika field opsional.
const EMPTY_OK = { nullable: true, checkFalsy: true };
// Aturan validasi data alergi makanan: array jenis alergi, teks catatan lainnya, dan status pengisian.
const allergyValidators = [
    (0, express_validator_1.body)('allergies')
        .optional({ nullable: true })
        .isArray()
        .withMessage('allergies harus berupa array'),
    (0, express_validator_1.body)('allergies.*')
        .optional({ nullable: true })
        .trim()
        .toLowerCase() // "Kacang" dari Flutter tetap diterima
        .isIn(VALID_ALLERGIES)
        .withMessage(`Nilai alergi tidak valid. Pilihan yang diizinkan: ${VALID_ALLERGIES.join(', ')}`),
    (0, express_validator_1.body)('allergyOther')
        .optional({ nullable: true })
        .isString()
        .trim()
        .isLength({ max: 100 })
        .withMessage('Keterangan alergi lainnya maksimal 100 karakter'),
    (0, express_validator_1.body)('allergyFilled')
        .optional({ nullable: true })
        .isBoolean()
        .withMessage('allergyFilled harus bernilai boolean'),
];
// Validasi formulir login: memastikan format email benar dan password tidak kosong.
exports.validateLogin = [
    (0, express_validator_1.body)('email')
        .isEmail()
        .withMessage('Format email tidak valid')
        .normalizeEmail({ gmail_remove_dots: false }),
    (0, express_validator_1.body)('password')
        .notEmpty()
        .withMessage('Password tidak boleh kosong'),
];
// Validasi permintaan lupa password: memastikan email valid.
exports.validateForgotPassword = [
    (0, express_validator_1.body)('email')
        .isEmail()
        .withMessage('Format email tidak valid')
        .normalizeEmail({ gmail_remove_dots: false }),
];
// Validasi pengiriman OTP registrasi.
exports.validateRegisterSendOtp = [
    (0, express_validator_1.body)('email')
        .isEmail()
        .withMessage('Format email tidak valid')
        .normalizeEmail({ gmail_remove_dots: false }),
];
// Validasi verifikasi OTP registrasi.
exports.validateRegisterVerifyOtp = [
    (0, express_validator_1.body)('email')
        .isEmail()
        .withMessage('Format email tidak valid')
        .normalizeEmail({ gmail_remove_dots: false }),
    (0, express_validator_1.body)('code')
        .isString()
        .trim()
        .matches(/^\d{6}$/)
        .withMessage('Kode OTP harus 6 digit angka'),
    (0, express_validator_1.body)('otp_token')
        .isString()
        .trim()
        .notEmpty()
        .withMessage('Token OTP tidak valid'),
];
// Validasi reset password: email valid, kode 6 digit, dan password baru minimal 8 karakter.
exports.validateResetPassword = [
    (0, express_validator_1.body)('email')
        .isEmail()
        .withMessage('Format email tidak valid')
        .normalizeEmail({ gmail_remove_dots: false }),
    (0, express_validator_1.body)('code')
        .optional({ nullable: true })
        .isString()
        .trim()
        .matches(/^\d{6}$/)
        .withMessage('Kode reset harus 6 digit angka'),
    (0, express_validator_1.body)('token')
        .optional({ nullable: true })
        .isString()
        .trim()
        .matches(/^\d{6}$/)
        .withMessage('Kode reset harus 6 digit angka'),
    (0, express_validator_1.body)('new_password')
        .optional({ nullable: true })
        .isLength({ min: 8 })
        .withMessage('Password baru minimal 8 karakter'),
    (0, express_validator_1.body)('password')
        .optional({ nullable: true })
        .isLength({ min: 8 })
        .withMessage('Password baru minimal 8 karakter'),
];
// Aturan validasi profil & lembaga (dipakai bersama oleh register dan completeGoogleProfile).
const profileFieldsValidators = [
    (0, express_validator_1.body)('gender')
        .optional(EMPTY_OK)
        .isIn(['L', 'P'])
        .withMessage('Jenis kelamin harus L atau P'),
    // min 0: peserta posyandu bisa balita (siswa sekolah tetap divalidasi min 5 di aplikasi)
    (0, express_validator_1.body)('age')
        .optional(EMPTY_OK)
        .isInt({ min: 0, max: 100 })
        .withMessage('Umur harus antara 0-100 tahun'),
    // Keberadaan SPPG dicek ke database di controller
    (0, express_validator_1.body)('sppg_id')
        .optional(EMPTY_OK)
        .isString()
        .trim()
        .notEmpty()
        .withMessage('Format sppg_id tidak valid'),
    // Keberadaan sekolah dicek ke database di controller ("Sekolah tidak ditemukan")
    (0, express_validator_1.body)('school_id')
        .optional(EMPTY_OK)
        .isString()
        .trim()
        .notEmpty()
        .withMessage('Format school_id tidak valid'),
    // sppg_code: pengganti sppg_id dari alur registrasi bertahap
    (0, express_validator_1.body)('sppg_code')
        .optional(EMPTY_OK)
        .isString()
        .trim()
        .notEmpty()
        .withMessage('Format kode SPPG tidak valid'),
    // new_institution: lembaga baru jika belum terdaftar
    (0, express_validator_1.body)('new_institution')
        .optional({ nullable: true })
        .isObject()
        .withMessage('new_institution harus berupa objek'),
    (0, express_validator_1.body)('new_institution.name')
        .optional({ nullable: true })
        .isString()
        .trim()
        .isLength({ min: 2, max: 200 })
        .withMessage('Nama lembaga harus antara 2-200 karakter'),
    (0, express_validator_1.body)('new_institution.level')
        .optional({ nullable: true })
        .isString()
        .trim()
        .isIn(['SD', 'SMP', 'SMA', 'SMK', 'Posyandu'])
        .withMessage('Jenjang lembaga tidak valid. Pilihan: SD, SMP, SMA, SMK, Posyandu'),
    (0, express_validator_1.body)('new_institution.city')
        .optional({ nullable: true })
        .isString()
        .trim()
        .isLength({ max: 100 })
        .withMessage('Kota maksimal 100 karakter'),
    ...allergyValidators,
];
// Validasi formulir registrasi: nama, format email, panjang minimal password, gender, umur, SPPG, dan data alergi.
exports.validateRegister = [
    (0, express_validator_1.body)('name')
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Nama harus antara 2-100 karakter'),
    (0, express_validator_1.body)('email')
        .isEmail()
        .withMessage('Format email tidak valid')
        .normalizeEmail({ gmail_remove_dots: false }),
    (0, express_validator_1.body)('password')
        .isLength({ min: 8 })
        .withMessage('Password minimal 8 karakter'),
    ...profileFieldsValidators,
];
// Validasi login/register menggunakan Google OAuth token.
exports.validateGoogleAuth = [
    (0, express_validator_1.body)('id_token')
        .isString()
        .withMessage('Token Google wajib berupa string')
        .trim()
        .notEmpty()
        .withMessage('Token Google wajib diisi'),
];
// Validasi kelengkapan data profil setelah login Google.
exports.validateGoogleComplete = [
    (0, express_validator_1.body)('name')
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Nama harus antara 2-100 karakter'),
    (0, express_validator_1.body)('gender')
        .isIn(['L', 'P'])
        .withMessage('Jenis kelamin harus L atau P'),
    (0, express_validator_1.body)('age')
        .isInt({ min: 0, max: 100 })
        .withMessage('Umur harus antara 0-100 tahun'),
    ...profileFieldsValidators,
];
// Validasi pembaruan profil pengguna: memeriksa format data alergi jika dikirim.
exports.validateUpdateProfile = [
    ...allergyValidators,
];
//# sourceMappingURL=validation.middleware.js.map