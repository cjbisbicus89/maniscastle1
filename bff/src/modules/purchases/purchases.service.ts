import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { ErpNextClientService } from '../users/erpnext/erpnext-client.service';
import { PurchaseReceiptFromOrderDto } from './dto/purchase-receipt-from-order.dto';
import { QualityInspectionFromReceiptDto } from './dto/quality-inspection-from-receipt.dto';
import { BatchFromQualityInspectionDto } from './dto/batch-from-receipt.dto';
import { StockEntryFromBatchDto } from './dto/stock-entry-from-batch.dto';
import { BulkQualityInspectionDto, BulkQualityInspectionResponse } from './dto/bulk-quality-inspection.dto';

export interface Incoterm {
  name: string;
}

@Injectable()
export class PurchasesService {
  private readonly logger = new Logger(PurchasesService.name);

  constructor(private readonly erpNextClient: ErpNextClientService) {}

  /**
   * Preparar datos para crear Purchase Receipt desde Purchase Order
   */
  async preparePurchaseReceiptFromOrder(poId: string): Promise<{ success: boolean; data: PurchaseReceiptFromOrderDto }> {
    try {
      // Fetch PO desde ERPNext
      const poResponse = await this.erpNextClient.get('Purchase Order', poId);
      const po = poResponse.data || poResponse;

      // Validar que PO existe
      if (!po) {
        throw new NotFoundException(`Purchase Order ${poId} no encontrada`);
      }

      // Validar que PO está enviada (docstatus = 1)
      if (po.docstatus !== 1) {
        throw new BadRequestException(
          'La orden de compra debe estar enviada para crear una recepción'
        );
      }

      // Validar que PO no está completamente recibida
      const perReceived = po.per_received || 0;
      if (perReceived >= 100) {
        throw new BadRequestException(
          'Esta orden ya fue recibida completamente'
        );
      }

      // Transformar y retornar
      const items = await Promise.all((po.items || []).map(async (item: any) => {
        // Consultar si el item usa lotes
        let suggestedBatchNo = undefined;
        try {
          const itemRes = await this.erpNextClient.get('Item', item.item_code);
          const itemDoc = itemRes.data || itemRes;
          if (itemDoc && itemDoc.has_batch_no) {
            // Sugerir un nombre de lote basado en el item y fecha actual
            suggestedBatchNo = `${item.item_code}-${new Date().toISOString().split('T')[0].replace(/-/g, '')}`;
          }
        } catch (e) {
          this.logger.warn(`No se pudo verificar has_batch_no para ${item.item_code}`);
        }

        return {
          item_code: item.item_code,
          item_name: item.item_name,
          qty: item.qty - (item.received_qty || 0),
          warehouse: item.warehouse,
          uom: item.uom,
          rate: item.rate,
          discount_percentage: 0,
          discount_amount: 0,
          purchase_order: po.name,
          purchase_order_item: item.name,
          batch_no: suggestedBatchNo,
        };
      }));

      return {
        success: true,
        data: {
          supplier: po.supplier,
          supplier_name: po.supplier_name,
          posting_date: new Date().toISOString().split('T')[0],
          company: po.company,
          ignore_pricing_rule: 1,
          items,
          _source_id: po.name,
          _source_type: 'Purchase Order',
        },
      };
    } catch (error) {
      this.logger.error(
        `Error preparing PR from PO ${poId}:`,
        error.message
      );
      throw error;
    }
  }

