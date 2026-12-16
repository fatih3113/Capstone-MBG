import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { SendRegisterSppgOtpDto, VerifyRegisterSppgOtpDto } from './dto/register-otp.dto';
import { RegisterSppgDto } from './dto/register-sppg.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { AdminRoleGuard } from './guards/admin-role.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import { AuthUser } from './roles';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * POST /api/v1/auth/login
   * Login dashboard (Super Admin & Admin SPPG).
   */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 100, ttl: 60 * 1000 } })
  async login(@Body() dto: LoginDto) {
    const result = await this.authService.login(dto);
    return {
      success: true,
      message: 'Login berhasil',
      data: result,
    };
  }

  /**
   * POST /api/v1/auth/register-sppg/send-otp
   * Mengirim kode OTP 6 digit ke email calon Admin SPPG sebelum pendaftaran.
   */
  @Post('register-sppg/send-otp')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 15 * 60 * 1000 } })
  async sendRegisterSppgOtp(@Body() dto: SendRegisterSppgOtpDto) {
    const data = await this.authService.sendRegisterSppgOtp(dto);
    return {
      success: true,
      message: 'Kode verifikasi OTP telah dikirim ke email Anda',
      data,
    };
  }

  /**
   * POST /api/v1/auth/register-sppg/verify-otp
   * Memverifikasi kode OTP 6 digit untuk email calon Admin SPPG.
   */
  @Post('register-sppg/verify-otp')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 15, ttl: 15 * 60 * 1000 } })
  async verifyRegisterSppgOtp(@Body() dto: VerifyRegisterSppgOtpDto) {
    const data = await this.authService.verifyRegisterSppgOtp(dto);
    return {
      success: true,
      message: 'Email berhasil diverifikasi',
      data,
    };
  }

  /**
   * POST /api/v1/auth/register-sppg
   * Pendaftaran akun Admin SPPG Daerah (publik). Status awal PENDING sampai
   * di-ACC Super Admin. Dibatasi 5x / jam per IP.
   */
  @Post('register-sppg')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 5, ttl: 60 * 60 * 1000 } })
  async registerSppg(@Body() dto: RegisterSppgDto) {
    const result = await this.authService.registerSppg(dto);
    return {
      success: true,
      message: result.message,
      data: null,
    };
  }

  /**
   * GET /api/v1/auth/profile
   * Profil pengguna dashboard yang sedang login.
   */
  @Get('profile')
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  async getProfile(@CurrentUser() user: AuthUser) {
    const data = await this.authService.getProfile(user);
    return {
      success: true,
      message: 'Berhasil',
      data,
    };
  }
}
