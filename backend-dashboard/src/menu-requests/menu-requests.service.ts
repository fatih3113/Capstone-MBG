import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateStatusDto } from './dto/update-status.dto';
import { BulkUpdateStatusDto } from './dto/bulk-update-status.dto';

function normalizeMenuKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

@Injectable()
export class MenuRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(params: {
    status?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }, sppgId?: string) {
    const { status, search, startDate, endDate, page = 1, limit = 20 } = params;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (sppgId) where.user = { sppgId };
    if (status) where.status = status;
    if (search) where.menuName = { contains: search, mode: 'insensitive' };
    if (startDate || endDate) {
      where.submittedAt = {};
      if (startDate) where.submittedAt.gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        where.submittedAt.lte = end;
      }
    } else {
      // Masa berlaku usulan 7 hari agar antrean dashboard tidak menumpuk
      where.submittedAt = { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) };
    }

    const [records, total] = await Promise.all([
      this.prisma.menuRequest.findMany({
        where,
        skip,
        take: limit,
        orderBy: { submittedAt: 'desc' },
        include: {
          user: { select: { name: true, email: true, schoolLevel: true, class_: true } },
        },
      }),
      this.prisma.menuRequest.count({ where }),
    ]);

    return {
      records,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async grouped(sppgId?: string) {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const rows = await this.prisma.menuRequest.findMany({
      where: {
        submittedAt: { gte: sevenDaysAgo },
        ...(sppgId ? { user: { sppgId } } : {}),
      },
      select: { menuName: true, status: true },
    });

    const buckets = new Map<
      string,
      {
        variants: Map<string, number>;
        count: number;
        pendingCount: number;
        reviewingCount: number;
        consideredCount: number;
        approvedCount: number;
        rejectedCount: number;
      }
    >();

    for (const r of rows) {
      const trimmed = r.menuName.trim().replace(/\s+/g, ' ');
      const key = trimmed.toLowerCase();
      if (!key) continue;

      let entry = buckets.get(key);
      if (!entry) {
        entry = {
          variants: new Map(),
          count: 0,
          pendingCount: 0,
          reviewingCount: 0,
          consideredCount: 0,
          approvedCount: 0,
          rejectedCount: 0,
        };
        buckets.set(key, entry);
      }

      entry.count += 1;
      entry.variants.set(trimmed, (entry.variants.get(trimmed) ?? 0) + 1);
      if (r.status === 'received') entry.pendingCount += 1;
      else if (r.status === 'reviewing') entry.reviewingCount += 1;
      else if (r.status === 'considered') entry.consideredCount += 1;
      else if (r.status === 'approved') entry.approvedCount += 1;
      else if (r.status === 'rejected') entry.rejectedCount += 1;
    }

    return Array.from(buckets.values())
      .map((b) => {
        let bestName = '';
        let bestVotes = -1;
        for (const [name, votes] of b.variants.entries()) {
          if (votes > bestVotes) {
            bestVotes = votes;
            bestName = name;
          }
        }
        return {
          menuName: bestName,
          count: b.count,
          pendingCount: b.pendingCount,
          reviewingCount: b.reviewingCount,
          consideredCount: b.consideredCount,
          approvedCount: b.approvedCount,
          rejectedCount: b.rejectedCount,
        };
      })
      .sort((a, b) => b.count - a.count || b.pendingCount - a.pendingCount)
      .slice(0, 30);
  }

  async bulkUpdateStatus(dto: BulkUpdateStatusDto, sppgId?: string) {
    const targetKey = normalizeMenuKey(dto.menuName);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const where: any = { submittedAt: { gte: sevenDaysAgo } };
    if (sppgId) where.user = { sppgId };
    if (dto.onlyPending) where.status = 'received';

    const candidates = await this.prisma.menuRequest.findMany({
      where,
      select: { id: true, menuName: true },
    });

    const matchingIds = candidates
      .filter((c) => normalizeMenuKey(c.menuName) === targetKey)
      .map((c) => c.id);

    if (matchingIds.length === 0) {
      throw new NotFoundException(
        `Tidak ada usulan untuk "${dto.menuName}" yang sesuai filter untuk diperbarui.`,
      );
    }

    const result = await this.prisma.menuRequest.updateMany({
      where: { id: { in: matchingIds } },
      data: {
        status: dto.status,
        ...(dto.adminNote !== undefined && { adminNote: dto.adminNote }),
      },
    });

    return {
      updatedCount: result.count,
      menuName: dto.menuName,
    };
  }

  async updateStatus(id: string, dto: UpdateStatusDto, sppgId?: string) {
    const existing = await this.prisma.menuRequest.findUnique({
      where: { id },
      include: { user: { select: { sppgId: true } } },
    });
    if (!existing) {
      throw new NotFoundException(`Usulan menu dengan id '${id}' tidak ditemukan`);
    }
    if (sppgId && existing.user?.sppgId !== sppgId) {
      throw new ForbiddenException('Usulan menu ini bukan berasal dari wilayah SPPG Anda.');
    }

    return this.prisma.menuRequest.update({
      where: { id },
      data: {
        status: dto.status,
        ...(dto.adminNote !== undefined && { adminNote: dto.adminNote }),
      },
      include: {
        user: { select: { name: true, email: true } },
      },
    });
  }

  async exportCsv(startDate?: string, endDate?: string, sppgId?: string): Promise<string> {
    const where: any = {};
    if (sppgId) where.user = { sppgId };
    if (startDate || endDate) {
      where.submittedAt = {};
      if (startDate) where.submittedAt.gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        where.submittedAt.lte = end;
      }
    } else {
      // Masa berlaku usulan 7 hari agar antrean dashboard tidak menumpuk
      where.submittedAt = { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) };
    }

    const records = await this.prisma.menuRequest.findMany({
      where,
      orderBy: { submittedAt: 'desc' },
      include: { user: { select: { name: true, email: true, schoolLevel: true } } },
    });

    const header = 'Tanggal,Nama Siswa,Jenjang,Email,Menu Diusulkan,Alasan,Status,Catatan Admin';
    const rows = records.map((r) => {
      const cols = [
        r.submittedAt.toISOString(),
        r.user?.name ?? '',
        r.user?.schoolLevel ?? '',
        r.user?.email ?? '',
        `"${r.menuName.replace(/"/g, '""')}"`,
        `"${(r.reason ?? '').replace(/"/g, '""')}"`,
        r.status,
        `"${(r.adminNote ?? '').replace(/"/g, '""')}"`,
      ];
      return cols.join(',');
    });

    return [header, ...rows].join('\n');
  }
}