  /**
   * Crear Purchase Receipt con orquestación de lotes
   */
  async createPurchaseReceipt(data: any): Promise<{ success: boolean; data: any }> {
    try {
      this.logger.log(`Iniciando orquestación de PR para proveedor: ${data.supplier}`);

      // 1. Orquestación de Lotes: Verificar y crear lotes si no existen
      if (data.items && Array.isArray(data.items)) {
        for (const item of data.items) {
          if (item.batch_no) {
            try {
              // Verificar si el lote existe
              this.logger.log(`Verificando existencia de lote: ${item.batch_no} para item ${item.item_code}`);
              const batchResponse = await this.erpNextClient.get('Batch', item.batch_no);
              const batch = batchResponse.data || batchResponse;
              
              if (!batch) {
                // Si no existe (y el get no lanzó error pero devolvió null), crearlo
                this.logger.log(`Lote ${item.batch_no} no encontrado, procediendo a crear registro maestro`);
                await this.erpNextClient.insert('Batch', {
                  batch_id: item.batch_no,
                  item: item.item_code,
                  manufacturing_date: data.posting_date || new Date().toISOString().split('T')[0],
                });
              }
            } catch (error) {
              // Si el error es 404 (no encontrado), procedemos a crearlo
              if (error.status === 404 || error.message?.includes('not found')) {
                this.logger.log(`Lote ${item.batch_no} no existe (404), creando registro maestro`);
                await this.erpNextClient.insert('Batch', {
                  batch_id: item.batch_no,
                  item: item.item_code,
                  manufacturing_date: data.posting_date || new Date().toISOString().split('T')[0],
                });
              } else {
                throw error;
              }
            }
          }
        }
      }

      // 2. Crear la Recepción de Compra en ERPNext
      const result = await this.erpNextClient.insert('Purchase Receipt', data);
      
      return {
        success: true,
        data: result.data || result,
      };
    } catch (error) {
      this.logger.error(`Error en orquestación de PR:`, error.message);
      throw error;
    }
  }

  /**
   * Crear Purchase Receipt desde Purchase Order usando el endpoint nativo de ERPNext
   */
  async makeReceiptFromOrder(poId: string): Promise<{ success: boolean; data: any }> {
    try {
      // Validar que PO existe
      const poResponse = await this.erpNextClient.get('Purchase Order', poId);
      const po = poResponse.data || poResponse;

      if (!po) {
        throw new NotFoundException(`Purchase Order ${poId} no encontrada`);
      }

      // Validar que PO está enviada (docstatus = 1)
      if (po.docstatus !== 1) {
        throw new BadRequestException(
          'La orden de compra debe estar enviada para crear recepción'
        );
      }

      // Usar el endpoint nativo de ERPNext para crear Purchase Receipt
      const result = await this.erpNextClient.call(
        'erpnext.buying.doctype.purchase_order.purchase_order.make_purchase_receipt',
        { source_name: poId }
      );

      // El endpoint devuelve el Purchase Receipt creado (local, no guardado aún)
      const pr = result?.data || result;

      // Guardar el Purchase Receipt en ERPNext primero
      if (pr && pr.__islocal) {
        const savedPr = await this.erpNextClient.insert('Purchase Receipt', pr);
        const savedPrData = savedPr?.data || savedPr;
        
        // Actualizar los rates de los items para que coincidan con la Purchase Order
        if (savedPrData && savedPrData.name && savedPrData.items) {
          const updatedItems = savedPrData.items.map((item: any) => {
            const poItem = (po.items || []).find((poItem: any) => poItem.name === item.purchase_order_item);
            if (poItem) {
              return {
                name: item.name,
                rate: poItem.rate,
                discount_percentage: 0,
                discount_amount: 0,
              };
            }
            return item;
          });

          // Actualizar el Purchase Receipt con los rates correctos
          await this.erpNextClient.update('Purchase Receipt', savedPrData.name, {
            items: updatedItems,
          });

          // Obtener el Purchase Receipt actualizado
          const updatedPr = await this.erpNextClient.get('Purchase Receipt', savedPrData.name);
          return {
            success: true,
            data: updatedPr.data || updatedPr,
          };
        }
      }

      return {
        success: true,
        data: result,
      };
    } catch (error) {
      this.logger.error(
        `Error making PR from PO ${poId}:`,
        error.message
      );
      throw error;
    }
  }

