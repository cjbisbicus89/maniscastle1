import { Controller, Get, Post, Put, Delete, Body, Param, Headers, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiBearerAuth } from '@nestjs/swagger';
import { ResourceService } from './resource.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

/**
 * ResourceController - Controller genérico para recursos de ERPNext
 * 
 * Maneja operaciones CRUD para múltiples doctypes usando rutas genéricas:
 * - Purchase Order (usar: purchase-order)
 * - Purchase Receipt (usar: purchase-receipt)
 * - Quality Inspection (usar: quality-inspection)
 * - Batch (usar: batch)
 * - Stock Entry (usar: stock-entry)
 * 
 * Los espacios en los nombres de doctype de ERPNext se reemplazan con guiones en las URLs
 */
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@ApiTags('resource')
@Controller('api/resource')
export class ResourceController {
  private readonly doctypeMap: Record<string, string> = {
    'purchase-order': 'Purchase Order',
    'purchase-receipt': 'Purchase Receipt',
    'quality-inspection': 'Quality Inspection',
    'quality-inspection-template': 'Quality Inspection Template',
    'batch': 'Batch',
    'stock-entry': 'Stock Entry',
    'supplier': 'Supplier',
    'customer': 'Customer',
    'item': 'Item',
    'item-group': 'Item Group',
    'item-price': 'Item Price',
    'warehouse': 'Warehouse',
    'company': 'Company',
    'user': 'User',
    'bom': 'BOM',
    'work-order': 'Work Order',
    'job-card': 'Job Card',
    'workstation': 'Workstation',
    'operation': 'Operation',
    'delivery-note': 'Delivery Note',
    'packing-slip': 'Packing Slip',
    'pos-invoice': 'POS Invoice',
    'sales-invoice': 'Sales Invoice',
    'sales-order': 'Sales Order',
    'payment-entry': 'Payment Entry',
    'price-list': 'Price List',
    'currency': 'Currency',
    'uom': 'UOM',
  };

  constructor(private readonly resourceService: ResourceService) {}

  private getDoctype(routeName: string): string {
    return this.doctypeMap[routeName] || routeName;
  }

  // ==================== ENDPOINTS GENÉRICOS ====================

  @Get(':doctype')
  @ApiOperation({ summary: 'Listar documentos de un doctype' })
  @ApiParam({ name: 'doctype', description: 'Nombre del doctype (ej: purchase-order)' })
  @ApiResponse({ status: 200, description: 'Lista de documentos' })
  async list(@Param('doctype') doctype: string, @Query() query: Record<string, string>) {
    return await this.resourceService.list(this.getDoctype(doctype), query);
  }

  @Get(':doctype/:id')
  @ApiOperation({ summary: 'Obtener documento por ID' })
  @ApiParam({ name: 'doctype', description: 'Nombre del doctype (ej: purchase-order)' })
  @ApiParam({ name: 'id', description: 'ID del documento' })
  @ApiResponse({ status: 200, description: 'Documento encontrado' })
  @ApiResponse({ status: 404, description: 'Documento no encontrado' })
  async get(@Param('doctype') doctype: string, @Param('id') id: string) {
    return await this.resourceService.get(this.getDoctype(doctype), id);
  }

  @Post(':doctype')
  @ApiOperation({ summary: 'Crear documento' })
  @ApiParam({ name: 'doctype', description: 'Nombre del doctype (ej: purchase-order)' })
  @ApiResponse({ status: 201, description: 'Documento creado' })
  async create(@Param('doctype') doctype: string, @Body() data: any) {
    return await this.resourceService.create(this.getDoctype(doctype), data);
  }

  @Put(':doctype/:id')
  @ApiOperation({ summary: 'Actualizar documento' })
  @ApiParam({ name: 'doctype', description: 'Nombre del doctype (ej: purchase-order)' })
  @ApiParam({ name: 'id', description: 'ID del documento' })
  @ApiResponse({ status: 200, description: 'Documento actualizado' })
  async update(@Param('doctype') doctype: string, @Param('id') id: string, @Body() data: any) {
    return await this.resourceService.update(this.getDoctype(doctype), id, data);
  }

  @Put(':doctype/:id/submit')
  @ApiOperation({ summary: 'Submit documento' })
  @ApiParam({ name: 'doctype', description: 'Nombre del doctype (ej: purchase-order)' })
  @ApiParam({ name: 'id', description: 'ID del documento' })
  @ApiResponse({ status: 200, description: 'Documento enviado a aprobación' })
  async submit(@Param('doctype') doctype: string, @Param('id') id: string) {
    return await this.resourceService.submit(this.getDoctype(doctype), id);
  }

  @Put(':doctype/:id/cancel')
  @ApiOperation({ summary: 'Anular/Cancelar documento enviado (docstatus: 2)' })
  @ApiParam({ name: 'doctype', description: 'Nombre del doctype (ej: purchase-order)' })
  @ApiParam({ name: 'id', description: 'ID del documento' })
  @ApiResponse({ status: 200, description: 'Documento anulado' })
  async cancel(
    @Param('doctype') doctype: string,
    @Param('id') id: string,
    @Body() body?: { reason?: string },
  ) {
    return await this.resourceService.cancel(this.getDoctype(doctype), id, body?.reason);
  }

  @Delete(':doctype/:id')
  @ApiOperation({ summary: 'Eliminar documento' })
  @ApiParam({ name: 'doctype', description: 'Nombre del doctype (ej: purchase-order)' })
  @ApiParam({ name: 'id', description: 'ID del documento' })
  @ApiResponse({ status: 200, description: 'Documento eliminado' })
  async delete(@Param('doctype') doctype: string, @Param('id') id: string) {
    return await this.resourceService.delete(this.getDoctype(doctype), id);
  }
}
