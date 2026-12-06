import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { ErpNextClientService } from '../../users/erpnext/erpnext-client.service';
import { 
  MaterialTransferPreparationResponseDto, 
  ManufacturePreparationResponseDto,
  CompleteJobCardDto 
} from '../dtos/production-orchestration.dto';

/**
 * ProductionService - Servicio específico para operaciones de producción
 * 
 * Maneja operaciones especiales de producción que no están cubiertas por el ResourceService genérico.
 */
@Injectable()
export class ProductionService {
  private readonly logger = new Logger(ProductionService.name);

  constructor(private readonly erpNextClient: ErpNextClientService) {}

  /**
   * Consultar lotes disponibles de un item (FEFO)
   */
  async getBatchQty(itemCode: string, warehouse: string): Promise<any> {
    try {
      this.logger.log(`Getting batch qty for item ${itemCode} in warehouse ${warehouse}`);
      const result = await this.erpNextClient.call(
        'erpnext.stock.doctype.batch.batch.get_batch_qty',
        {
          item_code: itemCode,
          warehouse: warehouse
        }
      );
      return result;
    } catch (error) {
      this.logger.error(`Error getting batch qty for ${itemCode}: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * Preparar transferencia de materia prima a WIP basada en una Work Order
   */
  async prepareMaterialTransfer(woId: string): Promise<MaterialTransferPreparationResponseDto> {
    try {
      this.logger.log(`Preparando transferencia para WO: ${woId}`);
      
      const woResponse = await this.erpNextClient.get('Work Order', woId);
      const wo = woResponse.data || woResponse;

      if (!wo) throw new NotFoundException(`Work Order ${woId} no encontrada`);
      if (wo.docstatus !== 1) throw new BadRequestException(`Work Order ${woId} debe estar enviada (Submitted)`);

      const items = [];
      for (const reqItem of (wo.required_items || [])) {
        // Consultar lotes FEFO
        const batchesResponse = await this.getBatchQty(reqItem.item_code, reqItem.source_warehouse || wo.wip_warehouse);
        const batches = batchesResponse.message || [];
        
        // Seleccionar el lote más antiguo (FEFO)
        const bestBatch = batches.length > 0 ? batches[0] : null;

        items.push({
          item_code: reqItem.item_code,
          item_name: reqItem.item_name,
          qty: reqItem.required_qty - (reqItem.transferred_qty || 0),
          uom: reqItem.uom || 'Nos',
          s_warehouse: reqItem.source_warehouse || wo.wip_warehouse,
          t_warehouse: wo.wip_warehouse,
          batch_no: bestBatch?.batch_no,
          available_qty: bestBatch?.qty
        });
      }

      return {
        work_order: wo.name,
        from_warehouse: items[0]?.s_warehouse || '',
        to_warehouse: wo.wip_warehouse,
        company: wo.company,
        items
      };
    } catch (error) {
      this.logger.error(`Error preparando transferencia para ${woId}: ${error.message}`);
      throw error;
    }
  }

  /**
   * Preparar entrada de fabricación final (Manufacture)
   */
  async prepareManufacture(woId: string): Promise<ManufacturePreparationResponseDto> {
    try {
      this.logger.log(`Preparando fabricación final para WO: ${woId}`);
      
      const woResponse = await this.erpNextClient.get('Work Order', woId);
      const wo = woResponse.data || woResponse;

      if (!wo) throw new NotFoundException(`Work Order ${woId} no encontrada`);
      
      const dateStr = new Date().toISOString().split('T')[0].replace(/-/g, '');
      const suggestedBatch = `${wo.production_item}-${dateStr}-A`;

      const items = [];
      // Agregar el Producto Terminado
      items.push({
        item_code: wo.production_item,
        item_name: wo.item_name,
        qty: wo.qty - (wo.produced_qty || 0),
        uom: wo.uom || 'Nos',
        t_warehouse: wo.fg_warehouse,
        batch_no: suggestedBatch,
        is_finished_item: true
      });

      // Agregar materias primas consumidas desde WIP (simplificado para el form inicial)
      for (const reqItem of (wo.required_items || [])) {
        items.push({
          item_code: reqItem.item_code,
          item_name: reqItem.item_name,
          qty: reqItem.required_qty,
          uom: reqItem.uom || 'Nos',
          s_warehouse: wo.wip_warehouse,
          is_finished_item: false
        });
      }

      return {
        work_order: wo.name,
        bom_no: wo.bom_no,
        fg_warehouse: wo.fg_warehouse,
        fg_completed_qty: wo.qty - (wo.produced_qty || 0),
        company: wo.company,
        suggested_batch_no: suggestedBatch,
        items
      };
    } catch (error) {
      this.logger.error(`Error preparando fabricación para ${woId}: ${error.message}`);
      throw error;
    }
  }

  /**
   * Completar una Job Card
   */
  async completeJobCard(id: string, data: CompleteJobCardDto): Promise<any> {
    try {
      this.logger.log(`Completando Job Card: ${id}`);
      
      // En ERPNext v15, completar una Job Card implica actualizar sus tiempos 
      // y moverla a docstatus 1 para que el costo se asigne.
      const updateData = {
        ...data,
        docstatus: 1
      };

      return await this.erpNextClient.update('Job Card', id, updateData);
    } catch (error) {
      this.logger.error(`Error completando Job Card ${id}: ${error.message}`);
      throw error;
    }
  }
}