  /**
   * Preparar datos para crear Quality Inspection desde Purchase Receipt
   */
  async prepareQualityInspectionFromReceipt(prId: string): Promise<{ success: boolean; data: QualityInspectionFromReceiptDto }> {
    try {
      // Fetch PR desde ERPNext
      const prResponse = await this.erpNextClient.get('Purchase Receipt', prId);
      const pr = prResponse.data || prResponse;

      // Validar que PR existe
      if (!pr) {
        throw new NotFoundException(`Purchase Receipt ${prId} no encontrada`);
      }

      // ERPNext requiere crear y validar la Inspección de Calidad en Borrador (docstatus = 0)
      // cuando el ítem exige inspección previa a la compra, y también permite crearla confirmada (docstatus = 1).
      // Solo se bloquea si la recepción fue anulada (docstatus = 2).
      if (pr.docstatus === 2) {
        throw new BadRequestException(
          'No se puede crear una inspección de calidad para una recepción anulada'
        );
      }

      // Retornar datos de todos los ítems de la PR
      if (!pr.items || pr.items.length === 0) {
        throw new BadRequestException('La recepción no tiene ítems');
      }

      // Preparar ítems con sus plantillas y lecturas si existen
      const preparedItems = await Promise.all(
        pr.items.map(async (item: any) => {
          const templateData = await this.getItemQualityTemplate(item.item_code);
          return {
            item_code: item.item_code,
            item_name: item.item_name,
            qty: item.qty,
            warehouse: item.warehouse,
            uom: item.uom,
            quality_inspection_template: templateData?.name,
            readings: templateData?.item_quality_inspection_parameter?.map((p: any) => ({
              specification: p.specification,
              status: 'Accepted',
              min_value: p.min_value,
              max_value: p.max_value,
              value: '',
              numeric: p.numeric,
            })),
          };
        })
      );

      return {
        success: true,
        data: {
          inspection_type: 'Incoming',
          reference_type: 'Purchase Receipt',
          reference_name: pr.name,
          // Mantenemos el primer ítem por compatibilidad (si solo hay uno)
          item_code: pr.items[0].item_code,
          item_name: pr.items[0].item_name,
          // Nueva lista completa para que el frontend pueda elegir
          items: preparedItems,
          report_date: new Date().toISOString().split('T')[0],
          inspected_by: 'Administrator',
          sample_size: 1,
          _source_id: pr.name,
          _source_type: 'Purchase Receipt',
        },
      };
    } catch (error) {
      this.logger.error(
        `Error preparing QI from PR ${prId}:`,
        error.message
      );
      throw error;
    }
  }

