"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendPasswordResetEmail = sendPasswordResetEmail;
const nodemailer_1 = __importDefault(require("nodemailer"));
const logger_1 = require("./logger");
/**
 * Mengirim email berisi kode OTP 6 digit untuk reset password.
 * Jika konfigurasi SMTP belum diisi, tidak melempar error agar endpoint tetap aman.
 */
async function sendPasswordResetEmail(toEmail, userName, otpCode) {
    const host = process.env.SMTP_HOST?.trim();
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim();
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;
    const from = process.env.SMTP_FROM?.trim() || `"MBG Nutrition" <${user || 'no-reply@mbgnutrition.id'}>`;
    if (!host || !user || !pass) {
        logger_1.logger.warn(`[MAILER] SMTP belum dikonfigurasi (SMTP_HOST/SMTP_USER/SMTP_PASS kosong). Email reset password untuk ${toEmail} tidak dikirim.`);
        return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
    }
    const transporter = nodemailer_1.default.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
    });
    const safeName = userName?.trim() || 'Pengguna';
    const subject = 'Kode Reset Password - MBG Nutrition';
    const text = [
        `Halo ${safeName},`,
        '',
        'Kami menerima permintaan untuk mengatur ulang password akun MBG Nutrition Anda.',
        `Kode verifikasi Anda: ${otpCode}`,
        '',
        'Kode ini berlaku selama 15 menit. Jangan bagikan kode ini kepada siapa pun.',
        'Jika Anda tidak meminta reset password, abaikan email ini.',
    ].join('\n');
    const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #1f2937;">
      <h2 style="color: #16a34a;">Reset Password MBG Nutrition</h2>
      <p>Halo <strong>${safeName}</strong>,</p>
      <p>Kami menerima permintaan untuk mengatur ulang password akun Anda. Gunakan kode verifikasi berikut pada aplikasi:</p>
      <div style="margin: 24px 0; padding: 16px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; text-align: center;">
        <span style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #15803d;">${otpCode}</span>
      </div>
      <p style="font-size: 14px; color: #4b5563;">Kode ini berlaku selama <strong>15 menit</strong>. Jangan bagikan kode ini kepada siapa pun.</p>
      <p style="font-size: 13px; color: #6b7280;">Jika Anda tidak meminta reset password, Anda dapat mengabaikan email ini.</p>
    </div>
  `;
    await transporter.sendMail({
        from,
        to: toEmail,
        subject,
        text,
        html,
    });
    logger_1.logger.info(`[MAILER] Email reset password terkirim ke ${toEmail}`);
    return { sent: true };
}
//# sourceMappingURL=mailer.js.map