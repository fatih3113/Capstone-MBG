import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import app from '../index';
import * as mailer from '../utils/mailer';

const prisma = new PrismaClient();
const testEmail = `regotp_${Date.now()}@example.com`;

describe('Register Step-1 Email OTP API', () => {
  let sendMailSpy: jest.SpyInstance;
  let sppgCode = 'SPPG-3374-001';
  let schoolId: string | undefined;

  beforeAll(async () => {
    const sppg = await prisma.sppg.findFirst({ where: { isActive: true } });
    if (sppg?.kode) sppgCode = sppg.kode;
    const school = sppg
      ? await prisma.school.findFirst({ where: { sppgId: sppg.id } })
      : await prisma.school.findFirst();
    schoolId = school?.id;
  });

  beforeEach(() => {
    sendMailSpy = jest
      .spyOn(mailer, 'sendRegisterVerificationEmail')
      .mockResolvedValue({ sent: true });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: testEmail } });
    await prisma.$disconnect();
  });

  it('mengirim OTP, memverifikasi kode, lalu mendaftar dan login tanpa OTP ulang', async () => {
    const sendRes = await request(app)
      .post('/api/v1/auth/register/send-otp')
      .send({ email: testEmail });

    expect(sendRes.status).toBe(200);
    expect(sendRes.body.success).toBe(true);
    const otpToken = sendRes.body.data.otp_token as string;
    expect(otpToken).toBeTruthy();

    expect(sendMailSpy).toHaveBeenCalledTimes(1);
    const otpCode = sendMailSpy.mock.calls[0][1] as string;
    expect(otpCode).toMatch(/^\d{6}$/);

    // Kode salah ditolak
    const wrongVerify = await request(app)
      .post('/api/v1/auth/register/verify-otp')
      .send({
        email: testEmail,
        code: otpCode === '000000' ? '111111' : '000000',
        otp_token: otpToken,
      });
    expect(wrongVerify.status).toBe(400);

    // Kode benar mengembalikan verification_token
    const verifyRes = await request(app)
      .post('/api/v1/auth/register/verify-otp')
      .send({
        email: testEmail,
        code: otpCode,
        otp_token: otpToken,
      });
    expect(verifyRes.status).toBe(200);
    const verificationToken = verifyRes.body.data.verification_token as string;
    expect(verificationToken).toBeTruthy();

    // Register dengan verification_token -> langsung terverifikasi
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Siswa OTP Terverifikasi',
        email: testEmail,
        password: 'Password123',
        verification_token: verificationToken,
        gender: 'L',
        age: 14,
        sppg_code: sppgCode,
        school_id: schoolId,
        allergies: [],
        allergy_filled: true,
      });
    expect(regRes.status).toBe(201);

    // Email sudah terdaftar -> send-otp ditolak 409
    const dupSend = await request(app)
      .post('/api/v1/auth/register/send-otp')
      .send({ email: testEmail });
    expect(dupSend.status).toBe(409);

    // Login langsung berhasil
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: testEmail, password: 'Password123' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.token).toBeTruthy();
  });
});
