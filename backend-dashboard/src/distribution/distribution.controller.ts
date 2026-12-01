import {
  Controller, Get, Post, Put, Delete, Patch,
  Param, Query, Body, Res, UseGuards, HttpCode, HttpStatus,
  UploadedFile, UseInterceptors, BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminRoleGuard } from '../auth/guards/admin-role.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthUser, sppgScope } from '../auth/roles';
import { DistributionService } from './distribution.service';

// Storage multer untuk foto menu MBG
const menuPhotoStorage = diskStorage({
  destination: (_req, _file, cb) => {
    const dir = join(process.cwd(), 'uploads', 'menus');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `menu_${uniqueSuffix}${extname(file.originalname)}`);
  },
});

@Controller('distribution')
@UseGuards(JwtAuthGuard, AdminRoleGuard)
export class DistributionController {
  constructor(private readonly svc: DistributionService) { }

  /** GET /distribution/summary */
  @Get('summary')
  async summary(@CurrentUser() user: AuthUser, @Query('startDate') s?: string, @Query('endDate') e?: string) {
    return { success: true, message: 'Berhasil', data: await this.svc.getSummary(s, e, sppgScope(user)) };
  }

  /** GET /distribution/per-school */
  @Get('per-school')
  async perSchool(@CurrentUser() user: AuthUser, @Query('startDate') s?: string, @Query('endDate') e?: string) {
    return { success: true, message: 'Berhasil', data: await this.svc.getPerSchool(s, e, sppgScope(user)) };
  }

  /** GET /distribution/timeline */
  @Get('timeline')
  async timeline(
    @CurrentUser() user: AuthUser,
    @Query('startDate') s?: string, @Query('endDate') e?: string,
    @Query('page') page = 1, @Query('limit') limit = 30,
  ) {
    return { success: true, message: 'Berhasil', data: await this.svc.getTimeline(s, e, +page, +limit, sppgScope(user)) };
  }

  /** GET /distribution/export */
  @Get('export')
  async exportCsv(@CurrentUser() user: AuthUser, @Query('startDate') s: string, @Query('endDate') e: string, @Res() res: Response) {
    const csv = await this.svc.exportCsv(s, e, sppgScope(user));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="distribusi_mbg.csv"');
    res.send('\uFEFF' + csv);
  }

  // ─── Helpers untuk form ────────────────────────────────────────────────────

  /** GET /distribution/schools — daftar sekolah untuk dropdown */
  @Get('schools')
  async schools(@CurrentUser() user: AuthUser) {
    return { success: true, message: 'Berhasil', data: await this.svc.getSchools(sppgScope(user)) };
  }

  /** GET /distribution/foods — daftar makanan untuk dropdown */
  @Get('foods')
  async foods(@CurrentUser() user: AuthUser) {
    return { success: true, message: 'Berhasil', data: await this.svc.getFoods(sppgScope(user)) };
  }

  // ─── CRUD Jadwal ──────────────────────────────────────────────────────────

  /** POST /distribution/schedule — buat jadwal baru */
  @Post('schedule')
  async create(@CurrentUser() user: AuthUser, @Body() body: {
    schoolId: string;
    date: string;
    sasaran?: string;
    items: { foodId: string; portionGram: number; nutrition?: any }[];
  }) {
    try {
      const data = await this.svc.createSchedule(body, sppgScope(user));
      return { success: true, message: 'Jadwal berhasil dibuat', data };
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  }

  /** POST /distribution/schedule/:id/photo — upload foto menu */
  @Post('schedule/:id/photo')
  @UseInterceptors(FileInterceptor('photo', {
    storage: menuPhotoStorage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
    fileFilter: (_req, file, cb) => {
      const allowed = /jpeg|jpg|png|webp/;
      if (allowed.test(extname(file.originalname).toLowerCase()) && allowed.test(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new BadRequestException('Hanya file gambar (jpg, png, webp) yang diizinkan.'), false);
      }
    },
  }))
  async uploadPhoto(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) return { success: false, message: 'Tidak ada file yang diunggah.' };
    try {
      const imageUrl = `/uploads/menus/${file.filename}`;
      const data = await this.svc.updateSchedule(id, { imageUrl }, sppgScope(user));
      return { success: true, message: 'Foto menu berhasil diunggah', data: { imageUrl, menu: data } };
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  }

  /** PUT /distribution/schedule/:id — edit jadwal */
  @Put('schedule/:id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: {
      schoolId?: string;
      date?: string;
      sasaran?: string;
      items?: { foodId: string; portionGram: number; nutrition?: any }[];
    },
  ) {
    try {
      const data = await this.svc.updateSchedule(id, body, sppgScope(user));
      return { success: true, message: 'Jadwal berhasil diperbarui', data };
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  }

  /** DELETE /distribution/schedule/:id — hapus jadwal */
  @Delete('schedule/:id')
  @HttpCode(HttpStatus.OK)
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    try {
      const data = await this.svc.deleteSchedule(id, sppgScope(user));
      return { success: true, message: 'Jadwal berhasil dihapus', data };
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  }
}

