import { Body, Controller, Get, Param, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { DeliveryRoutesService } from './delivery-routes.service';

@ApiTags('Inventory - Delivery Routes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('inventory/delivery-routes')
export class DeliveryRoutesController {
  constructor(private readonly service: DeliveryRoutesService) {}

  @Get()
  @ApiOperation({ summary: 'Listar las 3 rutas de entrega de la empresa' })
  async listRoutes() {
    const data = await this.service.listRoutes();
    return { success: true, data };
  }

  @Put(':id')
  @ApiOperation({ summary: 'Actualizar datos base de una ruta de entrega (vehículo, conductor, zona, horario)' })
  async updateRoute(@Param('id') id: string, @Body() body: any) {
    const data = await this.service.updateRoute(id, body);
    return { success: true, data };
  }

  @Get('assignments')
  @ApiOperation({ summary: 'Listar despachos asignados a rutas de entrega' })
  async listAssignments(
    @Query('route_code') route_code?: string,
    @Query('date') date?: string,
  ) {
    const data = await this.service.listAssignments({ route_code, date });
    return { success: true, data };
  }

  @Get('assignments/:stockEntryId')
  @ApiOperation({ summary: 'Obtener ruta, vehículo, conductor y hora de salida de un despacho' })
  async getAssignment(@Param('stockEntryId') stockEntryId: string) {
    const data = await this.service.getAssignmentByStockEntry(stockEntryId);
    return { success: true, data };
  }

  @Put('assignments/:stockEntryId')
  @ApiOperation({ summary: 'Asignar o actualizar ruta, vehículo, conductor y hora de salida a un despacho' })
  async upsertAssignment(
    @Param('stockEntryId') stockEntryId: string,
    @Body() body: any,
    @Req() req: any,
  ) {
    const userEmail = req?.user?.email || req?.user?.username || 'Administrador';
    const data = await this.service.upsertAssignment(stockEntryId, body, userEmail);
    return { success: true, data };
  }
}
