import { IsString, IsNotEmpty, IsEnum, IsNumber, IsOptional, Min, Max, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductCategory } from '../entities/product.entity';

export class CreateProductDto {
  @ApiProperty({ description: 'ERPNext item code in format ABC123', example: 'DLC001' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[A-Z]{3}\d{3}$/, { message: 'Code must be format ABC123' })
  erpnextItemCode: string;

  @ApiProperty({ description: 'Product name', example: 'Dulce de Leche' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ description: 'Product category', enum: ProductCategory, example: ProductCategory.Dlc })
  @IsEnum(ProductCategory)
  category: ProductCategory;

  @ApiProperty({ description: 'Base cost in pesos', example: 1264, minimum: 480, maximum: 25000 })
  @IsNumber()
  @Min(480)
  @Max(25000)
  baseCost: number;

  @ApiProperty({ description: 'Profit margin (0-1)', example: 0.35, minimum: 0.1, maximum: 0.8 })
  @IsNumber()
  @Min(0.1)
  @Max(0.8)
  margin: number;

  @ApiPropertyOptional({ description: 'Initial stock', example: 100, minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  initialStock?: number;

  @ApiPropertyOptional({ description: 'Minimum stock level', example: 10, minimum: 1 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  minStock?: number;
}
