import { IsEmail, IsString, Length, MaxLength, MinLength } from 'class-validator';

export class SendRegisterSppgOtpDto {
  @IsEmail({}, { message: 'Format email tidak valid' })
  @MaxLength(150)
  email: string;
}

export class VerifyRegisterSppgOtpDto {
  @IsEmail({}, { message: 'Format email tidak valid' })
  @MaxLength(150)
  email: string;

  @IsString()
  @Length(6, 6, { message: 'Kode OTP harus 6 digit' })
  code: string;

  @IsString()
  @MinLength(10, { message: 'Token OTP tidak valid' })
  otp_token: string;
}
