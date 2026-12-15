import { Controller, Get, Post, Param, Body, UseGuards, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { PurchasesService } from './purchases.service';
import { JwtAuthGuard, Public } from '../auth/guards/jwt-auth.guard';
import { Incoterm } from './purchases.service';
import { BulkQualityInspectionDto } from './dto/bulk-quality-inspection.dto';

@ApiTags('Purchases - Guided Flow')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('purchases')
export class PurchasesController {
  private readonly logger = new Logger(PurchasesController.name);

  constructor(private readonly purchasesService: PurchasesService) {}

  /**
   * Preparar datos para crear Purchase Receipt desde Purchase Order
   */
  @Get('orders/:id/prepare-receipt')
  @ApiOperation({
    summary: 'Preparar datos para crear Purchase Receipt desde Purchase Order',
    description:
      'Obtiene los datos de una Purchase Order y los transforma para pre-llenar un formulario de Purchase Receipt',
  })
  @ApiResponse({
    status: 200,
    description: 'Datos preparados exitosamente',
    schema: {
      example: {
        success: true,
        data: {
          supplier: 'PROV-001',
          supplier_name: 'Proveedor Test',
          posting_date: '2026-04-13',
          company: 'manis castle',
          items: [
            {
              item_code: 'ALM-001',
              item_name: 'Almendra',
              qty: 100,
              warehouse: 'Bodega MP - MC',
              uom: 'Nos',
              purchase_order: 'PUR-ORD-2026-00002',
              purchase_order_item: 'PUR-ORD-2026-00002-1',
            },
          ],
          _source_id: 'PUR-ORD-2026-00002',
          _source_type: 'Purchase Order',
        },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Purchase Order no encontrada' })
  @ApiResponse({ status: 400, description: 'Purchase Order no está enviada' })
  async preparePurchaseReceiptFromOrder(@Param('id') poId: string) {
    this.logger.log(`Preparando PR desde PO: ${poId}`);
    return this.purchasesService.preparePurchaseReceiptFromOrder(poId);
  }

  /**
   * Crear Purchase Receipt con orquestación de lotes
   */
  @Post('receipts')
  @ApiOperation({
    summary: 'Crear Purchase Receipt con orquestación automática de lotes',
    description: 'Crea una Purchase Receipt y, si los ítems tienen lotes que no existen, los crea automáticamente en ERPNext.',
  })
  @ApiResponse({ status: 201, description: 'Purchase Receipt creada exitosamente' })
  async createPurchaseReceipt(@Body() data: any) {
    this.logger.log(`Creando PR orquestada para proveedor: ${data.supplier}`);
    return this.purchasesService.createPurchaseReceipt(data);
  }

  /**
   * Preparar datos para crear Quality Inspection desde Purchase Receipt
   */
  @Get('receipts/:id/prepare-quality-inspection')
  @ApiOperation({
    summary: 'Preparar datos para crear Quality Inspection desde Purchase Receipt',
    description:
      'Obtiene los datos de una Purchase Receipt y los transforma para pre-llenar un formulario de Quality Inspection',
  })
  @ApiResponse({
    status: 200,
    description: 'Datos preparados exitosamente',
    schema: {
      example: {
        success: true,
        data: {
          inspection_type: 'Incoming',
          reference_type: 'Purchase Receipt',
          reference_name: 'MAT-PRE-2026-00003',
          item_code: 'ALM-001',
          item_name: 'Almendra',
          report_date: '2026-04-13',
          inspected_by: 'Administrator',
          sample_size: 1,
          _source_id: 'MAT-PRE-2026-00003',
          _source_type: 'Purchase Receipt',
        },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Purchase Receipt no encontrada' })
  @ApiResponse({ status: 400, description: 'Purchase Receipt no está enviada' })
  async prepareQualityInspectionFromReceipt(@Param('id') prId: string) {
    this.logger.log(`Preparando QI desde PR: ${prId}`);
    return this.purchasesService.prepareQualityInspectionFromReceipt(prId);
  }

  /**
   * Preparar datos para crear Batch desde Quality Inspection
   */
  @Get('quality-inspections/:id/prepare-batch')
  @ApiOperation({
    summary: 'Preparar datos para crear Batch desde Quality Inspection',
    description:
      'Obtiene los datos de una Quality Inspection aprobada y los transforma para pre-llenar un formulario de Batch',
  })
  @ApiResponse({
    status: 200,
    description: 'Datos preparados exitosamente',
    schema: {
      example: {
        success: true,
        data: {
          item: 'ALM-001',
          item_name: 'Almendra',
          manufacturing_date: '2026-04-13',
          _source_id: 'MAT-QA-2026-00003',
          _source_type: 'Quality Inspection',
          _suggested_batch_id: 'ALM-00120260413',
        },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Quality Inspection no encontrada' })
  @ApiResponse({ status: 400, description: 'Quality Inspection no está aprobada' })
  async prepareBatchFromQualityInspection(@Param('id') qiId: string) {
    this.logger.log(`Preparando Batch desde QI: ${qiId}`);
    return this.purchasesService.prepareBatchFromQualityInspection(qiId);
  }

  /**
   * Preparar datos para crear Stock Entry desde Batch
   */
  @Get('batches/:id/prepare-stock-entry')
  @ApiOperation({
    summary: 'Preparar datos para crear Stock Entry desde Batch',
    description:
      'Obtiene los datos de un Batch y los transforma para pre-llenar un formulario de Stock Entry (Material Receipt)',
  })
  @ApiResponse({
    status: 200,
    description: 'Datos preparados exitosamente',
    schema: {
      example: {
        success: true,
        data: {
          stock_entry_type: 'Material Receipt',
          purpose: 'Material Receipt',
          posting_date: '2026-04-13',
          company: 'manis castle',
          items: [
            {
              item_code: 'ALM-001',
              qty: 100,
              batch_no: '0F21656',
              t_warehouse: 'Bodega MP - MC',
            },
          ],
          _source_id: '0F21656',
          _source_type: 'Batch',
        },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Batch no encontrada' })
  async prepareStockEntryFromBatch(@Param('id') batchId: string) {
    this.logger.log(`Preparando Stock Entry desde Batch: ${batchId}`);
    return this.purchasesService.prepareStockEntryFromBatch(batchId);
  }

  /**
   * Crear inspecciones de calidad masivas
   */
  @Post('bulk-quality-inspections')
  @ApiOperation({
    summary: 'Crear inspecciones de calidad masivas',
    description: 'Crea múltiples registros de Quality Inspection en ERPNext a partir de una lista de ítems',
  })
  @ApiResponse({
    status: 201,
    description: 'Inspecciones procesadas',
  })
  async createBulkQualityInspections(@Body() dto: BulkQualityInspectionDto) {
    this.logger.log(`Creando inspecciones masivas para PR: ${dto.reference_name} (${dto.items.length} ítems)`);
    return this.purchasesService.createBulkQualityInspections(dto);
  }

  /**
   * Crear Purchase Receipt desde Purchase Order usando el endpoint nativo de ERPNext
   */
  @Post('orders/:id/make-receipt')
  @ApiOperation({
    summary: 'Crear Purchase Receipt desde Purchase Order',
    description:
      'Usa el endpoint nativo de ERPNext para crear una Purchase Receipt desde una Purchase Order con toda la lógica de negocio correcta',
  })
  @ApiResponse({
    status: 200,
    description: 'Purchase Receipt creada exitosamente',
  })
  @ApiResponse({ status: 404, description: 'Purchase Order no encontrada' })
  @ApiResponse({ status: 400, description: 'Purchase Order no está enviada' })
  async makeReceiptFromOrder(@Param('id') poId: string) {
    this.logger.log(`Creando Purchase Receipt desde Purchase Order: ${poId}`);
    return this.purchasesService.makeReceiptFromOrder(poId);
  }

  /**
   * Asignar un lote a un ítem específico en una Recepción de Compra
   */
  @Post('receipts/:id/assign-batch')
  @ApiOperation({
    summary: 'Asignar un lote a un ítem específico en una Recepción de Compra',
    description: 'Actualiza una fila de ítem en la Recepción de Compra con un número de lote.',
  })
  @ApiResponse({ status: 200, description: 'Lote asignado exitosamente' })
  @ApiResponse({ status: 404, description: 'Recepción no encontrada' })
  @ApiResponse({ status: 400, description: 'Recepción no está en borrador' })
  async assignBatchToReceipt(
    @Param('id') prId: string,
    @Body() body: { item_code: string; batch_no: string },
  ) {
    this.logger.log(`Asignando lote ${body.batch_no} al ítem ${body.item_code} en PR: ${prId}`);
    return this.purchasesService.assignBatchToReceipt(prId, body.item_code, body.batch_no);
  }

  /**
   * Obtener lista de Incoterms (público)
   */
  @Public()
  @Get('incoterms')
  @ApiOperation({
    summary: 'Obtener lista de Incoterms',
    description: 'Obtiene la lista de Incoterms disponibles desde ERPNext (público)',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de Incoterms obtenida exitosamente',
    schema: {
      example: {
        success: true,
        data: [
          { name: 'EXW' },
          { name: 'FOB' },
          { name: 'CIF' },
          { name: 'DDP' }
        ]
      }
    }
  })
  async getIncoterms() {
    this.logger.log('Obteniendo lista de Incoterms desde ERPNext');
    return this.purchasesService.getIncoterms();
  }
}
