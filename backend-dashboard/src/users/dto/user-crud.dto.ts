import {
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateUserDto {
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

  @IsOptional()
  @IsIn(['L', 'P'], { message: 'Jenis kelamin harus L atau P' })
  gender?: 'L' | 'P';

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Umur harus berupa angka bulat' })
  @Min(1)
  @Max(120)
  age?: number;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  className?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  schoolLevel?: string;

  @IsOptional()
  @IsString()
  schoolId?: string;

  @IsOptional()
  @IsString()
  sppgId?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allergies?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(200)
  allergyOther?: string;
}

export class UpdateUserDto {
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
  @MinLength(6, { message: 'Password minimal 6 karakter' })
  @MaxLength(72)
  password?: string;

  @IsOptional()
  @IsIn(['L', 'P', ''], { message: 'Jenis kelamin harus L atau P' })
  gender?: 'L' | 'P' | '';

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Umur harus berupa angka bulat' })
  @Min(1)
  @Max(120)
  age?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  className?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  schoolLevel?: string;

  @IsOptional()
  @IsString()
  schoolId?: string | null;

  @IsOptional()
  @IsString()
  sppgId?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allergies?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(200)
  allergyOther?: string;
}
