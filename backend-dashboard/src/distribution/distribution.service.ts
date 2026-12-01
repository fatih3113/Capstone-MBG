import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service'; // ← BARU

function parseDateUtc(dateStr: string): Date {
  const [y, m, d] = dateStr.split('T')[0].split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
}

@Injectable()
export class DistributionService {
  private readonly logger = new Logger(DistributionService.name); // ← BARU

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService, // ← BARU
  ) {}

  /**
   * Ringkasan distribusi: total sekolah, total jadwal menu, dan range tanggal
   */
  async getSummary(startDate?: string, endDate?: string, sppgId?: string) {
    const where = this._buildWhere(startDate, endDate, sppgId);

    const [totalMenus, totalSchools, dateRange] = await Promise.all([
      this.prisma.mbgMenu.count({ where }),
      this.prisma.mbgMenu.groupBy({ by: ['schoolId'], where }).then((r) => r.length),
      this.prisma.mbgMenu.aggregate({ _min: { date: true }, _max: { date: true }, where }),
    ]);

    const totalItems = await this.prisma.mbgMenuItem.count({
      where: { menu: where },
    });

    return {
      totalMenuSchedules: totalMenus,
      totalSchoolsCovered: totalSchools,
      totalFoodItems: totalItems,
      dateRange: {
        earliest: dateRange._min.date,
        latest: dateRange._max.date,
      },
    };
  }

  /**
   * Distribusi per sekolah: sekolah + jumlah hari menu + daftar makanan
   */
  async getPerSchool(startDate?: string, endDate?: string, sppgId?: string) {
    const where = this._buildWhere(startDate, endDate, sppgId);

    const menus = await this.prisma.mbgMenu.findMany({
      where,
      include: {
        school: { select: { id: true, name: true, level: true, city: true } },
        items: {
          include: {
            food: { select: { name: true, category: true } },
          },
        },
      },
      orderBy: { date: 'desc' },
    });

    // Agregasi per sekolah
    const schoolMap = new Map<string, {
      schoolId: string;
      schoolName: string;
      level: string;
      city: string | null;
      menuCount: number;
      dates: string[];
      foodSummary: Map<string, { name: string; category: string; count: number }>;
    }>();

    for (const menu of menus) {
      const sid = menu.school.id;
      if (!schoolMap.has(sid)) {
        schoolMap.set(sid, {
          schoolId: sid,
          schoolName: menu.school.name,
          level: menu.school.level,
          city: menu.school.city,
          menuCount: 0,
          dates: [],
          foodSummary: new Map(),
        });
      }
      const entry = schoolMap.get(sid)!;
      entry.menuCount++;
      entry.dates.push(menu.date.toISOString().split('T')[0]);

      for (const item of menu.items) {
        const key = item.food.name;
        if (!entry.foodSummary.has(key)) {
          entry.foodSummary.set(key, { name: key, category: item.food.category, count: 0 });
        }
        entry.foodSummary.get(key)!.count++;
      }
    }

    return Array.from(schoolMap.values()).map((s) => ({
      schoolId: s.schoolId,
      schoolName: s.schoolName,
      level: s.level,
      city: s.city,
      menuCount: s.menuCount,
      recentDates: s.dates.slice(0, 5),
      topFoods: Array.from(s.foodSummary.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 5),
    }));
  }

  /**
   * Timeline distribusi: jadwal per tanggal (untuk kalender/audit)
   */
  async getTimeline(startDate?: string, endDate?: string, page = 1, limit = 30, sppgId?: string) {
    const where = this._buildWhere(startDate, endDate, sppgId);
    const skip = (page - 1) * limit;

    const [records, total] = await Promise.all([
      this.prisma.mbgMenu.findMany({
        where,
        skip,
        take: limit,
        orderBy: { date: 'desc' },
        include: {
          school: { select: { id: true, name: true, level: true, city: true } },
          items: {
            include: { food: { select: { id: true, name: true, category: true, nutrition: true } } },
          },
        },
      }),
      this.prisma.mbgMenu.count({ where }),
    ]);

    const formatted = records.map((m) => ({
      id: m.id,
      date: m.date.toISOString().split('T')[0],
      dayName: m.dayName,
      sasaran: (m as any).sasaran || null,
      imageUrl: (m as any).imageUrl || null,
      schoolId: m.schoolId,
      school: m.school,
      foods: m.items.map((i) => ({
        name: i.food.name,
        category: i.food.category,
        portionGram: i.portionGram,
      })),
      items: m.items.map((i) => ({
        foodId: i.foodId,
        portionGram: i.portionGram,
        food: i.food,
      })),
    }));

    return { records: formatted, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  /**
   * Export CSV untuk keperluan audit
   */
  async exportCsv(startDate?: string, endDate?: string, sppgId?: string): Promise<string> {
    const where = this._buildWhere(startDate, endDate, sppgId);

    const records = await this.prisma.mbgMenu.findMany({
      where,
      orderBy: [{ date: 'desc' }, { school: { name: 'asc' } }],
      include: {
        school: { select: { name: true, level: true, city: true } },
        items: {
          include: { food: { select: { name: true, category: true } } },
        },
      },
    });

    const header = ['Tanggal', 'Hari', 'Nama Sekolah', 'Jenjang', 'Kota', 'Menu MBG'].join(',');
    const rows = records.map((r) => [
      r.date.toISOString().split('T')[0],
      `"${r.dayName}"`,
      `"${r.school.name}"`,
      r.school.level,
      `"${r.school.city ?? ''}"`,
      `"${r.items.map((i) => `${i.food.name} (${i.portionGram}g)`).join('; ')}"`,
    ].join(','));

    return [header, ...rows].join('\n');
  }

  private _buildWhere(startDate?: string, endDate?: string, sppgId?: string) {
    const where: any = {};
    if (sppgId) where.school = { sppgId };
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        where.date.lte = end;
      }
    }
    return where;
  }

  // ─── CRUD ────────────────────────────────────────────────────────────────

  /** Semua sekolah (untuk dropdown form) */
  async getSchools(sppgId?: string) {
    return this.prisma.school.findMany({
      where: sppgId ? { sppgId } : undefined,
      orderBy: [{ level: 'asc' }, { name: 'asc' }],
    });
  }

  /** Admin SPPG hanya boleh mengelola jadwal sekolah binaannya. */
  private async assertSchoolInScope(schoolId: string, sppgId?: string) {
    if (!sppgId) return;
    const school = await this.prisma.school.findFirst({
      where: { id: schoolId, sppgId },
      select: { id: true },
    });
    if (!school) throw new Error('Sekolah tidak termasuk wilayah SPPG Anda.');
  }

  /** Semua makanan aktif (untuk dropdown form) */
  async getFoods(sppgId?: string) {
    const where: any = { isActive: true };
    if (sppgId) {
      where.OR = [
        { sppgId: null },
        { sppgId },
      ];
    }
    return this.prisma.food.findMany({
      where,
      select: {
        id: true,
        name: true,
        category: true,
        nutrition: true,
      },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  /** Buat jadwal distribusi baru */
  async createSchedule(data: {
    schoolId: string;
    date: string;
    sasaran?: string;
    imageUrl?: string;
    items: {
      foodId: string;
      portionGram: number;
      nutrition?: {
        calories?: number;
        protein?: number;
        carbs?: number;
        fat?: number;
        fiber?: number;
        calcium?: number;
        iron?: number;
      };
    }[];
  }, sppgId?: string) {
    await this.assertSchoolInScope(data.schoolId, sppgId);
    const dateObj = parseDateUtc(data.date);
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const dayName = days[dateObj.getUTCDay()];

    // Cek duplikat
    const existing = await this.prisma.mbgMenu.findUnique({
      where: { schoolId_date: { schoolId: data.schoolId, date: dateObj } },
    });
    if (existing) {
      throw new Error(`Jadwal untuk sekolah ini pada tanggal ${data.date} sudah ada.`);
    }

    // Simpan / update data gizi makanan jika diisi saat jadwal distribusi
    if (data.items) {
      for (const item of data.items) {
        if (item.foodId && item.nutrition) {
          try {
            const nut = item.nutrition;
            await this.prisma.nutrition.upsert({
              where: { foodId: item.foodId },
              create: {
                foodId: item.foodId,
                calories: Number(nut.calories || 0),
                protein: Number(nut.protein || 0),
                carbs: Number(nut.carbs || 0),
                fat: Number(nut.fat || 0),
                fiber: Number(nut.fiber || 0),
                calcium: Number(nut.calcium || 0),
                iron: Number(nut.iron || 0),
                portionGram: Number(item.portionGram || 100),
                dataSource: 'Input Jadwal Distribusi SPPG',
              },
              update: {
                calories: Number(nut.calories || 0),
                protein: Number(nut.protein || 0),
                carbs: Number(nut.carbs || 0),
                fat: Number(nut.fat || 0),
                fiber: Number(nut.fiber || 0),
                calcium: Number(nut.calcium || 0),
                iron: Number(nut.iron || 0),
                portionGram: Number(item.portionGram || 100),
              },
            });
          } catch (e) {
            this.logger.warn(`Gagal upsert gizi untuk foodId ${item.foodId}: ${e}`);
          }
        }
      }
    }

    const created = await this.prisma.mbgMenu.create({
      data: {
        schoolId: data.schoolId,
        date: dateObj,
        dayName,
        sasaran: data.sasaran || null,
        imageUrl: data.imageUrl || null,
        items: {
          create: data.items.map((i) => ({ foodId: i.foodId, portionGram: i.portionGram })),
        },
      },
      include: {
        school: { select: { name: true, level: true } },
        items: { include: { food: { select: { name: true } } } },
      },
    });

    // ← BARU: kirim notifikasi "ompreng akan dibagikan" ke siswa.
    // Dibungkus try/catch agar kegagalan notifikasi tidak membatalkan pembuatan jadwal.
    try {
      const { sent } = await this.notifications.notifyMenuScheduled(created.id);
      this.logger.log(`Jadwal ${created.id}: notifikasi terkirim ke ${sent} siswa`);
    } catch (e) {
      this.logger.error(`Gagal mengirim notifikasi untuk jadwal ${created.id}`, e as any);
    }

    return created;
  }

  /** Update jadwal (ganti item, bisa ganti tanggal) */
  async updateSchedule(id: string, data: {
    schoolId?: string;
    date?: string;
    sasaran?: string;
    imageUrl?: string;
    items?: {
      foodId: string;
      portionGram: number;
      nutrition?: {
        calories?: number;
        protein?: number;
        carbs?: number;
        fat?: number;
        fiber?: number;
        calcium?: number;
        iron?: number;
      };
    }[];
  }, sppgId?: string) {
    const menu = await this.prisma.mbgMenu.findUnique({ where: { id } });
    if (!menu) throw new Error('Jadwal tidak ditemukan.');
    await this.assertSchoolInScope(menu.schoolId, sppgId);
    if (data.schoolId) await this.assertSchoolInScope(data.schoolId, sppgId);

    // Simpan / update data gizi makanan jika diisi saat jadwal distribusi
    if (data.items) {
      for (const item of data.items) {
        if (item.foodId && item.nutrition) {
          try {
            const nut = item.nutrition;
            await this.prisma.nutrition.upsert({
              where: { foodId: item.foodId },
              create: {
                foodId: item.foodId,
                calories: Number(nut.calories || 0),
                protein: Number(nut.protein || 0),
                carbs: Number(nut.carbs || 0),
                fat: Number(nut.fat || 0),
                fiber: Number(nut.fiber || 0),
                calcium: Number(nut.calcium || 0),
                iron: Number(nut.iron || 0),
                portionGram: Number(item.portionGram || 100),
                dataSource: 'Input Jadwal Distribusi SPPG',
              },
              update: {
                calories: Number(nut.calories || 0),
                protein: Number(nut.protein || 0),
                carbs: Number(nut.carbs || 0),
                fat: Number(nut.fat || 0),
                fiber: Number(nut.fiber || 0),
                calcium: Number(nut.calcium || 0),
                iron: Number(nut.iron || 0),
                portionGram: Number(item.portionGram || 100),
              },
            });
          } catch (e) {
            this.logger.warn(`Gagal upsert gizi untuk foodId ${item.foodId}: ${e}`);
          }
        }
      }
    }

    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const updateData: any = {};

    if (data.date) {
      const dateObj = parseDateUtc(data.date);
      updateData.date = dateObj;
      updateData.dayName = days[dateObj.getUTCDay()];
    }
    if (data.schoolId) updateData.schoolId = data.schoolId;
    if (data.sasaran !== undefined) updateData.sasaran = data.sasaran || null;
    if (data.imageUrl !== undefined) updateData.imageUrl = data.imageUrl;

    // Hapus item lama jika ada item baru
    if (data.items && data.items.length > 0) {
      await this.prisma.mbgMenuItem.deleteMany({ where: { menuId: id } });
      updateData.items = {
        create: data.items.map((i) => ({ foodId: i.foodId, portionGram: i.portionGram })),
      };
    }

    const updated = await this.prisma.mbgMenu.update({
      where: { id },
      data: updateData,
      include: {
        school: { select: { name: true, level: true } },
        items: { include: { food: { select: { name: true } } } },
      },
    });

    // ← BARU: kirim ulang notifikasi (data menu terbaru) ke siswa.
    // Dibungkus try/catch agar kegagalan notifikasi tidak membatalkan penyimpanan.
    try {
      const { sent } = await this.notifications.notifyMenuScheduled(updated.id, {
        updated: true,
      });
      this.logger.log(`Jadwal ${updated.id} diedit: notifikasi terkirim ke ${sent} siswa`);
    } catch (e) {
      this.logger.error(`Gagal mengirim notifikasi edit untuk jadwal ${updated.id}`, e as any);
    }

    return updated;
  }

  /** Hapus jadwal beserta semua item-nya */
  async deleteSchedule(id: string, sppgId?: string) {
    const menu = await this.prisma.mbgMenu.findUnique({ where: { id } });
    if (!menu) throw new Error('Jadwal tidak ditemukan.');
    await this.assertSchoolInScope(menu.schoolId, sppgId);
    await this.prisma.mbgMenuItem.deleteMany({ where: { menuId: id } });
    await this.prisma.mbgMenu.delete({ where: { id } });
    return { deleted: true, id };
  }
}