  /**
   * Preparar datos para crear Batch desde Quality Inspection
   */
  async prepareBatchFromQualityInspection(qiId: string): Promise<{ success: boolean; data: BatchFromQualityInspectionDto; message?: string }> {
    try {
      // Fetch QI desde ERPNext
      const qiResponse = await this.erpNextClient.get('Quality Inspection', qiId);
      const qi = qiResponse.data || qiResponse;

      // Validar que QI existe
      if (!qi) {
        throw new NotFoundException(`Quality Inspection ${qiId} no encontrada`);
      }

      // Validar que QI está aprobada (status = 'Accepted')
      if (qi.status !== 'Accepted') {
        throw new BadRequestException(
          'Solo se puede crear un lote desde una inspección aprobada (Accepted)'
        );
      }

      // Validar que el item tiene has_batch_no=1 (raíz del problema)
      const itemResponse = await this.erpNextClient.get('Item', qi.item_code);
      const item = itemResponse.data || itemResponse;
      if (!item.has_batch_no) {
        throw new BadRequestException(
          `El item ${qi.item_code} no tiene activado el uso de lotes en ERPNext. Active "Has Batch No" en el Item Master antes de continuar.`
        );
      }

      // Retornar datos
      const reportDate = qi.report_date || new Date().toISOString().split('T')[0];
      const suggestedBatchId = `${qi.item_code}-${reportDate.replace(/-/g, '')}`;

      const data: BatchFromQualityInspectionDto = {
        item: qi.item_code,
        item_name: qi.item_name,
        manufacturing_date: reportDate,
        _source_id: qi.name,
        _source_type: 'Quality Inspection',
        _suggested_batch_id: suggestedBatchId,
        reference_type: qi.reference_type,
        reference_name: qi.reference_name,
        sample_size: qi.sample_size,
        inspected_by: qi.inspected_by,
        report_date: qi.report_date,
      };

      // Agregar resumen de lecturas si existen
      if (qi.readings && Array.isArray(qi.readings)) {
        data.readings_summary = {
          total: qi.readings.length,
          accepted: qi.readings.filter((r: any) => r.status === 'Accepted').length,
          rejected: qi.readings.filter((r: any) => r.status === 'Rejected').length,
        };
      }

      // Intentar obtener más info del documento de referencia (ej: Purchase Receipt)
      if (qi.reference_type === 'Purchase Receipt' && qi.reference_name) {
        try {
          const prResponse = await this.erpNextClient.get('Purchase Receipt', qi.reference_name);
          const pr = prResponse.data || prResponse;
          if (pr) {
            data.supplier = pr.supplier;
            // Buscar el almacén específico para el ítem en la tabla de items de la recepción
            if (pr.items && Array.isArray(pr.items)) {
              const itemRow = pr.items.find((row: any) => row.item_code === qi.item_code);
              if (itemRow) {
                data.warehouse = itemRow.warehouse || pr.set_warehouse;
              }
            }
          }
        } catch (error) {
          this.logger.warn(`No se pudo obtener detalle adicional del documento de referencia ${qi.reference_name}`);
        }
      }

      return {
        success: true,
        data,
      };
    } catch (error) {
      this.logger.error(
        `Error preparing Batch from QI ${qiId}:`,
        error.message
      );
      throw error;
    }
  }

  /**
   * Preparar datos para crear Stock Entry desde Batch
   */
  async prepareStockEntryFromBatch(batchId: string): Promise<{ success: boolean; data: StockEntryFromBatchDto }> {
    try {
      // Fetch Batch desde ERPNext
      const batchResponse = await this.erpNextClient.get('Batch', batchId);
      const batch = batchResponse.data || batchResponse;

      // Validar que Batch existe
      if (!batch) {
        throw new NotFoundException(`Batch ${batchId} no encontrada`);
      }

      // Retornar datos
      return {
        success: true,
        data: {
          stock_entry_type: 'Material Receipt',
          purpose: 'Material Receipt',
          posting_date: new Date().toISOString().split('T')[0],
          company: 'manis castle',
          items: [
            {
              item_code: batch.item,
              qty: batch.batch_qty || 1,
              batch_no: batch.name,
              t_warehouse: 'Bodega MP - MC',
            },
          ],
          _source_id: batch.name,
          _source_type: 'Batch',
        },
      };
    } catch (error) {
      this.logger.error(
        `Error preparing Stock Entry from Batch ${batchId}:`,
        error.message
      );
      throw error;
    }
  }

  /**
   * Crear inspecciones de calidad masivas
   */
  async createBulkQualityInspections(dto: BulkQualityInspectionDto): Promise<BulkQualityInspectionResponse> {
    const results = [];
    
    for (const itemCode of dto.items) {
      try {
        const payload = {
          inspection_type: dto.inspection_type,
          reference_type: dto.reference_type,
          reference_name: dto.reference_name,
          item_code: itemCode,
          report_date: dto.report_date,
          sample_size: dto.sample_size,
          inspected_by: dto.inspected_by,
          status: dto.status || 'Draft',
        };

        const response = await this.erpNextClient.insert('Quality Inspection', payload);
        const data = response.data || response;
        
        results.push({
          item_code: itemCode,
          success: true,
          name: data.name,
        });
      } catch (error) {
        this.logger.error(`Error creating bulk QI for item ${itemCode}:`, error.message);
        results.push({
          item_code: itemCode,
          success: false,
          message: error.message,
        });
      }
    }

    return {
      success: results.some(r => r.success),
      results,
    };
  }

