import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePicAccountDto, UpdatePicAccountDto } from './dto/pic-account.dto';

const PIC_SELECT = {
  id: true,
  name: true,
  email: true,
  accountStatus: true,
  schoolId: true,
  sppgId: true,
  createdAt: true,
  school: { select: { id: true, name: true, level: true, city: true } },
  sppg: { select: { id: true, nama: true } },
} as const;

@Injectable()
export class PicAccountsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    p: { search?: string; schoolId?: string; page: number; limit: number },
    sppgId?: string,
  ) {
    const where: any = { role: 'SCHOOL_PIC' };
    if (sppgId) where.sppgId = sppgId;
    if (p.schoolId) where.schoolId = p.schoolId;
    if (p.search) {
      where.OR = [
        { name: { contains: p.search, mode: 'insensitive' } },
        { email: { contains: p.search, mode: 'insensitive' } },
        { school: { name: { contains: p.search, mode: 'insensitive' } } },
      ];
    }

    const skip = (p.page - 1) * p.limit;
    const [records, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: p.limit,
        orderBy: { createdAt: 'desc' },
        select: PIC_SELECT,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      records,
      total,
      page: p.page,
      limit: p.limit,
      totalPages: Math.ceil(total / p.limit),
    };
  }

  private async resolveSchool(schoolId: string, sppgId?: string) {
    const school = await this.prisma.school.findUnique({
      where: { id: schoolId },
      select: { id: true, level: true, sppgId: true },
    });
    if (!school) throw new BadRequestException('Sekolah tidak ditemukan.');
    if (sppgId && school.sppgId !== sppgId) {
      throw new ForbiddenException('Sekolah tidak termasuk wilayah SPPG Anda.');
    }
    return school;
  }

  async create(dto: CreatePicAccountDto, sppgId?: string) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('Email sudah terdaftar. Gunakan email lain.');
    }

    const school = await this.resolveSchool(dto.schoolId, sppgId);
    const targetSppgId = sppgId ?? (dto.sppgId || school.sppgId || null);
    const passwordHash = await bcrypt.hash(dto.password, 12);

    return this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        email,
        passwordHash,
        authProvider: 'local',
        role: 'SCHOOL_PIC',
        accountStatus: 'ACTIVE',
        schoolId: school.id,
        schoolLevel: school.level,
        sppgId: targetSppgId,
        allergy_filled: true,
      },
      select: PIC_SELECT,
    });
  }

  async update(id: string, dto: UpdatePicAccountDto, sppgId?: string) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, role: true, sppgId: true },
    });
    if (!existing || existing.role !== 'SCHOOL_PIC') {
      throw new NotFoundException('Akun PIC Sekolah tidak ditemukan.');
    }
    if (sppgId && existing.sppgId !== sppgId) {
      throw new ForbiddenException('Akun PIC tidak termasuk wilayah SPPG Anda.');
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
        if (dup) throw new ConflictException('Email sudah digunakan akun lain.');
        data.email = normalized;
      }
    }
    if (dto.password && dto.password.trim()) {
      data.passwordHash = await bcrypt.hash(dto.password, 12);
    }
    if (dto.accountStatus !== undefined) {
      data.accountStatus = dto.accountStatus;
    }
    if (dto.schoolId !== undefined) {
      const school = await this.resolveSchool(dto.schoolId, sppgId);
      data.schoolId = school.id;
      data.schoolLevel = school.level;
      if (!sppgId && school.sppgId) data.sppgId = school.sppgId;
    }

    return this.prisma.user.update({
      where: { id },
      data,
      select: PIC_SELECT,
    });
  }

  async delete(id: string, sppgId?: string) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, sppgId: true },
    });
    if (!existing || existing.role !== 'SCHOOL_PIC') {
      throw new NotFoundException('Akun PIC Sekolah tidak ditemukan.');
    }
    if (sppgId && existing.sppgId !== sppgId) {
      throw new ForbiddenException('Akun PIC tidak termasuk wilayah SPPG Anda.');
    }

    await this.prisma.user.delete({ where: { id } });
    return { deleted: true, id };
  }
}
