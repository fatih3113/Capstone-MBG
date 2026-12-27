import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminRoleGuard } from '../auth/guards/admin-role.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthUser, sppgScope } from '../auth/roles';
import { IncidentsService } from './incidents.service';

class UpdateIncidentStatusDto {
  @IsString()
  status!: string;
}

@Controller('incidents')
@UseGuards(JwtAuthGuard, AdminRoleGuard)
export class IncidentsController {
  constructor(private readonly svc: IncidentsService) {}

  @Get('summary')
  async summary(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('severity') severity?: string,
  ) {
    return {
      success: true,
      data: await this.svc.summary({ search, status, severity }, sppgScope(user)),
    };
  }

  @Get()
  async findAll(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('severity') severity?: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return {
      success: true,
      data: await this.svc.findAll(
        {
          search,
          status,
          severity,
          page: Math.max(1, +page || 1),
          limit: Math.min(100, Math.max(1, +limit || 20)),
        },
        sppgScope(user),
      ),
    };
  }

  @Patch(':id/status')
  async updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateIncidentStatusDto,
  ) {
    return {
      success: true,
      message: 'Status laporan insiden diperbarui',
      data: await this.svc.updateStatus(id, dto.status, sppgScope(user)),
    };
  }
}
