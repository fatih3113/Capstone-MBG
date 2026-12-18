import { Controller, Get, HttpStatus, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminRoleGuard } from '../auth/guards/admin-role.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthUser, sppgScope } from '../auth/roles';
import { OmprengReportsService } from './ompreng-reports.service';

@Controller('ompreng-reports')
@UseGuards(JwtAuthGuard, AdminRoleGuard)
export class OmprengReportsController {
  constructor(private readonly svc: OmprengReportsService) {}

  @Get('summary')
  async summary(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('schoolId') schoolId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return {
      success: true,
      data: await this.svc.summary(
        { search, status, schoolId, startDate, endDate },
        sppgScope(user),
      ),
    };
  }

  @Get('export')
  async exportCsv(
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('schoolId') schoolId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const csv = await this.svc.exportCsv(
      { search, status, schoolId, startDate, endDate },
      sppgScope(user),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="laporan_ompreng_mbg.csv"');
    res.status(HttpStatus.OK).send('\uFEFF' + csv);
  }

  @Get()
  async findAll(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('schoolId') schoolId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return {
      success: true,
      data: await this.svc.findAll(
        {
          search,
          status,
          schoolId,
          startDate,
          endDate,
          page: Math.max(1, +page || 1),
          limit: Math.min(100, Math.max(1, +limit || 20)),
        },
        sppgScope(user),
      ),
    };
  }
}
