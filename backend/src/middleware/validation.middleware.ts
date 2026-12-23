// Middleware Validasi Input: memastikan format data yang dikirim oleh pengguna pada payload request (login, register, update profil, simpan scan) sesuai aturan sebelum diproses controller.

import { body } from 'express-validator';

// Daftar nilai alergi makanan yang diizinkan dan diakui oleh sistem.
const VALID_ALLERGIES = ['kacang', 'telur', 'susu', 'ikan', 'udang', 'gandum', 'kedelai', 'lainnya'];

// Opsi "boleh kosong": nilai null, undefined, atau string kosong "" dianggap sah jika field opsional.
const EMPTY_OK = { nullable: true, checkFalsy: true } as const;

// Aturan validasi data alergi makanan: array jenis alergi, teks catatan lainnya, dan status pengisian.
const allergyValidators = [
  body('allergies')
    .optional({ nullable: true })
    .isArray()
    .withMessage('allergies harus berupa array'),
  body('allergies.*')
    .optional({ nullable: true })
    .trim()
    .toLowerCase() // "Kacang" dari Flutter tetap diterima
    .isIn(VALID_ALLERGIES)
    .withMessage(`Nilai alergi tidak valid. Pilihan yang diizinkan: ${VALID_ALLERGIES.join(', ')}`),
  body('allergyOther')
    .optional({ nullable: true })
    .isString()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Keterangan alergi lainnya maksimal 100 karakter'),
  body('allergyFilled')
    .optional({ nullable: true })
    .isBoolean()
    .withMessage('allergyFilled harus bernilai boolean'),
];

// Validasi formulir login: memastikan format email benar dan password tidak kosong.
export const validateLogin = [
  body('email')
    .isEmail()
    .withMessage('Format email tidak valid')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .notEmpty()
    .withMessage('Password tidak boleh kosong'),
];

// Validasi permintaan lupa password: memastikan email valid.
export const validateForgotPassword = [
  body('email')
    .isEmail()
    .withMessage('Format email tidak valid')
    .normalizeEmail({ gmail_remove_dots: false }),
];

// Validasi pengiriman OTP registrasi.
export const validateRegisterSendOtp = [
  body('email')
    .isEmail()
    .withMessage('Format email tidak valid')
    .normalizeEmail({ gmail_remove_dots: false }),
];

// Validasi verifikasi OTP registrasi.
export const validateRegisterVerifyOtp = [
  body('email')
    .isEmail()
    .withMessage('Format email tidak valid')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('code')
    .isString()
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('Kode OTP harus 6 digit angka'),
  body('otp_token')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Token OTP tidak valid'),
];

// Validasi reset password: email valid, kode 6 digit, dan password baru minimal 8 karakter.
export const validateResetPassword = [
  body('email')
    .isEmail()
    .withMessage('Format email tidak valid')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('code')
    .optional({ nullable: true })
    .isString()
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('Kode reset harus 6 digit angka'),
  body('token')
    .optional({ nullable: true })
    .isString()
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('Kode reset harus 6 digit angka'),
  body('new_password')
    .optional({ nullable: true })
    .isLength({ min: 8 })
    .withMessage('Password baru minimal 8 karakter'),
  body('password')
    .optional({ nullable: true })
    .isLength({ min: 8 })
    .withMessage('Password baru minimal 8 karakter'),
];

// Aturan validasi profil & lembaga (dipakai bersama oleh register dan completeGoogleProfile).
const profileFieldsValidators = [
  body('gender')
    .optional(EMPTY_OK)
    .isIn(['L', 'P'])
    .withMessage('Jenis kelamin harus L atau P'),
  // min 0: peserta posyandu bisa balita (siswa sekolah tetap divalidasi min 5 di aplikasi)
  body('age')
    .optional(EMPTY_OK)
    .isInt({ min: 0, max: 100 })
    .withMessage('Umur harus antara 0-100 tahun'),
  // Keberadaan SPPG dicek ke database di controller
  body('sppg_id')
    .optional(EMPTY_OK)
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Format sppg_id tidak valid'),
  // Keberadaan sekolah dicek ke database di controller ("Sekolah tidak ditemukan")
  body('school_id')
    .optional(EMPTY_OK)
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Format school_id tidak valid'),
  // sppg_code: pengganti sppg_id dari alur registrasi bertahap
  body('sppg_code')
    .optional(EMPTY_OK)
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Format kode SPPG tidak valid'),
  // new_institution: lembaga baru jika belum terdaftar
  body('new_institution')
    .optional({ nullable: true })
    .isObject()
    .withMessage('new_institution harus berupa objek'),
  body('new_institution.name')
    .optional({ nullable: true })
    .isString()
    .trim()
    .isLength({ min: 2, max: 200 })
    .withMessage('Nama lembaga harus antara 2-200 karakter'),
  body('new_institution.level')
    .optional({ nullable: true })
    .isString()
    .trim()
    .isIn(['SD', 'SMP', 'SMA', 'SMK', 'Posyandu'])
    .withMessage('Jenjang lembaga tidak valid. Pilihan: SD, SMP, SMA, SMK, Posyandu'),
  body('new_institution.city')
    .optional({ nullable: true })
    .isString()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Kota maksimal 100 karakter'),
  ...allergyValidators,
];

// Validasi formulir registrasi: nama, format email, panjang minimal password, gender, umur, SPPG, dan data alergi.
export const validateRegister = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Nama harus antara 2-100 karakter'),
  body('email')
    .isEmail()
    .withMessage('Format email tidak valid')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password minimal 8 karakter'),
  ...profileFieldsValidators,
];

// Validasi login/register menggunakan Google OAuth token.
export const validateGoogleAuth = [
  body('id_token')
    .isString()
    .withMessage('Token Google wajib berupa string')
    .trim()
    .notEmpty()
    .withMessage('Token Google wajib diisi'),
];

// Validasi kelengkapan data profil setelah login Google.
export const validateGoogleComplete = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Nama harus antara 2-100 karakter'),
  body('gender')
    .isIn(['L', 'P'])
    .withMessage('Jenis kelamin harus L atau P'),
  body('age')
    .isInt({ min: 0, max: 100 })
    .withMessage('Umur harus antara 0-100 tahun'),
  ...profileFieldsValidators,
];

// Validasi pembaruan profil pengguna: memeriksa format data alergi jika dikirim.
export const validateUpdateProfile = [
  ...allergyValidators,
];
