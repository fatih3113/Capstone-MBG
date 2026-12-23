import request from 'supertest';
import axios from 'axios';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import app from '../index';

const prisma = new PrismaClient();

describe('PIC Sekolah API (/api/v1/pic)', () => {
  const ts = Date.now();
  const picEmail = `pic_test_${ts}@example.com`;
  const studentEmail = `student_pic_test_${ts}@example.com`;
  const password = 'Password123!';
  const testDate = '2099-01-15';

  let schoolId: string;
  let sppgId: string | null = null;
  let picUserId: string;
  let studentUserId: string;
  let picToken: string;
  let studentToken: string;

  beforeAll(async () => {
    const school = await prisma.school.findFirst({
      where: { sppgId: { not: null } },
      select: { id: true, sppgId: true },
    });
    if (!school) {
      throw new Error('Tidak ada sekolah dengan sppgId untuk test PIC');
    }
    schoolId = school.id;
    sppgId = school.sppgId;

    const hash = await bcrypt.hash(password, 10);
    const pic = await prisma.user.create({
      data: {
        name: 'PIC Sekolah Test',
        email: picEmail,
        passwordHash: hash,
        role: 'SCHOOL_PIC',
        accountStatus: 'ACTIVE',
        emailVerified: true,
        schoolId,
        sppgId,
      },
    });
    picUserId = pic.id;

    const student = await prisma.user.create({
      data: {
        name: 'Siswa Non-PIC',
        email: studentEmail,
        passwordHash: hash,
        role: 'student',
        accountStatus: 'ACTIVE',
        emailVerified: true,
        schoolId,
        sppgId,
        gender: 'L',
        age: 15,
        allergyFilled: true,
      },
    });
    studentUserId = student.id;

    const picLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: picEmail, password });
    expect(picLogin.status).toBe(200);
    expect(picLogin.body.data.user.role).toBe('SCHOOL_PIC');
    expect(picLogin.body.data.profile_complete).toBe(true);
    picToken = picLogin.body.data.token;

    const stuLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: studentEmail, password });
    expect(stuLogin.status).toBe(200);
    studentToken = stuLogin.body.data.token;
  });

  afterAll(async () => {
    await prisma.omprengLog.deleteMany({ where: { picUserId } });
    await prisma.foodSafetyIncident.deleteMany({ where: { reportedBy: picUserId } });
    await prisma.user.deleteMany({
      where: { id: { in: [picUserId, studentUserId] } },
    });
    await prisma.$disconnect();
  });

  it('menolak role student mengakses endpoint PIC (403)', async () => {
    const res = await request(app)
      .get('/api/v1/pic/dashboard')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(403);
  });

  it('mengambil dashboard PIC Sekolah', async () => {
    const res = await request(app)
      .get('/api/v1/pic/dashboard')
      .set('Authorization', `Bearer ${picToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.school.id).toBe(schoolId);
    expect(typeof res.body.data.student_count).toBe('number');
  });

  it('mencatat ompreng datang lalu pengembalian (selisih dan pas)', async () => {
    // 1. Catat ompreng datang = 100
    const receiveRes = await request(app)
      .post('/api/v1/pic/ompreng/receive')
      .set('Authorization', `Bearer ${picToken}`)
      .send({
        date: testDate,
        received_count: 100,
        food_condition: 'BAIK',
        received_notes: 'Datang tepat waktu',
      });

    expect(receiveRes.status).toBe(200);
    expect(receiveRes.body.data.received_count).toBe(100);
    expect(receiveRes.body.data.status).toBe('RECEIVED');

    // 2. Tolak jika returned + damaged > received
    const overRes = await request(app)
      .post('/api/v1/pic/ompreng/return')
      .set('Authorization', `Bearer ${picToken}`)
      .send({ date: testDate, returned_count: 95, damaged_count: 10 });
    expect(overRes.status).toBe(422);

    // 3. Catat pengembalian dengan selisih (95 kembali, 2 rusak -> 3 hilang)
    const diffRes = await request(app)
      .post('/api/v1/pic/ompreng/return')
      .set('Authorization', `Bearer ${picToken}`)
      .send({
        date: testDate,
        returned_count: 95,
        damaged_count: 2,
        returned_notes: '2 tutup retak, 3 belum kembali',
      });
    expect(diffRes.status).toBe(200);
    expect(diffRes.body.data.missing_count).toBe(3);
    expect(diffRes.body.data.status).toBe('DISCREPANCY');

    // 4. Perbarui pengembalian lengkap (100 kembali, 0 rusak -> RETURNED)
    const fullRes = await request(app)
      .post('/api/v1/pic/ompreng/return')
      .set('Authorization', `Bearer ${picToken}`)
      .send({ date: testDate, returned_count: 100, damaged_count: 0 });
    expect(fullRes.status).toBe(200);
    expect(fullRes.body.data.missing_count).toBe(0);
    expect(fullRes.body.data.status).toBe('RETURNED');
  });

  it('mengambil riwayat ompreng, daftar alergi, dan melapor insiden', async () => {
    const logsRes = await request(app)
      .get('/api/v1/pic/ompreng')
      .set('Authorization', `Bearer ${picToken}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.records.length).toBeGreaterThanOrEqual(1);

    const allergyRes = await request(app)
      .get('/api/v1/pic/allergies')
      .set('Authorization', `Bearer ${picToken}`);
    expect(allergyRes.status).toBe(200);
    expect(Array.isArray(allergyRes.body.data.students)).toBe(true);

    const incRes = await request(app)
      .post('/api/v1/pic/incidents')
      .set('Authorization', `Bearer ${picToken}`)
      .send({
        incident_date: testDate,
        severity: 'MEDIUM',
        affected_count: 2,
        description: 'Sayur agak dingin saat tiba di sekolah',
      });
    expect(incRes.status).toBe(201);
    expect(incRes.body.data.status).toBe('OPEN');
  });

  it('memindai foto ompreng lewat ml-service (mock) dan menolak jika tanpa file', async () => {
    const emptyRes = await request(app)
      .post('/api/v1/pic/ompreng/scan')
      .set('Authorization', `Bearer ${picToken}`);
    expect(emptyRes.status).toBe(400);

    const spy = jest.spyOn(axios, 'post').mockResolvedValueOnce({
      data: {
        count: 10,
        avg_confidence: 0.91,
        detections: [{ label: 'ompreng', confidence: 0.91, bbox: [1, 2, 3, 4] }],
        annotated_image_base64: 'ZmFrZQ==',
      },
    } as any);

    const scanRes = await request(app)
      .post('/api/v1/pic/ompreng/scan')
      .set('Authorization', `Bearer ${picToken}`)
      .attach('image', Buffer.from('fake-jpeg-bytes'), {
        filename: 'rak.jpg',
        contentType: 'image/jpeg',
      });

    expect(scanRes.status).toBe(200);
    expect(scanRes.body.success).toBe(true);
    expect(scanRes.body.data.count).toBe(10);
    expect(scanRes.body.data.avg_confidence).toBe(0.91);
    spy.mockRestore();
  });
});
