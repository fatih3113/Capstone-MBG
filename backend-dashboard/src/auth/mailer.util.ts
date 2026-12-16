import * as nodemailer from 'nodemailer';

export async function sendRegisterSppgOtpEmail(
  to: string,
  otpCode: string,
): Promise<void> {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const from =
    process.env.SMTP_FROM?.trim() ||
    `"MBG Nutrition Dashboard" <${user || 'no-reply@mbgnutrition.id'}>`;

  if (process.env.NODE_ENV === 'test') {
    return;
  }

  if (!host || !user || !pass) {
    throw new Error(
      'Konfigurasi SMTP server belum lengkap (SMTP_HOST/SMTP_USER/SMTP_PASS).',
    );
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to,
    subject: 'Kode Verifikasi Email Pendaftaran Admin SPPG - MBG Nutrition',
    text:
      `Halo,\n\n` +
      `Berikut kode OTP verifikasi email untuk pendaftaran akun Admin SPPG MBG Nutrition:\n\n` +
      `${otpCode}\n\n` +
      `Kode ini berlaku selama 10 menit. Jangan bagikan kode ini kepada siapa pun.\n`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
        <h2 style="color:#4f46e5;margin-top:0;">Verifikasi Email Pendaftaran SPPG</h2>
        <p style="color:#374151;font-size:14px;">Gunakan kode OTP berikut untuk memverifikasi alamat email Anda pada halaman pendaftaran Admin SPPG MBG Nutrition:</p>
        <div style="text-align:center;margin:24px 0;">
          <span style="display:inline-block;padding:12px 24px;font-size:28px;font-weight:bold;letter-spacing:6px;background:#eef2ff;color:#3730a3;border-radius:8px;border:1px solid #c7d2fe;">
            ${otpCode}
          </span>
        </div>
        <p style="color:#6b7280;font-size:12px;">Kode ini berlaku selama <strong>10 menit</strong>. Abaikan email ini jika Anda tidak merasa mendaftar.</p>
      </div>
    `,
  });
}
