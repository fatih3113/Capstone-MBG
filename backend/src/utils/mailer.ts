import nodemailer from 'nodemailer';
import { logger } from './logger';

export interface SendMailResult {
  sent: boolean;
  reason?: string;
}

/**
 * Mengirim email berisi kode OTP 6 digit untuk reset password.
 * Jika konfigurasi SMTP belum diisi, tidak melempar error agar endpoint tetap aman.
 */

export async function sendRegistrationOtpEmail(
  toEmail: string,
  userName: string,
  otpCode: string,
): Promise<SendMailResult> {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const from = process.env.SMTP_FROM?.trim()
    || `"MBG Nutrition" <${user || 'no-reply@mbgnutrition.id'}>`;

  if (!host || !user || !pass) {
    throw new Error('Konfigurasi SMTP belum lengkap');
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to: toEmail,
    subject: 'Verifikasi Email Registrasi - MBG Nutrition',
    text: [
      `Halo ${userName || 'Pengguna'},`,
      '',
      'Terima kasih telah mendaftar di MBG Nutrition.',
      `Kode verifikasi email Anda: ${otpCode}`,
      '',
      'Kode berlaku selama 5 menit.',
      'Jangan bagikan kode ini kepada siapa pun.',
    ].join('\n'),
    html: `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto">
        <h2>Verifikasi Email MBG Nutrition</h2>
        <p>Halo <b>${userName || 'Pengguna'}</b>,</p>
        <p>Gunakan kode berikut untuk memverifikasi email Anda:</p>
        <h1 style="letter-spacing:8px;color:#16a34a">${otpCode}</h1>
        <p>Kode berlaku selama 5 menit.</p>
      </div>
    `,
  });

  logger.info(`[MAILER] OTP registrasi terkirim ke ${toEmail}`);
  return { sent: true };
}


export async function sendPasswordResetEmail(
  toEmail: string,
  userName: string,
  otpCode: string,
): Promise<SendMailResult> {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const from = process.env.SMTP_FROM?.trim() || `"MBG Nutrition" <${user || 'no-reply@mbgnutrition.id'}>`;

  if (!host || !user || !pass) {
    logger.warn(
      `[MAILER] SMTP belum dikonfigurasi (SMTP_HOST/SMTP_USER/SMTP_PASS kosong). Email reset password untuk ${toEmail} tidak dikirim.`,
    );
    return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  

  const transporter = nodemailer.createTransport({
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

  logger.info(`[MAILER] Email reset password terkirim ke ${toEmail}`);
  return { sent: true };
}
