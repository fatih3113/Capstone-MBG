import nodemailer from 'nodemailer';
import { logger } from './logger';

export interface SendMailResult {
  sent: boolean;
  reason?: string;
}

interface MailPayload {
  to: string;
  subject: string;
  text: string;
  html: string;
  logLabel: string;
}

async function sendMail(payload: MailPayload): Promise<SendMailResult> {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const from =
    process.env.SMTP_FROM?.trim() ||
    `"MBG Nutrition" <${user || 'no-reply@mbgnutrition.id'}>`;

  if (process.env.NODE_ENV === 'test') {
    logger.info(`[MAILER] Mode test: melewati pengiriman SMTP (${payload.logLabel}) ke ${payload.to}`);
    return { sent: true };
  }

  if (!host || !user || !pass) {
    logger.warn(
      `[MAILER] SMTP belum dikonfigurasi (SMTP_HOST/SMTP_USER/SMTP_PASS kosong). Email ${payload.logLabel} untuk ${payload.to} tidak dikirim.`,
    );
    return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to: payload.to,
    subject: payload.subject,
    text: payload.text,
    html: payload.html,
  });

  logger.info(`[MAILER] Email ${payload.logLabel} terkirim ke ${payload.to}`);
  return { sent: true };
}

/**
 * Mengirim email berisi kode OTP 6 digit untuk reset password.
 */
export async function sendPasswordResetEmail(
  toEmail: string,
  userName: string,
  otpCode: string,
): Promise<SendMailResult> {
  const safeName = userName?.trim() || 'Pengguna';
  return sendMail({
    to: toEmail,
    logLabel: 'reset password',
    subject: 'Kode Reset Password - MBG Nutrition',
    text: [
      `Halo ${safeName},`,
      '',
      'Kami menerima permintaan untuk mengatur ulang password akun MBG Nutrition Anda.',
      `Kode verifikasi Anda: ${otpCode}`,
      '',
      'Kode ini berlaku selama 15 menit. Jangan bagikan kode ini kepada siapa pun.',
      'Jika Anda tidak meminta reset password, abaikan email ini.',
    ].join('\n'),
    html: `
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
    `,
  });
}

/**
 * Mengirim email berisi kode OTP 6 digit untuk verifikasi pendaftaran akun baru.
 */
export async function sendRegisterVerificationEmail(
  toEmail: string,
  otpCode: string,
  userName?: string,
): Promise<SendMailResult> {
  const safeName = userName?.trim() || 'Pengguna';
  return sendMail({
    to: toEmail,
    logLabel: 'verifikasi registrasi',
    subject: 'Kode Verifikasi Pendaftaran - MBG Nutrition',
    text: [
      `Halo ${safeName},`,
      '',
      'Gunakan kode berikut untuk memverifikasi email pendaftaran akun MBG Nutrition Anda:',
      `Kode verifikasi Anda: ${otpCode}`,
      '',
      'Kode ini berlaku selama 10 menit. Jangan bagikan kode ini kepada siapa pun.',
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #1f2937;">
        <h2 style="color: #16a34a;">Verifikasi Email Pendaftaran</h2>
        <p>Halo <strong>${safeName}</strong>,</p>
        <p>Masukkan kode verifikasi berikut di aplikasi MBG Nutrition untuk melanjutkan pendaftaran akun Anda:</p>
        <div style="margin: 24px 0; padding: 16px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; text-align: center;">
          <span style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #15803d;">${otpCode}</span>
        </div>
        <p style="font-size: 14px; color: #4b5563;">Kode ini berlaku selama <strong>10 menit</strong>. Jangan bagikan kode ini kepada siapa pun.</p>
      </div>
    `,
  });
}

/**
 * Alias kompatibel untuk alur verifikasi registrasi yang sudah ada.
 */
export async function sendRegistrationOtpEmail(
  toEmail: string,
  userName: string,
  otpCode: string,
): Promise<SendMailResult> {
  return sendRegisterVerificationEmail(toEmail, otpCode, userName);
}