  /**
   * Obtener lista de Incoterms desde ERPNext
   */
  async getIncoterms(): Promise<{ success: boolean; data: Incoterm[] }> {
    try {
      const response = await this.erpNextClient.get('Incoterm');
      const incoterms = response.data || response;
      
      // ERPNext devuelve la data en formato { data: [...] }
      const data = Array.isArray(incoterms) ? incoterms : (incoterms.data || []);
      
      this.logger.log(`Obtenidos ${data.length} incoterms desde ERPNext`);
      
      return {
        success: true,
        data: data
      };
    } catch (error) {
      this.logger.error('Error obteniendo incoterms desde ERPNext:', error.message);
      throw error;
    }
  }

  /**
   * Obtener la plantilla de inspección de calidad para un ítem
   */
  private async getItemQualityTemplate(itemCode: string): Promise<any | null> {
    try {
      // 1. Buscar el ítem para ver si tiene una plantilla asignada
      const itemResponse = await this.erpNextClient.get('Item', itemCode);
      const item = itemResponse.data || itemResponse;
      
      if (item?.quality_inspection_template) {
        const templateResponse = await this.erpNextClient.get('Quality Inspection Template', item.quality_inspection_template);
        return templateResponse.data || templateResponse;
      }
      
      return null;
    } catch (error) {
      this.logger.warn(`No se pudo obtener plantilla de calidad para el ítem ${itemCode}: ${error.message}`);
      return null;
    }
  }

  /**
   * Asignar un lote a un ítem específico en una Recepción de Compra
   */
  async assignBatchToReceipt(prId: string, itemCode: string, batchNo: string): Promise<{ success: boolean; data: any }> {
    try {
      this.logger.log(`Iniciando asignación de lote ${batchNo} al ítem ${itemCode} en la recepción ${prId}`);

      // 1. Obtener la recepción actual
      const prResponse = await this.erpNextClient.get('Purchase Receipt', prId);
      const pr = prResponse.data || prResponse;

      if (!pr) {
        throw new NotFoundException(`Recepción de Compra ${prId} no encontrada`);
      }

      // 2. Validar que está en borrador (docstatus=0)
      // Si ya está enviada, no podemos hacer nada automáticamente
      if (pr.docstatus !== 0) {
        this.logger.warn(`La recepción ${prId} no está en estado borrador (docstatus=${pr.docstatus}). Omitiendo auto-asignación.`);
        return { 
          success: false, 
          data: pr,
          message: 'La recepción ya no está en estado borrador. No se pudo auto-asignar el lote.' 
        } as any;
      }

      // 3. Actualizar la tabla de ítems
      // Buscamos ítems que coincidan con el código y que aún NO tengan lote asignado
      // o que tengan el mismo lote (idempotencia)
      let updatedCount = 0;
      const updatedItems = pr.items.map((item: any) => {
        if (item.item_code === itemCode && (!item.batch_no || item.batch_no === '')) {
          updatedCount++;
          return {
            ...item,
            batch_no: batchNo,
          };
        }
        return item;
      });

      if (updatedCount === 0) {
        this.logger.log(`No se encontraron filas pendientes de lote para el ítem ${itemCode} en ${prId}`);
        return { success: true, data: pr, message: 'El lote ya estaba asignado o no se encontró el ítem.' } as any;
      }

      // 4. Guardar cambios en ERPNext
      const result = await this.erpNextClient.update('Purchase Receipt', prId, {
        items: updatedItems,
      });

      this.logger.log(`Lote asignado exitosamente a ${updatedCount} fila(s)`);

      return {
        success: true,
        data: result.data || result,
      };
    } catch (error) {
      this.logger.error(`Error crítico asignando lote a recepción:`, error.message);
      throw error;
    }
  }
}
