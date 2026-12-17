import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto, UpdateUserDto } from './dto/user-crud.dto';

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  gender: true,
  age: true,
  class_: true,
  schoolLevel: true,
  createdAt: true,
  allergies: true,
  allergy_other: true,
  allergy_filled: true,
  school: { select: { id: true, name: true, level: true } },
  sppg: { select: { id: true, nama: true } },
} as const;

function formatUser(row: any) {
  const { class_, allergy_other, allergy_filled, ...u } = row;
  return {
    ...u,
    schoolLevel: u.schoolLevel || u.school?.level || null,
    className: class_,
    allergyOther: allergy_other,
    allergyFilled: allergy_filled,
  };
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Hanya pengguna mobile; akun admin tidak ditampilkan. */
  private readonly base = { role: 'student' };

  /**
   * Pemisah pengguna Sekolah vs Posyandu.
   * Posyandu = schoolLevel 'Posyandu'; Sekolah = selain itu (termasuk yang null).
   */
  private scope(type?: string) {
    if (type === 'posyandu') return { schoolLevel: 'Posyandu' };
    if (type === 'sekolah') {
      return { OR: [{ schoolLevel: null }, { schoolLevel: { not: 'Posyandu' } }] };
    }
    return {};
  }

  async findAll(p: {
    search?: string; level?: string; gender?: string; type?: string;
    allergy?: string; schoolId?: string; page: number; limit: number;
  }, sppgId?: string) {
    const where: any = { ...this.base };
    if (sppgId) where.sppgId = sppgId;
    const and: any[] = [this.scope(p.type)];

    if (p.search) {
      and.push({
        OR: [
          { name: { contains: p.search, mode: 'insensitive' } },
          { email: { contains: p.search, mode: 'insensitive' } },
        ],
      });
    }

    if (p.level) {
      and.push({
        OR: [
          { schoolLevel: p.level },
          { school: { level: p.level } },
        ],
      });
    }

    where.AND = and;

    if (p.gender === 'L' || p.gender === 'P') where.gender = p.gender;
    if (p.schoolId) where.schoolId = p.schoolId;

    if (p.allergy === 'ada') where.allergies = { isEmpty: false };
    if (p.allergy === 'tidak') { where.allergy_filled = true; where.allergies = { isEmpty: true }; }
    if (p.allergy === 'belum') where.allergy_filled = false;

    const skip = (p.page - 1) * p.limit;

    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where, skip, take: p.limit,
        orderBy: { createdAt: 'desc' },
        // Pilih field secara eksplisit — passwordHash TIDAK boleh ikut keluar.
        select: USER_SELECT,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      records: rows.map(formatUser),
      total,
      page: p.page,
      limit: p.limit,
      totalPages: Math.ceil(total / p.limit),
    };
  }

  async summary(type?: string, sppgId?: string) {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const w = (extra: any = {}) => ({
      ...this.base,
      ...(sppgId ? { sppgId } : {}),
      ...extra,
      AND: [this.scope(type)],
    });

    const [total, newThisMonth, withAllergy, withoutSchool, male, female] = await Promise.all([
      this.prisma.user.count({ where: w() }),
      this.prisma.user.count({ where: w({ createdAt: { gte: startOfMonth } }) }),
      this.prisma.user.count({ where: w({ allergies: { isEmpty: false } }) }),
      this.prisma.user.count({ where: w({ schoolId: null }) }),
      this.prisma.user.count({ where: w({ gender: 'L' }) }),
      this.prisma.user.count({ where: w({ gender: 'P' }) }),
    ]);

    return { total, newThisMonth, withAllergy, withoutSchool, male, female };
  }

  private async resolveSchool(schoolId?: string | null, sppgId?: string) {
    if (!schoolId) return null;
    const school = await this.prisma.school.findUnique({
      where: { id: schoolId },
      select: { id: true, level: true, sppgId: true },
    });
    if (!school) throw new BadRequestException('Sekolah / Posyandu tidak ditemukan.');
    if (sppgId && school.sppgId !== sppgId) {
      throw new ForbiddenException('Lembaga tidak termasuk wilayah SPPG Anda.');
    }
    return school;
  }

  async create(dto: CreateUserDto, sppgId?: string) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('Email sudah terdaftar. Gunakan email lain.');
    }

    const school = await this.resolveSchool(dto.schoolId, sppgId);
    const targetSppgId = sppgId ?? (dto.sppgId || school?.sppgId || null);
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const allergies = Array.isArray(dto.allergies) ? dto.allergies : [];
    const allergyOther = dto.allergyOther?.trim() || null;

    const created = await this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        email,
        passwordHash,
        authProvider: 'local',
        role: 'student',
        accountStatus: 'ACTIVE',
        gender: dto.gender || null,
        age: dto.age ?? null,
        class_: dto.className?.trim() || null,
        schoolLevel: dto.schoolLevel?.trim() || school?.level || null,
        schoolId: school?.id ?? null,
        sppgId: targetSppgId,
        allergies,
        allergy_other: allergyOther,
        allergy_filled: dto.allergies !== undefined || Boolean(allergyOther),
      },
      select: USER_SELECT,
    });

    return formatUser(created);
  }

  async update(id: string, dto: UpdateUserDto, sppgId?: string) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, role: true, sppgId: true },
    });
    if (!existing || existing.role !== 'student') {
      throw new NotFoundException('Pengguna tidak ditemukan.');
    }
    if (sppgId && existing.sppgId !== sppgId) {
      throw new ForbiddenException('Pengguna tidak termasuk wilayah SPPG Anda.');
    }

    const data: any = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.email !== undefined) {
      const normalized = dto.email.trim().toLowerCase();
      if (normalized !== existing.email) {
        const dup = await this.prisma.user.findUnique({
          where: { email: normalized },
          select: { id: true },
        });
        if (dup) throw new ConflictException('Email sudah digunakan pengguna lain.');
        data.email = normalized;
      }
    }
    if (dto.password && dto.password.trim()) {
      data.passwordHash = await bcrypt.hash(dto.password, 12);
    }
    if (dto.gender !== undefined) data.gender = dto.gender || null;
    if (dto.age !== undefined) data.age = dto.age ?? null;
    if (dto.className !== undefined) data.class_ = dto.className.trim() || null;

    if (dto.schoolId !== undefined) {
      const school = await this.resolveSchool(dto.schoolId, sppgId);
      data.schoolId = school?.id ?? null;
      if (dto.schoolLevel === undefined && school) {
        data.schoolLevel = school.level;
      }
      if (!sppgId && dto.sppgId === undefined && school?.sppgId) {
        data.sppgId = school.sppgId;
      }
    }
    if (dto.schoolLevel !== undefined) {
      data.schoolLevel = dto.schoolLevel.trim() || null;
    }
    if (!sppgId && dto.sppgId !== undefined) {
      data.sppgId = dto.sppgId || null;
    }

    if (dto.allergies !== undefined) {
      data.allergies = dto.allergies;
      data.allergy_filled = true;
    }
    if (dto.allergyOther !== undefined) {
      data.allergy_other = dto.allergyOther.trim() || null;
      if (dto.allergyOther.trim()) data.allergy_filled = true;
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data,
      select: USER_SELECT,
    });

    return formatUser(updated);
  }

  async delete(id: string, sppgId?: string) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, sppgId: true },
    });
    if (!existing || existing.role !== 'student') {
      throw new NotFoundException('Pengguna tidak ditemukan.');
    }
    if (sppgId && existing.sppgId !== sppgId) {
      throw new ForbiddenException('Pengguna tidak termasuk wilayah SPPG Anda.');
    }

    await this.prisma.$transaction([
      this.prisma.foodFeedback.deleteMany({ where: { userId: id } }),
      this.prisma.foodRating.deleteMany({ where: { userId: id } }),
      this.prisma.menuRequest.deleteMany({ where: { userId: id } }),
      this.prisma.notification.deleteMany({ where: { userId: id } }),
      this.prisma.user.delete({ where: { id } }),
    ]);

    return { deleted: true, id };
  }
}
