import { Controller, Get, Post, Body, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminRoleGuard } from '../auth/guards/admin-role.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthUser } from '../auth/roles';
import { AkgService } from './akg.service';
import { AssessMenuDto, RecommendMenuDto } from './dto/assess-menu.dto';

@Controller('akg')
@UseGuards(JwtAuthGuard, AdminRoleGuard)
export class AkgController {
  constructor(private readonly akgService: AkgService) {}

  /**
   * GET /akg/targets
   * Mengembalikan 17 baris acuan AKG Permenkes 28/2019
   */
  @Get('targets')
  getTargets() {
    return {
      success: true,
      message: 'Daftar acuan target AKG per makan (30-35% AKG Harian) berhasil diambil.',
      data: this.akgService.getTargets(),
    };
  }

  /**
   * POST /akg/assess
   * Alias untuk penilaian menu
   */
  @Post('assess')
  async assess(@Body() dto: AssessMenuDto, @CurrentUser() user: AuthUser) {
    const data = await this.akgService.assessMenu(dto, user);
    return {
      success: true,
      message: 'Penilaian gizi menu MBG berhasil dihitung.',
      data,
    };
  }
}

@Controller('menus')
@UseGuards(JwtAuthGuard, AdminRoleGuard)
export class MenusController {
  constructor(private readonly akgService: AkgService) {}

  /**
   * POST /menus/assess
   * Endpoint resmi evaluasi gizi menu terhadap aturan AKG MBG
   */
  @Post('assess')
  async assess(@Body() dto: AssessMenuDto, @CurrentUser() user: AuthUser) {
    const data = await this.akgService.assessMenu(dto, user);
    return {
      success: true,
      message: 'Penilaian gizi menu MBG berhasil dihitung.',
      data,
    };
  }

  /**
   * POST /menus/recommend
   * Rekomendasi 5 menu MBG terbaik berdasarkan aturan AKG & Machine Learning
   */
  @Post('recommend')
  async recommend(@Body() dto: RecommendMenuDto, @CurrentUser() user: AuthUser) {
    return this.akgService.recommendMenu(dto, user);
  }
}
