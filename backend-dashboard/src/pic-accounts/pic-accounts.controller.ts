import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminRoleGuard } from '../auth/guards/admin-role.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthUser, sppgScope } from '../auth/roles';
import { PicAccountsService } from './pic-accounts.service';
import { CreatePicAccountDto, UpdatePicAccountDto } from './dto/pic-account.dto';

@Controller('pic-accounts')
@UseGuards(JwtAuthGuard, AdminRoleGuard)
export class PicAccountsController {
  constructor(private readonly svc: PicAccountsService) {}

  @Get()
  async findAll(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('schoolId') schoolId?: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return {
      success: true,
      data: await this.svc.findAll(
        {
          search,
          schoolId,
          page: Math.max(1, +page || 1),
          limit: Math.min(100, Math.max(1, +limit || 20)),
        },
        sppgScope(user),
      ),
    };
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreatePicAccountDto) {
    return {
      success: true,
      message: 'Akun PIC Sekolah berhasil dibuat',
      data: await this.svc.create(dto, sppgScope(user)),
    };
  }

  @Put(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdatePicAccountDto,
  ) {
    return {
      success: true,
      message: 'Akun PIC Sekolah berhasil diperbarui',
      data: await this.svc.update(id, dto, sppgScope(user)),
    };
  }

  @Delete(':id')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return {
      success: true,
      message: 'Akun PIC Sekolah berhasil dihapus',
      data: await this.svc.delete(id, sppgScope(user)),
    };
  }
}
