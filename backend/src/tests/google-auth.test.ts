import request from 'supertest';
import { OAuth2Client } from 'google-auth-library';
import { PrismaClient } from '@prisma/client';
import app from '../index';

const prisma = new PrismaClient();

describe('Google OAuth & Profile Completion API', () => {
  const testPrefix = `gtest_${Date.now()}`;
  const createdEmails: string[] = [];
  let verifySpy: jest.SpyInstance;

  beforeAll(() => {
    process.env.GOOGLE_CLIENT_ID = 'test-web-client-id.apps.googleusercontent.com';
  });

  beforeEach(() => {
    verifySpy = jest.spyOn(OAuth2Client.prototype, 'verifyIdToken');
  });

  afterEach(() => {
    verifySpy.mockRestore();
  });

  afterAll(async () => {
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
    }
    await prisma.$disconnect();
  });

  it('1. Akun Google baru -> membuat akun dasar dengan profile_complete=false & is_new_user=true', async () => {
    const email = `${testPrefix}_new@example.com`;
    createdEmails.push(email);

    verifySpy.mockResolvedValueOnce({
      getPayload: () => ({
        sub: `g_sub_${testPrefix}_1`,
        email,
        email_verified: true,
        name: 'Siswa Google Baru',
        aud: process.env.GOOGLE_CLIENT_ID,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    const res = await request(app)
      .post('/api/v1/auth/google')
      .send({ id_token: 'valid-google-id-token-new' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('token');
    expect(res.body.data.is_new_user).toBe(true);
    expect(res.body.data.profile_complete).toBe(false);
    expect(res.body.data.user.email).toBe(email);
    expect(res.body.data.user.auth_provider).toBe('google');
    expect(res.body.data.user.profile_complete).toBe(false);
  });

  it('2. Login ulang dengan Google -> is_new_user=false dan ID akun sama', async () => {
    const email = `${testPrefix}_new@example.com`;
    verifySpy.mockResolvedValueOnce({
      getPayload: () => ({
        sub: `g_sub_${testPrefix}_1`,
        email,
        email_verified: true,
        name: 'Siswa Google Baru',
        aud: process.env.GOOGLE_CLIENT_ID,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    const res = await request(app)
      .post('/api/v1/auth/google')
      .send({ id_token: 'valid-google-id-token-repeat' });

    expect(res.status).toBe(200);
    expect(res.body.data.is_new_user).toBe(false);
    expect(res.body.data.user.email).toBe(email);
  });

  it('3. Akun Google melengkapi data via POST /auth/google/complete -> profile_complete menjadi true', async () => {
    const email = `${testPrefix}_new@example.com`;
    verifySpy.mockResolvedValueOnce({
      getPayload: () => ({
        sub: `g_sub_${testPrefix}_1`,
        email,
        email_verified: true,
        name: 'Siswa Google Baru',
        aud: process.env.GOOGLE_CLIENT_ID,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/google')
      .send({ id_token: 'valid-google-id-token-for-complete' });
    const token = loginRes.body.data.token;

    // Ambil SPPG dan sekolah aktif dari DB seed (jika ada)
    const activeSppg = await prisma.sppg.findFirst({
      where: {
        verificationStatus: 'APPROVED',
        operationalStatus: 'ACTIVE',
        isActive: true,
        kode: { not: null },
      },
      include: { schools: { take: 1 } },
    });

    if (activeSppg && activeSppg.kode && activeSppg.schools.length > 0) {
      const completeRes = await request(app)
        .post('/api/v1/auth/google/complete')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Siswa Google Lengkap',
          gender: 'L',
          age: 16,
          class: '10A',
          sppg_code: activeSppg.kode,
          school_id: activeSppg.schools[0].id,
          allergies: [],
          allergy_filled: true,
        });

      expect(completeRes.status).toBe(200);
      expect(completeRes.body.success).toBe(true);
      expect(completeRes.body.data.profile_complete).toBe(true);
      expect(completeRes.body.data.user.profile_complete).toBe(true);
      expect(completeRes.body.data.user.sppg_id).toBe(activeSppg.id);
      expect(completeRes.body.data.user.school_id).toBe(activeSppg.schools[0].id);
    }
  });

  it('4. Login email+password pada akun Google ditolak & forgot-password balas pesan netral', async () => {
    const email = `${testPrefix}_new@example.com`;
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'password123' });

    expect(loginRes.status).toBe(401);
    expect(loginRes.body.message).toBe(
      'Akun ini terdaftar dengan Google. Gunakan tombol Lanjutkan dengan Google.',
    );

    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.success).toBe(true);
    expect(forgotRes.body.message).toContain('Jika email terdaftar');
  });

  it('5. Penautan email lama (daftar manual -> masuk Google -> akun tetap satu & login manual tetap jalan)', async () => {
    const email = `${testPrefix}_manual@example.com`;
    createdEmails.push(email);

    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Pengguna Manual',
        email,
        password: 'password123',
        gender: 'P',
        age: 15,
      });
    expect(regRes.status).toBe(201);
    const manualUserId = regRes.body.data.id;

    // Login dengan Google memakai email yang sama
    verifySpy.mockResolvedValueOnce({
      getPayload: () => ({
        sub: `g_sub_${testPrefix}_linked`,
        email,
        email_verified: true,
        name: 'Pengguna Manual',
        aud: process.env.GOOGLE_CLIENT_ID,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    const googleRes = await request(app)
      .post('/api/v1/auth/google')
      .send({ id_token: 'valid-token-link-old' });

    expect(googleRes.status).toBe(200);
    expect(googleRes.body.data.is_new_user).toBe(false);
    expect(googleRes.body.data.user.id).toBe(manualUserId);

    // Pastikan login email+password biasa tetap berhasil dan mengembalikan profile_complete
    const passLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'password123' });
    expect(passLoginRes.status).toBe(200);
    expect(passLoginRes.body.data).toHaveProperty('profile_complete');
    expect(passLoginRes.body.data.user.id).toBe(manualUserId);
  });

  it('6. Token tidak valid atau audience salah ditolak (401)', async () => {
    verifySpy.mockRejectedValueOnce(new Error('Wrong recipient, payload audience != requiredAudience'));

    const res = await request(app)
      .post('/api/v1/auth/google')
      .send({ id_token: 'invalid-or-wrong-audience-token' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('7. Email belum terverifikasi (email_verified=false) ditolak (401)', async () => {
    verifySpy.mockResolvedValueOnce({
      getPayload: () => ({
        sub: `g_sub_${testPrefix}_unverified`,
        email: `${testPrefix}_unverified@example.com`,
        email_verified: false,
        name: 'Unverified',
        aud: process.env.GOOGLE_CLIENT_ID,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    const res = await request(app)
      .post('/api/v1/auth/google')
      .send({ id_token: 'unverified-email-token' });

    expect(res.status).toBe(401);
    expect(res.body.message).toContain('belum terverifikasi');
  });

  it('8. Akun admin (BGN_ADMIN / admin / SPPG_ADMIN) ditolak masuk lewat Google (403)', async () => {
    verifySpy.mockResolvedValueOnce({
      getPayload: () => ({
        sub: `g_sub_admin_attempt`,
        email: 'admin@mbg.test',
        email_verified: true,
        name: 'Admin Attempt',
        aud: process.env.GOOGLE_CLIENT_ID,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    const res = await request(app)
      .post('/api/v1/auth/google')
      .send({ id_token: 'admin-email-google-token' });

    expect(res.status).toBe(403);
    expect(res.body.message).toContain('tidak dapat masuk lewat Google');
  });
});
