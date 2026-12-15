import { Controller, Post, Body, Get, Param, Put, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ProductionService } from '../services/production.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CompleteJobCardDto } from '../dtos/production-orchestration.dto';

/**
 * ProductionController - Endpoints específicos del proceso de producción
 */
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@ApiTags('production')
@Controller('production')
export class ProductionController {
  constructor(private readonly productionService: ProductionService) {}

  @Post('batch-qty')
  @ApiOperation({ summary: 'Consultar lotes disponibles de un item (FEFO)' })
  @ApiResponse({ status: 200, description: 'Lotes disponibles consultados exitosamente' })
  async getBatchQty(@Body() body: { item_code: string; warehouse: string }) {
    return await this.productionService.getBatchQty(body.item_code, body.warehouse);
  }

  @Get('work-orders/:id/prepare-transfer')
  @ApiOperation({ summary: 'Preparar transferencia de materia prima desde una Orden de Trabajo' })
  @ApiResponse({ status: 200, description: 'Datos de transferencia preparados con FEFO' })
  async prepareTransfer(@Param('id') id: string) {
    return await this.productionService.prepareMaterialTransfer(id);
  }

  @Get('work-orders/:id/prepare-manufacture')
  @ApiOperation({ summary: 'Preparar entrada de fabricación final desde una Orden de Trabajo' })
  @ApiResponse({ status: 200, description: 'Datos de fabricación preparados con lote sugerido' })
  async prepareManufacture(@Param('id') id: string) {
    return await this.productionService.prepareManufacture(id);
  }

  @Put('job-cards/:id/complete')
  @ApiOperation({ summary: 'Completar una Job Card (tiempos y mermas)' })
  @ApiResponse({ status: 200, description: 'Job Card completada y enviada' })
  async completeJobCard(
    @Param('id') id: string,
    @Body() data: CompleteJobCardDto
  ) {
    return await this.productionService.completeJobCard(id, data);
  }
}
