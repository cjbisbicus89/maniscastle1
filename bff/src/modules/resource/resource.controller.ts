import { Controller, Get, Post, Put, Delete, Body, Param, Headers, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiBearerAuth } from '@nestjs/swagger';
import { ResourceService } from './resource.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { EmailService } from '../email/email.service';
import type { EmailModuleKey } from '../email/entities/email-config.entity';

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

  constructor(
    private readonly resourceService: ResourceService,
    private readonly emailService: EmailService,
  ) {}

  private mapDoctypeToEmailModule(erpDoctype: string): { module: EmailModuleKey; label: string } | null {
    switch (erpDoctype) {
      case 'Purchase Order':
        return { module: 'compras', label: 'Orden de Compra' };
      case 'Purchase Receipt':
        return { module: 'compras', label: 'Recepción de Compra' };
      case 'Quality Inspection':
        return { module: 'calidad', label: 'Inspección de Calidad' };
      case 'Batch':
        return { module: 'calidad', label: 'Lote' };
      case 'BOM':
        return { module: 'produccion', label: 'Receta (BOM)' };
      case 'Work Order':
        return { module: 'produccion', label: 'Orden de Producción' };
      case 'Job Card':
        return { module: 'produccion', label: 'Tarjeta de Operación' };
      case 'Stock Entry':
        return { module: 'inventario', label: 'Movimiento de Inventario' };
      case 'Sales Invoice':
        return { module: 'ventas', label: 'Factura de Venta' };
      case 'POS Invoice':
        return { module: 'ventas', label: 'Ticket POS' };
      case 'Payment Entry':
        return { module: 'ventas', label: 'Pago Registrado' };
      default:
        return null;
    }
  }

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
    const erpDoctype = this.getDoctype(doctype);
    const created = await this.resourceService.create(erpDoctype, data);
    const mapped = this.mapDoctypeToEmailModule(erpDoctype);
    if (mapped) {
      const refId = created?.data?.name || created?.name || '';
      const extra = data?.supplier_name || data?.supplier || data?.customer_name || data?.customer || data?.item_name || data?.item || '';
      this.emailService
        .notifyModuleEvent({
          module: mapped.module,
          eventKey: `${doctype}.created`,
          title: `Nuevo registro: ${mapped.label}`,
          summary: `Se creó ${mapped.label}${refId ? ` ${refId}` : ''}${extra ? ` (${extra})` : ''}.`,
          referenceId: refId || undefined,
        })
        .catch(() => {});
    }
    return created;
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
    const erpDoctype = this.getDoctype(doctype);
    const res = await this.resourceService.submit(erpDoctype, id);
    const mapped = this.mapDoctypeToEmailModule(erpDoctype);
    if (mapped) {
      this.emailService
        .notifyModuleEvent({
          module: mapped.module,
          eventKey: `${doctype}.submitted`,
          title: `${mapped.label} confirmada`,
          summary: `El documento ${id} (${mapped.label}) fue confirmado en ERPNext.`,
          referenceId: id,
        })
        .catch(() => {});
    }
    return res;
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
    const erpDoctype = this.getDoctype(doctype);
    const res = await this.resourceService.cancel(erpDoctype, id, body?.reason);
    const mapped = this.mapDoctypeToEmailModule(erpDoctype);
    this.emailService
      .notifyModuleEvent({
        module: 'auditoria',
        eventKey: `${doctype}.cancelled`,
        title: `Documento anulado: ${mapped?.label || erpDoctype}`,
        summary: `Se anuló el documento ${id}${body?.reason ? ` · Motivo: ${body.reason}` : ''}.`,
        referenceId: id,
      })
      .catch(() => {});
    return res;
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
