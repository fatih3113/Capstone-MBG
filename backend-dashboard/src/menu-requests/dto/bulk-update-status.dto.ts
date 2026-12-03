import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class BulkUpdateStatusDto {
  @IsString()
  @IsNotEmpty({ message: 'Nama menu wajib diisi' })
  menuName: string;

  @IsIn(['received', 'reviewing', 'considered', 'approved', 'rejected'], {
    message: 'Status tidak valid. Pilih: received, reviewing, considered, approved, atau rejected',
  })
  status: string;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Catatan admin maksimal 500 karakter' })
  adminNote?: string;

  @IsOptional()
  @IsBoolean()
  onlyPending?: boolean;
}
