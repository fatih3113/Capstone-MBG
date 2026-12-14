import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import app from '../index';
import * as mailer from '../utils/mailer';

const prisma = new PrismaClient();
const testSuffix = Date.now();
const localEmail = `pwreset_${testSuffix}@example.com`;
const googleEmail = `pwreset_google_${testSuffix}@example.com`;

describe('Forgot & Reset Password API', () => {
  let sendMailSpy: jest.SpyInstance;

  beforeAll(async () => {
    const sppg = await prisma.sppg.findFirst({ where: { isActive: true } });
    const school = sppg
      ? await prisma.school.findFirst({ where: { sppgId: sppg.id } })
      : await prisma.school.findFirst();

    await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Pengguna Reset Password',
        email: localEmail,
        password: 'OldPassword123',
        gender: 'L',
        age: 14,
        sppg_code: sppg?.kode ?? 'SPPG-3374-001',
        school_id: school?.id,
        allergies: [],
        allergy_filled: true,
      });

    await prisma.user.updateMany({
      where: { email: localEmail },
      data: { emailVerified: true },
    });

    await prisma.user.create({
      data: {
        name: 'Pengguna Google',
        email: googleEmail,
        passwordHash: null,
        googleId: `google-pw-${testSuffix}`,
        authProvider: 'google',
        role: 'student',
        accountStatus: 'ACTIVE',
      },
    });
  });

  beforeEach(() => {
    sendMailSpy = jest
      .spyOn(mailer, 'sendPasswordResetEmail')
      .mockResolvedValue({ sent: true });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [localEmail, googleEmail] } },
    });
    await prisma.$disconnect();
  });

  it('mengirim kode OTP 6 digit untuk akun lokal dan berhasil reset password', async () => {
    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: localEmail });

    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.success).toBe(true);
    expect(sendMailSpy).toHaveBeenCalledTimes(1);

    const otpCode = sendMailSpy.mock.calls[0][2] as string;
    expect(otpCode).toMatch(/^\d{6}$/);

    // Kode salah ditolak
    const wrongRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({
        email: localEmail,
        code: otpCode === '000000' ? '111111' : '000000',
        new_password: 'NewPassword123',
      });
    expect(wrongRes.status).toBe(400);

    // Kode benar berhasil mengubah password
    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({
        email: localEmail,
        code: otpCode,
        new_password: 'NewPassword123',
      });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.success).toBe(true);

    // Login password lama gagal, password baru berhasil
    const oldLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: localEmail, password: 'OldPassword123' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: localEmail, password: 'NewPassword123' });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.data.token).toBeTruthy();
  });

  it('menolak kode OTP yang sudah kedaluwarsa', async () => {
    await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: localEmail });

    const otpCode = sendMailSpy.mock.calls[0][2] as string;
    await prisma.user.update({
      where: { email: localEmail },
      data: { resetTokenExpires: new Date(Date.now() - 60_000) },
    });

    const res = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({
        email: localEmail,
        code: otpCode,
        new_password: 'AnotherPassword123',
      });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/kedaluwarsa/i);
  });

  it('membalas pesan netral untuk akun Google tanpa membuat token reset', async () => {
    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: googleEmail });

    expect(forgotRes.status).toBe(200);
    expect(sendMailSpy).not.toHaveBeenCalled();

    const googleUser = await prisma.user.findUnique({ where: { email: googleEmail } });
    expect(googleUser?.resetTokenHash).toBeNull();

    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({
        email: googleEmail,
        code: '123456',
        new_password: 'NewPassword123',
      });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.success).toBe(true);
  });
});
