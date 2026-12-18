import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreatePicAccountDto {
  @IsString()
  @MinLength(2, { message: 'Nama minimal 2 karakter' })
  @MaxLength(100)
  name: string;

  @IsEmail({}, { message: 'Format email tidak valid' })
  @MaxLength(150)
  email: string;

  @IsString()
  @MinLength(6, { message: 'Password minimal 6 karakter' })
  @MaxLength(72)
  password: string;

  @IsString()
  @MinLength(1, { message: 'Sekolah wajib dipilih' })
  schoolId: string;

  @IsOptional()
  @IsString()
  sppgId?: string;
}

export class UpdatePicAccountDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Nama minimal 2 karakter' })
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Format email tidak valid' })
  @MaxLength(150)
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(6, { message: 'Password baru minimal 6 karakter' })
  @MaxLength(72)
  password?: string;

  @IsOptional()
  @IsString()
  schoolId?: string;

  @IsOptional()
  @IsIn(['ACTIVE', 'REJECTED'], { message: 'Status akun harus ACTIVE atau REJECTED' })
  accountStatus?: string;
}
