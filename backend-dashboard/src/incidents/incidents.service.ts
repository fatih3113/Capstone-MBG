import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface IncidentQuery {
  search?: string;
  status?: string;
  severity?: string;
  page?: number;
  limit?: number;
}

const VALID_STATUSES = ['OPEN', 'INVESTIGATING', 'RESOLVED'] as const;

@Injectable()
export class IncidentsService {
  constructor(private readonly prisma: PrismaService) {}

  private buildWhere(q: IncidentQuery, sppgId?: string): Prisma.FoodSafetyIncidentWhereInput {
    const where: Prisma.FoodSafetyIncidentWhereInput = {};
    if (sppgId) where.sppgId = sppgId;
    if (q.status) where.status = q.status;
    if (q.severity) where.severity = q.severity;
    if (q.search?.trim()) {
      const s = q.search.trim();
      where.OR = [
        { description: { contains: s, mode: 'insensitive' } },
        { school: { name: { contains: s, mode: 'insensitive' } } },
        { reporter: { name: { contains: s, mode: 'insensitive' } } },
        { sppg: { nama: { contains: s, mode: 'insensitive' } } },
      ];
    }
    return where;
  }

  async summary(q: IncidentQuery, sppgId?: string) {
    const baseWhere = this.buildWhere({ ...q, status: undefined }, sppgId);
    const [total, open, investigating, resolved, affected] = await Promise.all([
      this.prisma.foodSafetyIncident.count({ where: baseWhere }),
      this.prisma.foodSafetyIncident.count({ where: { ...baseWhere, status: 'OPEN' } }),
      this.prisma.foodSafetyIncident.count({ where: { ...baseWhere, status: 'INVESTIGATING' } }),
      this.prisma.foodSafetyIncident.count({ where: { ...baseWhere, status: 'RESOLVED' } }),
      this.prisma.foodSafetyIncident.aggregate({
        where: baseWhere,
        _sum: { affectedCount: true },
      }),
    ]);

    return {
      total,
      open,
      investigating,
      resolved,
      totalAffected: affected._sum.affectedCount ?? 0,
    };
  }

  async findAll(q: IncidentQuery, sppgId?: string) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 20;
    const where = this.buildWhere(q, sppgId);

    const [total, records] = await Promise.all([
      this.prisma.foodSafetyIncident.count({ where }),
      this.prisma.foodSafetyIncident.findMany({
        where,
        include: {
          school: { select: { id: true, name: true, level: true, city: true } },
          sppg: { select: { id: true, nama: true } },
          reporter: { select: { id: true, name: true, email: true } },
        },
        orderBy: [{ incidentDate: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return { total, page, limit, records };
  }

  async updateStatus(id: string, status: string, sppgId?: string) {
    const normalized = status.trim().toUpperCase();
    if (!VALID_STATUSES.includes(normalized as (typeof VALID_STATUSES)[number])) {
      throw new BadRequestException('Status insiden harus OPEN, INVESTIGATING, atau RESOLVED.');
    }

    const existing = await this.prisma.foodSafetyIncident.findUnique({ where: { id } });
    if (!existing || (sppgId && existing.sppgId !== sppgId)) {
      throw new NotFoundException('Laporan insiden tidak ditemukan.');
    }

    return this.prisma.foodSafetyIncident.update({
      where: { id },
      data: {
        status: normalized,
        resolvedAt: normalized === 'RESOLVED' ? new Date() : null,
      },
      include: {
        school: { select: { id: true, name: true, level: true, city: true } },
        sppg: { select: { id: true, nama: true } },
        reporter: { select: { id: true, name: true, email: true } },
      },
    });
  }
}
