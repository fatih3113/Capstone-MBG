import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OmprengReportsService {
  constructor(private readonly prisma: PrismaService) {}

  private buildWhere(
    p: { search?: string; status?: string; schoolId?: string; startDate?: string; endDate?: string },
    sppgId?: string,
  ) {
    const where: any = {};
    if (sppgId) where.sppgId = sppgId;
    if (p.schoolId) where.schoolId = p.schoolId;
    if (p.status) where.status = p.status;

    if (p.startDate || p.endDate) {
      where.date = {};
      if (p.startDate) where.date.gte = new Date(`${p.startDate}T00:00:00.000Z`);
      if (p.endDate) where.date.lte = new Date(`${p.endDate}T00:00:00.000Z`);
    }

    if (p.search) {
      where.OR = [
        { school: { name: { contains: p.search, mode: 'insensitive' } } },
        { picUser: { name: { contains: p.search, mode: 'insensitive' } } },
      ];
    }

    return where;
  }

  async summary(
    p: { search?: string; status?: string; schoolId?: string; startDate?: string; endDate?: string },
    sppgId?: string,
  ) {
    const where = this.buildWhere(p, sppgId);
    const agg = await this.prisma.omprengLog.aggregate({
      where,
      _count: { id: true },
      _sum: {
        receivedCount: true,
        returnedCount: true,
        damagedCount: true,
        missingCount: true,
      },
    });

    const totalReceived = agg._sum.receivedCount ?? 0;
    const totalReturned = agg._sum.returnedCount ?? 0;
    const totalDamaged = agg._sum.damagedCount ?? 0;
    const totalMissing = agg._sum.missingCount ?? 0;
    const returnRate = totalReceived > 0 ? Math.round((totalReturned / totalReceived) * 100) : 0;

    return {
      totalLogs: agg._count.id,
      totalReceived,
      totalReturned,
      totalDamaged,
      totalMissing,
      returnRate,
    };
  }

  async findAll(
    p: {
      search?: string;
      status?: string;
      schoolId?: string;
      startDate?: string;
      endDate?: string;
      page: number;
      limit: number;
    },
    sppgId?: string,
  ) {
    const where = this.buildWhere(p, sppgId);
    const skip = (p.page - 1) * p.limit;

    const [rows, total] = await Promise.all([
      this.prisma.omprengLog.findMany({
        where,
        skip,
        take: p.limit,
        orderBy: [{ date: 'desc' }, { updatedAt: 'desc' }],
        include: {
          school: { select: { id: true, name: true, level: true, city: true } },
          sppg: { select: { id: true, nama: true } },
          picUser: { select: { id: true, name: true, email: true } },
        },
      }),
      this.prisma.omprengLog.count({ where }),
    ]);

    const records = rows.map((r) => ({
      ...r,
      date: r.date.toISOString().slice(0, 10),
    }));

    return {
      records,
      total,
      page: p.page,
      limit: p.limit,
      totalPages: Math.ceil(total / p.limit),
    };
  }

  async exportCsv(
    p: { search?: string; status?: string; schoolId?: string; startDate?: string; endDate?: string },
    sppgId?: string,
  ): Promise<string> {
    const res = await this.findAll({ ...p, page: 1, limit: 2000 }, sppgId);
    const header = [
      'Tanggal',
      'Sekolah',
      'Jenjang',
      'SPPG',
      'PIC Sekolah',
      'Diterima',
      'Kondisi Makanan',
      'Dikembalikan',
      'Rusak',
      'Hilang/Selisih',
      'Status',
      'Catatan Datang',
      'Catatan Kembali',
    ].join(',');

    const esc = (v?: string | null) => `"${(v ?? '').replace(/"/g, '""')}"`;

    const rows = res.records.map((r) =>
      [
        r.date,
        esc(r.school?.name),
        r.school?.level ?? '',
        esc(r.sppg?.nama),
        esc(r.picUser?.name),
        r.receivedCount,
        r.foodCondition,
        r.returnedCount ?? '',
        r.damagedCount,
        r.missingCount,
        r.status,
        esc(r.receivedNotes),
        esc(r.returnedNotes),
      ].join(','),
    );

    return [header, ...rows].join('\n');
  }
}
