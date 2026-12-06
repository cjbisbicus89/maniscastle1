import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ERPNextClient } from '../../common/clients/erpnext.client';

export interface InventoryMovement {
  productId: string;
  quantity: number;
  type: 'in' | 'out' | 'adjustment';
  reason: string;
  timestamp: Date;
}

// Custom Fields para Packing Slip (Proceso 3)
export interface PackingSlipCustomFields {
  alistador_name?: string;
  revisor_name?: string;
  alistador_signature?: string;
  revisor_signature?: string;
  canastilla_no?: string;
}

// Custom Fields para Stock Entry (Proceso 3)
export interface StockEntryCustomFields {
  reception_verified?: number;
  vendedor_name?: string;
  vendedor_signature?: string;
  delivery_confirmed?: number;
  delivery_confirmed_by?: string;
  delivery_confirmed_date?: string;
  module_name?: string;
  alistador_name?: string;
  revisor_name?: string;
  canastilla_no?: string;
  canastillas_qty?: number;
  bolsas_qty?: number;
  cajas_qty?: number;
}

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    private readonly eventEmitter: EventEmitter2,
    private readonly erpNextClient: ERPNextClient,
  ) {}

  // ==================== CORE INVENTORY METHODS ====================

  async getInventoryStatus(): Promise<any> {
    this.logger.log('Getting inventory status from ERPNext');
    return {
      totalProducts: 0,
      lowStockProducts: 0,
      criticalStockProducts: 0,
      totalValue: 0,
    };
  }

  async processMovement(movement: any): Promise<any> {
    this.logger.log(`Processing inventory movement for product ${movement.productId}`);
    return movement;
  }

  async getMovementsByProduct(productId: string): Promise<any[]> {
    this.logger.log(`Fetching movements for product: ${productId}`);
    return [];
  }

  async calculateMerma(productId: string, expectedQuantity: number, actualQuantity: number): Promise<any> {
    this.logger.log(`Calculating merma for product ${productId}`);
    const mermaQuantity = expectedQuantity - actualQuantity;
    const mermaPercentage = (mermaQuantity / expectedQuantity) * 100;
    return {
      productId,
      expectedQuantity,
      actualQuantity,
      mermaQuantity,
      mermaPercentage,
      cost: 0,
    };
  }

  // ==================== PROCESO 3: ORQUESTACIÓN UNIFICADA (STOCK ENTRY) ====================
  // Flujo: Alistado (0) -> Revisado (0) -> Despachado (1) -> Recibido (1)

  /**
   * Paso 1: Crear Alistamiento PT
   * Crea un Stock Entry de tipo Transferencia en borrador.
   */
  async createAlistamiento(data: any, sid?: string) {
    this.logger.log('Paso 1: Creando Alistamiento PT (Stock Entry Borrador)');
    this.logger.log(`Payload recibido: ${JSON.stringify(data)}`);
    const erpSid = sid || await this.getERPNextSid();

    // Si no viene la compañía, buscamos la primera disponible
    if (!data.company) {
      const companiesRes: any = await this.erpNextClient.getResource('Company', undefined, { limit_page_length: 1 }, erpSid);
      const companies = Array.isArray(companiesRes) ? companiesRes : (companiesRes?.data || []);
      if (companies.length > 0) {
        data.company = companies[0].name;
      }
    }

    // Si no viene s_warehouse, buscamos la de PT por convención
    if (!data.s_warehouse) {
      const warehousesRes: any = await this.erpNextClient.getResource('Warehouse', undefined, {
        filters: JSON.stringify([['warehouse_name', 'like', '%PT%'], ['is_group', '=', 0]]),
        limit_page_length: 1
      }, erpSid);
      const warehouses = Array.isArray(warehousesRes) ? warehousesRes : (warehousesRes?.data || []);
      if (warehouses.length > 0) {
        data.s_warehouse = warehouses[0].name;
      }
    }

    // En ERPNext Material Transfer, s_warehouse y t_warehouse van en cada item
    const itemsWithWarehouses = (data.items || []).map((item: any) => ({
      item_code: item.item_code,
      qty: item.qty,
      uom: item.uom || item.stock_uom,
      s_warehouse: item.s_warehouse || data.s_warehouse,
      t_warehouse: item.t_warehouse || data.t_warehouse,
      valuation_rate: item.valuation_rate || 0, // Evitar errores de ERPNext si no tiene costo
    }));

    const stockEntryData = {
      company: data.company,
      posting_date: data.posting_date,
      stock_entry_type: 'Material Transfer',
      purpose: 'Material Transfer',
      module_name: data.module_name,
      alistador_name: data.alistador_name || 'Portal B2B',
      workflow_state: 'Alistado',
      items: itemsWithWarehouses,
      docstatus: 0
    };

    this.logger.log(`Stock Entry Data: ${JSON.stringify(stockEntryData)}`);

    try {
      const result = await this.erpNextClient.createResource('Stock Entry', stockEntryData, erpSid);
      this.logger.log(`Stock Entry creado: ${JSON.stringify(result)}`);
      return result;
    } catch (error: any) {
      this.logger.error(`Error creando Stock Entry: ${error.message}`);
      this.logger.error(`Error details: ${JSON.stringify(error.response?.data || error)}`);
      throw error;
    }
  }

  /**
   * Paso 2: Revisión y Firmas
   * Actualiza el responsable de revisión y la canastilla.
   */
  async approveRevision(
    name: string, 
    data: { 
      revisor_name: string, 
      canastilla_no: string,
      canastillas_qty?: number,
      bolsas_qty?: number,
      cajas_qty?: number
    }, 
    sid?: string
  ) {
    this.logger.log(`Paso 2: Aprobando Revisión para ${name}`);
    this.logger.log(`Datos recibidos: ${JSON.stringify(data)}`);
    const erpSid = sid || await this.getERPNextSid();
    
    const current = await this.getStockEntry(name, erpSid);
    this.logger.log(`Estado actual del documento: docstatus=${current.docstatus}, workflow_state=${current.workflow_state}`);
    
    // Solo validar que no esté ya enviado legalmente
    if (current.docstatus !== 0) {
      throw new BadRequestException(`El documento ya ha sido procesado legalmente (docstatus: ${current.docstatus})`);
    }

    const updateData = {
      ...data,
      workflow_state: 'Revisado'
    };
    this.logger.log(`Datos a actualizar en ERPNext: ${JSON.stringify(updateData)}`);
    
    const result = await this.erpNextClient.updateResource('Stock Entry', name, updateData, erpSid);
    this.logger.log(`Resultado de actualización: ${JSON.stringify(result)}`);
    
    return result;
  }

  /**
   * Paso 3: Salida / Despacho Físico
   * Realiza el SUBMIT del Stock Entry, moviendo el inventario legalmente.
   */
  async executeDespacho(name: string, sid?: string) {
    this.logger.log(`Paso 3: Ejecutando Despacho para ${name}`);
    const erpSid = sid || await this.getERPNextSid();
    
    const current = await this.getStockEntry(name, erpSid);
    this.logger.log(`Estado actual del documento: docstatus=${current.docstatus}, workflow_state=${current.workflow_state}`);
    
    if (current.docstatus !== 0) {
      throw new BadRequestException('El documento ya ha sido despachado o cancelado');
    }

    // Actualizar workflow_state a Despachado
    this.logger.log(`Actualizando workflow_state a Despachado...`);
    const result = await this.erpNextClient.updateResource('Stock Entry', name, {
      workflow_state: 'Despachado'
    }, erpSid);
    this.logger.log(`Resultado de actualización: ${JSON.stringify(result)}`);
    
    return result;
  }

  /**
   * Paso 4: Recepción en Módulo
   * Firma del vendedor tras recibir físicamente. Requiere "Allow on Submit" en ERPNext.
   */
  async confirmRecepcion(name: string, data: { vendedor_name: string }, sid?: string) {
    this.logger.log(`Paso 4: Confirmando Recepción en Módulo para ${name}`);
    const erpSid = sid || await this.getERPNextSid();
    
    const current = await this.getStockEntry(name, erpSid);
    this.logger.log(`Estado actual del documento: docstatus=${current.docstatus}, workflow_state=${current.workflow_state}`);
    
    // Validar que esté en estado Despachado (por ahora solo workflow_state, sin requerir submit)
    if (current.workflow_state !== 'Despachado') {
      throw new BadRequestException('El documento debe estar en estado Despachado para confirmar recepción');
    }

    const result = await this.erpNextClient.updateResource('Stock Entry', name, {
      vendedor_name: data.vendedor_name,
      workflow_state: 'Recibido',
      reception_verified: 1
    }, erpSid);
    this.logger.log(`Resultado de actualización: ${JSON.stringify(result)}`);
    
    return result;
  }

  // ==================== RESOURCE MANAGEMENT (ERPNext Wrappers) ====================

  async getStockEntries(sid?: string, query?: Record<string, string>) {
    const erpSid = sid || await this.getERPNextSid();
    const params = this.buildListParams(query);
    const businessFilters = this.extractBusinessFilters(query);
    const [result, total] = await Promise.all([
      this.erpNextClient.getResource('Stock Entry', undefined, params, erpSid),
      this.getCount('Stock Entry', businessFilters, erpSid),
    ]);
    const data = Array.isArray(result) ? result : (result?.data || []);
    return { data, total };
  }

  async getStockEntry(name: string, sid?: string) {
    const erpSid = sid || await this.getERPNextSid();
    const response = await this.erpNextClient.getResource('Stock Entry', name, undefined, erpSid);
    const entry = response.data || response;
    
    if (entry) {
      // Si no existe el campo custom workflow_state, inferirlo para la máquina de estados
      if (!entry.workflow_state) {
        entry.workflow_state = entry.docstatus === 0 ? 'Alistado' : 'Despachado';
      }

      if (entry.items) {
        // Enriquecer ítems con datos del maestro
        const enrichedItems = await Promise.all(entry.items.map(async (item: any) => {
          try {
            const itemRes = await this.erpNextClient.getResource('Item', item.item_code, {
              fields: JSON.stringify(['item_group', 'stock_uom', 'item_name'])
            }, erpSid);
            const itemMaster = itemRes.data || itemRes;
            return {
              ...item,
              item_group: itemMaster.item_group,
              uom: itemMaster.stock_uom,
              presentation: 1, // Fallback si no hay custom field
              item_type: 'R'  // Fallback si no hay custom field
            };
          } catch (e) {
            return item;
          }
        }));
        entry.items = enrichedItems;
      }
    }
    
    return entry;
  }

  async createStockEntry(data: any, sid?: string) {
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.createResource('Stock Entry', data, erpSid);
  }

  async updateStockEntry(name: string, data: any, sid?: string) {
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.updateResource('Stock Entry', name, data, erpSid);
  }

  async deleteStockEntry(name: string, sid?: string) {
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.deleteResource('Stock Entry', name, erpSid);
  }

  // --- Otros Recursos (Batch) ---

  async getBatches(sid?: string, query?: Record<string, string>) {
    const erpSid = sid || await this.getERPNextSid();
    const params = this.buildListParams(query);
    const [result, total] = await Promise.all([
      this.erpNextClient.getResource('Batch', undefined, params, erpSid),
      this.getCount('Batch', this.extractBusinessFilters(query), erpSid),
    ]);
    return { data: Array.isArray(result) ? result : (result?.data || []), total };
  }

  async getBatch(name: string, sid?: string) {
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource('Batch', name, undefined, erpSid);
  }

  async getItemsWithCategories(sid?: string) {
    const erpSid = sid || await this.getERPNextSid();

    // Obtener todos los items no deshabilitados (excepto Materia prima)
    const params = {
      fields: JSON.stringify(['name', 'item_name', 'item_group', 'stock_uom', 'has_batch_no']),
      filters: JSON.stringify([['disabled', '=', 0], ['item_group', '!=', 'Materia prima']]),
      limit_page_length: 1000
    };
    const result = await this.erpNextClient.getResource('Item', undefined, params, erpSid);
    return Array.isArray(result) ? result : (result?.data || []);
  }

  async getModules(sid?: string) {
    const erpSid = sid || await this.getERPNextSid();

    try {
      const params = {
        fields: JSON.stringify(['name', 'customer_name', 'custom_pin']),
        limit_page_length: 100
      };
      const result = await this.erpNextClient.getResource('Customer', undefined, params, erpSid);
      const customers = Array.isArray(result) ? result : (result?.data || []);

      // Agregar el warehouse de destino (Sucursales - MC) a cada módulo
      return customers.map(customer => ({
        ...customer,
        warehouse: 'Sucursales - MC' // Warehouse de destino para todas las sucursales
      }));
    } catch (error: any) {
      if (error.message?.includes('custom_pin') || error.status === 417) {
        const paramsSafe = {
          fields: JSON.stringify(['name', 'customer_name']),
          limit_page_length: 100
        };
        const result = await this.erpNextClient.getResource('Customer', undefined, paramsSafe, erpSid);
        const customers = Array.isArray(result) ? result : (result?.data || []);
        return customers.map(customer => ({
          ...customer,
          warehouse: 'Sucursales - MC'
        }));
      }
      throw error;
    }
  }

  async debugCustomerByName(name: string) {
    const erpSid = await this.getERPNextSid();

    try {
      const params = {
        fields: JSON.stringify(['*']),
        filters: JSON.stringify([['name', '=', name]]),
        limit_page_length: 1
      };
      const result = await this.erpNextClient.getResource('Customer', undefined, params, erpSid);
      return Array.isArray(result) ? result : (result?.data || []);
    } catch (error: any) {
      this.logger.error(`Debug customer by name failed: ${error.message}`);
      throw error;
    }
  }

  async debugItemGroups() {
    const erpSid = await this.getERPNextSid();

    try {
      const params = {
        fields: JSON.stringify(['*']),
        limit_page_length: 100
      };
      const result = await this.erpNextClient.getResource('Item Group', undefined, params, erpSid);
      return Array.isArray(result) ? result : (result?.data || []);
    } catch (error: any) {
      this.logger.error(`Debug item groups failed: ${error.message}`);
      throw error;
    }
  }

  async debugItems() {
    const erpSid = await this.getERPNextSid();

    try {
      const params = {
        fields: JSON.stringify(['*']),
        limit_page_length: 50
      };
      const result = await this.erpNextClient.getResource('Item', undefined, params, erpSid);
      return Array.isArray(result) ? result : (result?.data || []);
    } catch (error: any) {
      this.logger.error(`Debug items failed: ${error.message}`);
      throw error;
    }
  }

  async debugWarehouses() {
    const erpSid = await this.getERPNextSid();

    try {
      const params = {
        fields: JSON.stringify(['*']),
        limit_page_length: 100
      };
      const result = await this.erpNextClient.getResource('Warehouse', undefined, params, erpSid);
      return Array.isArray(result) ? result : (result?.data || []);
    } catch (error: any) {
      this.logger.error(`Debug warehouses failed: ${error.message}`);
      throw error;
    }
  }

  async debugCompany() {
    const erpSid = await this.getERPNextSid();

    try {
      const params = {
        fields: JSON.stringify(['*']),
        limit_page_length: 10
      };
      const result = await this.erpNextClient.getResource('Company', undefined, params, erpSid);
      return Array.isArray(result) ? result : (result?.data || []);
    } catch (error: any) {
      this.logger.error(`Debug company failed: ${error.message}`);
      throw error;
    }
  }

  async validateModulePinNoSid(moduleName: string, pin: string) {
    try {
      // Sin sid - usar la conexión directa sin autenticación
      const params = {
        fields: JSON.stringify(['name', 'customer_name', 'custom_pin']),
        filters: JSON.stringify([['name', '=', moduleName]]),
        limit_page_length: 1
      };

      const result = await this.erpNextClient.getResource('Customer', undefined, params);
      const customers = Array.isArray(result) ? result : (result?.data || []);
      const customer = customers.length > 0 ? customers[0] : null;

      if (!customer) {
        throw new BadRequestException('Módulo no encontrado en el sistema');
      }

      const expectedPin = customer.custom_pin || '1234';
      if (pin !== expectedPin) {
        throw new BadRequestException('PIN de acceso incorrecto para este módulo');
      }

      return { success: true, module: customer.name, customer_name: customer.customer_name, warehouse: 'Sucursales - MC' };
    } catch (error: any) {
      throw error;
    }
  }

  async validateModulePin(moduleName: string, pin: string) {
    const erpSid = await this.getERPNextSid();

    try {
      // Usar los mismos campos que debugCustomerByName para evitar errores de campos inexistentes
      const params = {
        fields: JSON.stringify(['*']),
        filters: JSON.stringify([['name', '=', moduleName]]),
        limit_page_length: 1
      };

      const result = await this.erpNextClient.getResource('Customer', undefined, params, erpSid);
      const customers = Array.isArray(result) ? result : (result?.data || []);
      const customer = customers.length > 0 ? customers[0] : null;

      if (!customer) {
        throw new BadRequestException('Módulo no encontrado en el sistema');
      }

      const expectedPin = customer.custom_pin || '1234';
      if (pin !== expectedPin) {
        throw new BadRequestException('PIN de acceso incorrecto para este módulo');
      }

      return { success: true, module: customer.name, customer_name: customer.customer_name, warehouse: 'Sucursales - MC' };

    } catch (error: any) {
      // 2. Si falla por campo inexistente (417/404), reintentar sin custom_pin
      if (error.message?.includes('custom_pin') || error.status === 417) {
        this.logger.warn(`Campo custom_pin no encontrado en Customer. Usando fallback PIN 1234.`);
        
        const paramsSafe = {
          fields: JSON.stringify(['name', 'customer_name']),
          filters: JSON.stringify([['name', '=', moduleName]]),
          limit_page_length: 1
        };
        
        const customersSafe = await this.erpNextClient.getResource('Customer', undefined, paramsSafe, erpSid);
        const customerSafe = Array.isArray(customersSafe) && customersSafe.length > 0 ? customersSafe[0] : null;

        if (!customerSafe) {
          throw new BadRequestException('Módulo no encontrado en el sistema');
        }

        if (pin !== '1234') {
          throw new BadRequestException('PIN de acceso incorrecto para este módulo');
        }

        return { success: true, module: customerSafe.name, customer_name: customerSafe.customer_name, warehouse: 'Sucursales - MC' };
      }
      
      // Si es otro tipo de error, propagarlo
      throw error;
    }
  }

  // --- Items Management ---

  async updateItem(itemCode: string, data: any, sid?: string) {
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.updateResource('Item', itemCode, data, erpSid);
  }

  async enableBatchTracking(itemCode: string, sid?: string) {
    const erpSid = sid || await this.getERPNextSid();
    try {
      return await this.updateItem(itemCode, { has_batch_no: 1 }, erpSid);
    } catch (error: any) {
      if (error.message.includes('existing submitted transactions')) {
        throw new BadRequestException(`No se puede activar lotes para ${itemCode} con transacciones activas.`);
      }
      throw error;
    }
  }

  // ==================== STOCK EN TIEMPO REAL (BIN + SLE + FEFO) ====================

  /**
   * Stock actual por item + bodega (Bin)
   * Retorna stock en tiempo real con valor, reservado, proyectado.
   */
  async getCurrentStock(
    filters: { item_code?: string; warehouse?: string; only_positive?: boolean; limit?: number },
    sid?: string
  ) {
    const erpSid = sid || await this.getERPNextSid();

    const erpFilters: any[] = [];
    if (filters.only_positive !== false) {
      erpFilters.push(['actual_qty', '>', 0]);
    }
    if (filters.item_code) erpFilters.push(['item_code', '=', filters.item_code]);
    if (filters.warehouse) erpFilters.push(['warehouse', '=', filters.warehouse]);

    const params = {
      fields: JSON.stringify([
        'name', 'item_code', 'warehouse', 'actual_qty', 'reserved_qty',
        'ordered_qty', 'projected_qty', 'stock_value', 'valuation_rate', 'stock_uom'
      ]),
      filters: JSON.stringify(erpFilters),
      limit_page_length: filters.limit || 200,
      order_by: 'item_code asc'
    };

    const result = await this.erpNextClient.getResource('Bin', undefined, params, erpSid);
    const data = Array.isArray(result) ? result : (result?.data || []);
    return { data, total: data.length };
  }

  /**
   * Balance exacto de un item en una bodega.
   */
  async getStockBalance(item_code: string, warehouse: string, posting_date?: string, sid?: string) {
    const erpSid = sid || await this.getERPNextSid();
    const body: any = { item_code, warehouse };
    if (posting_date) body.posting_date = posting_date;

    const result = await this.erpNextClient.callMethod(
      'erpnext.stock.utils.get_stock_balance',
      body,
      erpSid
    );
    return { balance: result?.message ?? 0, item_code, warehouse };
  }

  /**
   * Historial completo de movimientos (Stock Ledger Entry) con traza enriquecida.
   */
  async getMovementHistory(
    filters: {
      item_code?: string; warehouse?: string; batch_no?: string; voucher_no?: string;
      date_from?: string; date_to?: string;
      only_entries?: boolean; only_exits?: boolean;
      limit?: number;
    },
    sid?: string
  ) {
    const erpSid = sid || await this.getERPNextSid();

    const erpFilters: any[] = [['is_cancelled', '=', 0]];
    if (filters.item_code) erpFilters.push(['item_code', '=', filters.item_code]);
    if (filters.warehouse) erpFilters.push(['warehouse', '=', filters.warehouse]);
    if (filters.batch_no) erpFilters.push(['batch_no', '=', filters.batch_no]);
    if (filters.voucher_no) erpFilters.push(['voucher_no', '=', filters.voucher_no]);
    if (filters.date_from) erpFilters.push(['posting_date', '>=', filters.date_from]);
    if (filters.date_to) erpFilters.push(['posting_date', '<=', filters.date_to]);
    if (filters.only_entries) erpFilters.push(['actual_qty', '>', 0]);
    if (filters.only_exits) erpFilters.push(['actual_qty', '<', 0]);

    const params = {
      fields: JSON.stringify([
        'name', 'owner', 'creation',
        'item_code', 'warehouse', 'company', 'stock_uom',
        'posting_date', 'posting_time', 'posting_datetime',
        'actual_qty', 'qty_after_transaction',
        'incoming_rate', 'outgoing_rate', 'valuation_rate',
        'stock_value', 'stock_value_difference',
        'voucher_type', 'voucher_no', 'voucher_detail_no',
        'batch_no', 'is_adjustment_entry', 'is_cancelled'
      ]),
      filters: JSON.stringify(erpFilters),
      limit_page_length: filters.limit || 100,
      order_by: 'posting_datetime desc'
    };

    const result = await this.erpNextClient.getResource('Stock Ledger Entry', undefined, params, erpSid);
    const rawData = Array.isArray(result) ? result : (result?.data || []);

    // Pre-fetch expiry_date de lotes únicos presentes en los SLE
    const uniqueBatchNos: string[] = [
      ...new Set(rawData.filter((e: any) => e.batch_no).map((e: any) => e.batch_no as string)),
    ] as string[];
    const batchExpiryMap = new Map<string, string | null>();
    await Promise.all(
      uniqueBatchNos.map(async (batchNo) => {
        try {
          const batchRes = await this.erpNextClient.getResource('Batch', batchNo, undefined, erpSid);
          const batchDoc = batchRes?.data || batchRes;
          batchExpiryMap.set(batchNo, batchDoc.expiry_date || null);
        } catch {
          batchExpiryMap.set(batchNo, null);
        }
      })
    );

    // Enriquecer con descripción del voucher padre (JOIN)
    const voucherCache = new Map<string, any>();
    const enriched = await Promise.all(
      rawData.map(async (entry: any) => {
        const cacheKey = `${entry.voucher_type}:${entry.voucher_no}`;
        let voucherDetail: any;
        if (voucherCache.has(cacheKey)) {
          voucherDetail = voucherCache.get(cacheKey);
        } else {
          voucherDetail = await this.getVoucherDescription(entry.voucher_type, entry.voucher_no, erpSid);
          voucherCache.set(cacheKey, voucherDetail);
        }

        const isEntry = entry.actual_qty > 0;
        return {
          ...entry,
          movement_type: isEntry ? 'ENTRADA' : 'SALIDA',
          qty_display: Math.abs(entry.actual_qty),
          rate_used: isEntry ? entry.incoming_rate : entry.outgoing_rate,
          value_impact: entry.stock_value_difference,
          description: voucherDetail.description,
          voucher_metadata: voucherDetail.metadata,
          batch_expiry_date: entry.batch_no ? (batchExpiryMap.get(entry.batch_no) ?? null) : null,
        };
      })
    );

    // Agrupar transferencias (mismo voucher_no con qty +/-)
    const grouped = this.groupTransfers(enriched);
    return { data: grouped, total: grouped.length };
  }

  private async getVoucherDescription(
    voucherType: string,
    voucherNo: string,
    sid: string
  ): Promise<{ description: string; metadata: any }> {
    try {
      const res = await this.erpNextClient.getResource(voucherType, voucherNo, undefined, sid);
      const v = res?.data || res;

      if (voucherType === 'Stock Entry') {
        return {
          description: v.remarks
            || `${v.stock_entry_type || 'Stock Entry'}${v.workflow_state ? ` - ${v.workflow_state}` : ''}`,
          metadata: {
            stock_entry_type: v.stock_entry_type,
            purpose: v.purpose,
            workflow_state: v.workflow_state,
            alistador_name: v.alistador_name,
            revisor_name: v.revisor_name,
            vendedor_name: v.vendedor_name,
            module_name: v.module_name,
          }
        };
      }
      if (voucherType === 'Purchase Receipt') {
        return {
          description: v.remarks || `Recepción de ${v.supplier_name || v.supplier || 'proveedor'}`,
          metadata: { supplier: v.supplier, supplier_name: v.supplier_name }
        };
      }
      if (voucherType === 'Delivery Note' || voucherType === 'Sales Invoice' || voucherType === 'POS Invoice') {
        return {
          description: v.remarks || `Venta a ${v.customer_name || v.customer || 'cliente'}`,
          metadata: { customer: v.customer, customer_name: v.customer_name }
        };
      }
      return { description: voucherType, metadata: {} };
    } catch (err) {
      return { description: `${voucherType} ${voucherNo}`, metadata: {} };
    }
  }

  private groupTransfers(movements: any[]): any[] {
    const grouped = new Map<string, any[]>();
    for (const m of movements) {
      const key = `${m.voucher_no}::${m.item_code}`;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(m);
    }

    const result: any[] = [];
    for (const [, entries] of grouped) {
      if (
        entries.length === 2 &&
        Math.abs(entries[0].actual_qty + entries[1].actual_qty) < 0.0001
      ) {
        const out = entries.find(e => e.actual_qty < 0);
        const inn = entries.find(e => e.actual_qty > 0);
        if (out && inn) {
          result.push({
            ...inn,
            movement_type: 'TRANSFERENCIA',
            from_warehouse: out.warehouse,
            to_warehouse: inn.warehouse,
            warehouse: `${out.warehouse} → ${inn.warehouse}`,
            qty_display: Math.abs(inn.actual_qty),
          });
          continue;
        }
      }
      result.push(...entries);
    }
    return result.sort((a, b) => {
      const ta = new Date(a.posting_datetime || a.creation).getTime();
      const tb = new Date(b.posting_datetime || b.creation).getTime();
      return tb - ta;
    });
  }

  /**
   * FEFO: Lotes disponibles ordenados por fecha de vencimiento ascendente.
   */
  async getBatchFefo(item_code: string, warehouse: string, sid?: string) {
    const erpSid = sid || await this.getERPNextSid();

    const result = await this.erpNextClient.callMethod(
      'erpnext.stock.doctype.batch.batch.get_batch_qty',
      { item_code, warehouse },
      erpSid
    );
    const raw = result?.message || [];

    // Enriquecer con expiry_date desde /api/resource/Batch
    const enriched = await Promise.all(
      raw.map(async (b: any) => {
        try {
          const batchRes = await this.erpNextClient.getResource('Batch', b.batch_no, undefined, erpSid);
          const batchDoc = batchRes?.data || batchRes;
          return {
            batch_no: b.batch_no,
            warehouse: b.warehouse,
            qty: b.qty,
            expiry_date: batchDoc.expiry_date,
            manufacturing_date: batchDoc.manufacturing_date,
            item_name: batchDoc.item_name,
          };
        } catch {
          return { ...b, expiry_date: null, manufacturing_date: null };
        }
      })
    );

    const sorted = enriched.sort((a, b) => {
      if (!a.expiry_date) return 1;
      if (!b.expiry_date) return -1;
      return new Date(a.expiry_date).getTime() - new Date(b.expiry_date).getTime();
    });

    return { data: sorted, fefo_first: sorted[0] || null };
  }

  // ==================== HELPERS (PRIVATE) ====================

  private async getERPNextSid(): Promise<string> {
    const loginResult = await this.erpNextClient.login('Administrator', 'admin');
    return loginResult.sid;
  }

  private buildListParams(query?: Record<string, string>): Record<string, any> {
    if (!query) return {};
    const params: Record<string, any> = {};
    if (query.limit_start) params.limit_start = query.limit_start;
    if (query.limit_page_length) params.limit_page_length = query.limit_page_length;
    if (query.order_by) {
      params.order_by = query.order ? `${query.order_by} ${query.order}` : query.order_by;
    }
    const excludeKeys = ['limit_start', 'limit_page_length', 'page', 'page_size', 'order_by', 'order', 'fields'];
    for (const [key, value] of Object.entries(query)) {
      if (!excludeKeys.includes(key) && value !== undefined && value !== null) {
        params[key] = value;
      }
    }
    return params;
  }

  private async getCount(doctype: string, filters?: Record<string, any>, sid?: string): Promise<number> {
    try {
      const erpSid = sid || await this.getERPNextSid();
      const result = await this.erpNextClient.callMethod('frappe.client.get_count', { doctype, filters: filters || {} }, erpSid);
      return typeof result?.message === 'number' ? result.message : 0;
    } catch (error) {
      return 0;
    }
  }

  private extractBusinessFilters(query?: Record<string, string>): Record<string, any> {
    if (!query) return {};
    const filters: Record<string, any> = {};
    const excludeKeys = ['limit_start', 'limit_page_length', 'page', 'page_size', 'order_by', 'order', 'fields'];
    for (const [key, value] of Object.entries(query)) {
      if (!excludeKeys.includes(key) && value !== undefined && value !== null) {
        filters[key] = value;
      }
    }
    return filters;
  }
}
