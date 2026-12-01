import { IsArray, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class ItemNutritionInputDto {
  @IsOptional()
  @IsNumber()
  calories?: number;

  @IsOptional()
  @IsNumber()
  protein?: number;

  @IsOptional()
  @IsNumber()
  carbs?: number;

  @IsOptional()
  @IsNumber()
  fat?: number;

  @IsOptional()
  @IsNumber()
  fiber?: number;

  @IsOptional()
  @IsNumber()
  calcium?: number;

  @IsOptional()
  @IsNumber()
  iron?: number;

  @IsOptional()
  @IsNumber()
  sodium?: number;

  @IsOptional()
  @IsNumber()
  sugar?: number;

  @IsOptional()
  @IsNumber()
  vitaminA?: number;

  @IsOptional()
  @IsNumber()
  vitaminC?: number;
}

export class MenuItemInputDto {
  @IsString()
  @IsNotEmpty()
  foodId!: string;

  @IsNumber()
  @IsPositive()
  portionGram!: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => ItemNutritionInputDto)
  nutrition?: ItemNutritionInputDto;
}

export class AssessMenuDto {
  @IsString()
  @IsNotEmpty()
  sasaran!: string;

  @IsOptional()
  @IsString()
  jenisKelamin?: 'laki-laki' | 'perempuan' | string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MenuItemInputDto)
  items!: MenuItemInputDto[];
}

export class RecommendMenuDto {
  @IsString()
  @IsNotEmpty()
  sasaran!: string;

  @IsString()
  @IsNotEmpty()
  schoolId!: string;

  @IsOptional()
  @IsString()
  tanggal?: string;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  limit?: number;
}
