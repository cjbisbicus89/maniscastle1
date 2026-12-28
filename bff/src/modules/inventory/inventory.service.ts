import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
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

    // en el sistema Material Transfer, s_warehouse y t_warehouse van en cada item
    const itemsWithWarehouses = (data.items || []).map((item: any) => ({
      item_code: item.item_code,
      qty: item.qty,
      uom: item.uom || item.stock_uom,
      s_warehouse: item.s_warehouse || data.s_warehouse,
      t_warehouse: item.t_warehouse || data.t_warehouse,
      valuation_rate: item.valuation_rate || 0, // Evitar errores del sistema si no tiene costo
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
    this.logger.log(`Datos a actualizar en el sistema: ${JSON.stringify(updateData)}`);
    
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
   * Firma del vendedor tras recibir físicamente. Requiere "Allow on Submit" en el sistema.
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

      if (entry.items && entry.items.length > 0) {
        // Enriquecer ítems en bloque (1 sola consulta a ERPNext en vez de N+1)
        const uniqueCodes = Array.from(
          new Set(entry.items.map((it: any) => it.item_code).filter(Boolean))
        ) as string[];
        const itemMap = new Map<string, any>();
        if (uniqueCodes.length > 0) {
          try {
            const bulkRes = await this.erpNextClient.getResource(
              'Item',
              undefined,
              {
                fields: JSON.stringify(['name', 'item_group', 'stock_uom', 'item_name']),
                filters: JSON.stringify([['name', 'in', uniqueCodes]]),
                limit_page_length: uniqueCodes.length,
              },
              erpSid
            );
            const bulkItems = Array.isArray(bulkRes) ? bulkRes : (bulkRes?.data || []);
            for (const doc of bulkItems) {
              if (doc?.name) itemMap.set(doc.name, doc);
            }
          } catch {
            // Fallback silencioso si falla enriquecimiento en bloque
          }
        }
        entry.items = entry.items.map((item: any) => {
          const itemMaster = itemMap.get(item.item_code);
          if (!itemMaster) return item;
          return {
            ...item,
            item_group: itemMaster.item_group,
            uom: itemMaster.stock_uom,
            presentation: 1,
            item_type: 'R',
          };
        });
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
    if (!params.fields) {
      params.fields = JSON.stringify([
        'name',
        'batch_id',
        'item',
        'item_name',
        'stock_uom',
        'batch_qty',
        'manufacturing_date',
        'expiry_date',
        'disabled',
        'supplier',
        'description',
        'reference_doctype',
        'reference_name',
        'creation',
        'modified',
      ]);
    }
    const [result, total] = await Promise.all([
      this.erpNextClient.getResource('Batch', undefined, params, erpSid),
      this.getCount('Batch', this.extractBusinessFilters(query), erpSid),
    ]);
    const raw = Array.isArray(result) ? result : (result?.data || []);
    // Enriquecer batch_qty en vivo desde Stock Ledger Entry (is_cancelled=0) para reflejar bajas, ventas, recepciones y producción al instante
    if (raw.length > 0) {
      try {
        const batchNames = raw.map((b: any) => b.name).filter(Boolean);
        const sleRes = await this.erpNextClient.getResource(
          'Stock Ledger Entry',
          undefined,
          {
            fields: JSON.stringify(['batch_no', 'actual_qty']),
            filters: JSON.stringify([
              ['batch_no', 'in', batchNames],
              ['is_cancelled', '=', 0],
            ]),
            limit_page_length: '5000',
          },
          erpSid,
        );
        const sleRows = Array.isArray(sleRes) ? sleRes : (sleRes?.data || []);
        const liveQtyMap = new Map<string, number>();
        for (const s of sleRows) {
          const bn = String(s.batch_no || '').trim();
          if (!bn) continue;
          liveQtyMap.set(bn, (liveQtyMap.get(bn) || 0) + Number(s.actual_qty || 0));
        }
        for (const b of raw) {
          if (liveQtyMap.has(b.name)) {
            b.batch_qty = Math.round((liveQtyMap.get(b.name) || 0) * 1000) / 1000;
          }
        }
      } catch (err: any) {
        this.logger.warn(`No se pudo enriquecer batch_qty en vivo desde SLE: ${err?.message || err}`);
      }
    }
    return { data: raw, total };
  }

  async getBatch(name: string, sid?: string) {
    const erpSid = sid || await this.getERPNextSid();
    const res = await this.erpNextClient.getResource('Batch', name, undefined, erpSid);
    return res?.data || res;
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

    const params = {
      fields: JSON.stringify(['name', 'customer_name']),
      filters: JSON.stringify([['disabled', '=', 0]]),
      limit_page_length: 200,
      order_by: 'customer_name asc',
    };
    const result = await this.erpNextClient.getResource('Customer', undefined, params, erpSid);
    const customers = Array.isArray(result) ? result : (result?.data || []);

    // Agregar el warehouse de destino (Sucursales - MC) a cada módulo sin exponer custom_pin
    return customers.map(customer => ({
      name: customer.name,
      customer_name: customer.customer_name || customer.name,
      warehouse: 'Sucursales - MC'
    }));
  }

  async getModulesAdmin(sid?: string) {
    const erpSid = sid || await this.getERPNextSid();
    const params = {
      fields: JSON.stringify(['name', 'customer_name', 'customer_group', 'territory', 'disabled', 'custom_pin']),
      limit_page_length: 200,
      order_by: 'customer_name asc',
    };
    const result = await this.erpNextClient.getResource('Customer', undefined, params, erpSid);
    const customers = Array.isArray(result) ? result : (result?.data || []);
    return customers.map((c: any) => ({
      name: c.name,
      customer_name: c.customer_name || c.name,
      customer_group: c.customer_group || 'Individual',
      territory: c.territory || 'All Territories',
      disabled: Boolean(c.disabled),
      has_pin: Boolean(c.custom_pin && String(c.custom_pin).trim()),
      warehouse: 'Sucursales - MC',
    }));
  }

  async createModuleAdmin(
    data: { customer_name: string; customer_group?: string; custom_pin: string },
    sid?: string,
  ) {
    const name = String(data?.customer_name || '').trim();
    const pin = String(data?.custom_pin || '').trim();
    if (!name) {
      throw new BadRequestException('El nombre del módulo es obligatorio');
    }
    if (!/^\d{4,8}$/.test(pin)) {
      throw new BadRequestException('El PIN debe tener entre 4 y 8 dígitos numéricos');
    }
    const erpSid = sid || await this.getERPNextSid();
    const payload = {
      customer_name: name,
      customer_type: 'Individual',
      customer_group: data?.customer_group?.trim() || 'Individual',
      territory: 'All Territories',
      custom_pin: pin,
      disabled: 0,
    };
    const created = await this.erpNextClient.createResource('Customer', payload, erpSid);
    const doc = created?.data || created;
    return {
      name: doc.name,
      customer_name: doc.customer_name || name,
      customer_group: doc.customer_group || payload.customer_group,
      disabled: Boolean(doc.disabled),
      has_pin: true,
    };
  }

  async updateModuleAdmin(
    name: string,
    data: { customer_name?: string; customer_group?: string; custom_pin?: string; disabled?: number | boolean },
    sid?: string,
  ) {
    const erpSid = sid || await this.getERPNextSid();
    const payload: Record<string, any> = {};
    if (data.customer_name !== undefined && data.customer_name.trim()) {
      payload.customer_name = data.customer_name.trim();
    }
    if (data.customer_group !== undefined && data.customer_group.trim()) {
      payload.customer_group = data.customer_group.trim();
    }
    if (data.disabled !== undefined) {
      payload.disabled = data.disabled ? 1 : 0;
    }
    if (data.custom_pin !== undefined && String(data.custom_pin).trim() !== '') {
      const pin = String(data.custom_pin).trim();
      if (!/^\d{4,8}$/.test(pin)) {
        throw new BadRequestException('El PIN debe tener entre 4 y 8 dígitos numéricos');
      }
      payload.custom_pin = pin;
    }
    const updated = await this.erpNextClient.updateResource('Customer', name, payload, erpSid);
    const doc = updated?.data || updated;
    return {
      name: doc.name || name,
      customer_name: doc.customer_name || name,
      customer_group: doc.customer_group || 'Individual',
      disabled: Boolean(doc.disabled),
      has_pin: Boolean(doc.custom_pin || payload.custom_pin),
    };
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
      if (customer.disabled) {
        throw new BadRequestException('Este módulo se encuentra deshabilitado en el sistema');
      }

      const expectedPin = String(customer.custom_pin || '1234').trim();
      if (String(pin || '').trim() !== expectedPin) {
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
      if (customer.disabled) {
        throw new BadRequestException('Este módulo se encuentra deshabilitado en el sistema');
      }

      const expectedPin = String(customer.custom_pin || '1234').trim();
      if (String(pin || '').trim() !== expectedPin) {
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

  // --- Items Management (Catálogo Maestro en el sistema) ---

  async getItemsMeta(sid?: string) {
    const erpSid = sid || await this.getERPNextSid();
    const [groupsRes, uomsRes, warehousesRes] = await Promise.all([
      this.erpNextClient.getResource(
        'Item Group',
        undefined,
        { fields: JSON.stringify(['name', 'parent_item_group', 'is_group']), limit_page_length: 200, order_by: 'name asc' },
        erpSid,
      ),
      this.erpNextClient.getResource(
        'UOM',
        undefined,
        { fields: JSON.stringify(['name']), filters: JSON.stringify([['enabled', '=', 1]]), limit_page_length: 200, order_by: 'name asc' },
        erpSid,
      ),
      this.erpNextClient.getResource(
        'Warehouse',
        undefined,
        { fields: JSON.stringify(['name', 'warehouse_name', 'company']), filters: JSON.stringify([['is_group', '=', 0], ['disabled', '=', 0]]), limit_page_length: 100, order_by: 'name asc' },
        erpSid,
      ),
    ]);

    const item_groups = (Array.isArray(groupsRes) ? groupsRes : (groupsRes?.data || []))
      .map((g: any) => ({ name: g.name, is_group: Boolean(g.is_group) }));
    const uoms = (Array.isArray(uomsRes) ? uomsRes : (uomsRes?.data || []))
      .map((u: any) => u.name);
    const warehouses = (Array.isArray(warehousesRes) ? warehousesRes : (warehousesRes?.data || []))
      .map((w: any) => ({ name: w.name, warehouse_name: w.warehouse_name || w.name, company: w.company }));

    return { item_groups, uoms, warehouses };
  }

  async getItemsCatalog(
    filters: { search?: string; item_group?: string; include_disabled?: boolean; limit?: number } = {},
    sid?: string,
  ) {
    const erpSid = sid || await this.getERPNextSid();
    const erpFilters: any[] = [];
    if (!filters.include_disabled) {
      erpFilters.push(['disabled', '=', 0]);
    }
    if (filters.item_group && filters.item_group !== 'ALL') {
      erpFilters.push(['item_group', '=', filters.item_group]);
    }

    const params: any = {
      fields: JSON.stringify([
        'name',
        'item_code',
        'item_name',
        'item_group',
        'stock_uom',
        'standard_rate',
        'valuation_rate',
        'is_stock_item',
        'has_batch_no',
        'has_expiry_date',
        'disabled',
        'image',
        'description',
        'creation',
        'modified',
      ]),
      filters: JSON.stringify(erpFilters),
      limit_page_length: filters.limit || 500,
      order_by: 'creation desc',
    };

    if (filters.search && filters.search.trim()) {
      const q = `%${filters.search.trim()}%`;
      params.or_filters = JSON.stringify([
        ['Item', 'item_name', 'like', q],
        ['Item', 'item_code', 'like', q],
        ['Item', 'name', 'like', q],
      ]);
    }

    const [itemsRes, binsRes] = await Promise.all([
      this.erpNextClient.getResource('Item', undefined, params, erpSid),
      this.erpNextClient.getResource(
        'Bin',
        undefined,
        {
          fields: JSON.stringify(['item_code', 'warehouse', 'actual_qty', 'stock_value']),
          limit_page_length: 2000,
        },
        erpSid,
      ),
    ]);

    const rawItems = Array.isArray(itemsRes) ? itemsRes : (itemsRes?.data || []);
    const rawBins = Array.isArray(binsRes) ? binsRes : (binsRes?.data || []);

    const stockByItem = new Map<string, { total_qty: number; total_value: number; warehouses: Array<{ warehouse: string; qty: number }> }>();
    for (const b of rawBins) {
      const code = b.item_code;
      const qty = Number(b.actual_qty || 0);
      const val = Number(b.stock_value || 0);
      if (!stockByItem.has(code)) {
        stockByItem.set(code, { total_qty: 0, total_value: 0, warehouses: [] });
      }
      const entry = stockByItem.get(code)!;
      entry.total_qty += qty;
      entry.total_value += val;
      if (qty !== 0) {
        entry.warehouses.push({ warehouse: b.warehouse, qty });
      }
    }

    const data = rawItems.map((it: any) => {
      const stockInfo = stockByItem.get(it.item_code || it.name) || { total_qty: 0, total_value: 0, warehouses: [] };
      return {
        ...it,
        item_code: it.item_code || it.name,
        standard_rate: Number(it.standard_rate || 0),
        valuation_rate: Number(it.valuation_rate || 0),
        is_stock_item: Boolean(it.is_stock_item),
        has_batch_no: Boolean(it.has_batch_no),
        has_expiry_date: Boolean(it.has_expiry_date),
        disabled: Boolean(it.disabled),
        total_stock: stockInfo.total_qty,
        total_stock_value: stockInfo.total_value,
        warehouses: stockInfo.warehouses,
      };
    });

    return { data, total: data.length };
  }

  async createItem(
    data: {
      item_code: string;
      item_name: string;
      item_group: string;
      stock_uom: string;
      standard_rate?: number;
      valuation_rate?: number;
      is_stock_item?: boolean;
      has_batch_no?: boolean;
      has_expiry_date?: boolean;
      description?: string;
      image?: string;
      opening_stock?: number;
      opening_warehouse?: string;
      opening_batch_expiry?: string;
    },
    sid?: string,
  ) {
    const erpSid = sid || await this.getERPNextSid();
    const cleanCode = (data.item_code || '').trim();
    const cleanName = (data.item_name || '').trim();

    if (!cleanCode) throw new BadRequestException('El código SKU del producto es obligatorio');
    if (!cleanName) throw new BadRequestException('El nombre del producto es obligatorio');
    if (!data.item_group) throw new BadRequestException('La categoría (Item Group) es obligatoria');
    if (!data.stock_uom) throw new BadRequestException('La unidad de medida (UOM) es obligatoria');

    const isStockItem = data.is_stock_item !== false;
    const hasBatchNo = isStockItem && Boolean(data.has_batch_no);
    const hasExpiryDate = hasBatchNo && Boolean(data.has_expiry_date);

    const itemPayload: any = {
      item_code: cleanCode,
      item_name: cleanName,
      item_group: data.item_group,
      stock_uom: data.stock_uom,
      is_stock_item: isStockItem ? 1 : 0,
      has_batch_no: hasBatchNo ? 1 : 0,
      has_expiry_date: hasExpiryDate ? 1 : 0,
      create_new_batch: hasBatchNo ? 1 : 0,
      standard_rate: Number(data.standard_rate || 0),
      valuation_rate: Number(data.valuation_rate || 0),
      description: data.description || cleanName,
      disabled: 0,
    };
    if (data.image && data.image.trim()) {
      itemPayload.image = data.image.trim();
    }
    if (data.opening_warehouse) {
      itemPayload.item_defaults = [
        {
          company: 'Manis Castle',
          default_warehouse: data.opening_warehouse,
        },
      ];
    }

    let createdItem: any;
    try {
      createdItem = await this.erpNextClient.createResource('Item', itemPayload, erpSid);
    } catch (err: any) {
      const msg = String(err?.message || err);
      if (msg.toLowerCase().includes('duplicate') || msg.toLowerCase().includes('already exists')) {
        throw new BadRequestException(`Ya existe un producto con el código "${cleanCode}" en el sistema.`);
      }
      throw new BadRequestException(`No se pudo crear el producto en el sistema: ${msg}`);
    }

    // Si se definió stock inicial > 0, registrar Material Receipt confirmado para actualizar Bin y SLE
    let openingStockEntry: any = null;
    const openingQty = Number(data.opening_stock || 0);
    if (isStockItem && openingQty > 0 && data.opening_warehouse) {
      openingStockEntry = await this.adjustItemStock(
        cleanCode,
        {
          warehouse: data.opening_warehouse,
          qty: openingQty,
          rate: Number(data.valuation_rate || data.standard_rate || 1),
          expiry_date: data.opening_batch_expiry,
          remarks: `Stock inicial al crear producto ${cleanCode}`,
        },
        erpSid,
      );
    }

    return {
      item: createdItem,
      opening_stock_entry: openingStockEntry,
    };
  }

  async adjustItemStock(
    itemCode: string,
    data: {
      warehouse: string;
      qty: number;
      rate?: number;
      batch_no?: string;
      expiry_date?: string;
      remarks?: string;
    },
    sid?: string,
  ) {
    const erpSid = sid || await this.getERPNextSid();
    const qty = Number(data.qty || 0);
    if (!data.warehouse) throw new BadRequestException('Debes seleccionar una bodega destino');
    if (qty <= 0) throw new BadRequestException('La cantidad a ingresar debe ser mayor a 0');

    const itemRes = await this.erpNextClient.getResource('Item', itemCode, undefined, erpSid);
    const itemDoc = itemRes?.data || itemRes;
    if (!itemDoc) throw new BadRequestException(`Producto ${itemCode} no encontrado`);
    if (!itemDoc.is_stock_item) {
      throw new BadRequestException(`El producto ${itemCode} no tiene habilitado el control de inventario (is_stock_item).`);
    }

    let batchNo = data.batch_no?.trim() || undefined;
    if (itemDoc.has_batch_no && !batchNo) {
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const suffix = String(Date.now()).slice(-4);
      const batchId = `LOTE-${itemCode.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16)}-${stamp}-${suffix}`;
      const batchPayload: any = {
        batch_id: batchId,
        item: itemCode,
        manufacturing_date: new Date().toISOString().split('T')[0],
      };
      if (data.expiry_date) {
        batchPayload.expiry_date = data.expiry_date;
      } else if (itemDoc.has_expiry_date) {
        const defaultExp = new Date();
        defaultExp.setMonth(defaultExp.getMonth() + 6);
        batchPayload.expiry_date = defaultExp.toISOString().split('T')[0];
      }
      const createdBatch = await this.erpNextClient.createResource('Batch', batchPayload, erpSid);
      batchNo = createdBatch?.name || batchId;
    }

    const rate = Number(data.rate || itemDoc.valuation_rate || itemDoc.standard_rate || 1);
    const stockEntryPayload: any = {
      stock_entry_type: 'Material Receipt',
      purpose: 'Material Receipt',
      company: 'Manis Castle',
      to_warehouse: data.warehouse,
      remarks: data.remarks || `Ingreso de stock para ${itemCode}`,
      items: [
        {
          item_code: itemCode,
          t_warehouse: data.warehouse,
          qty,
          basic_rate: rate > 0 ? rate : 1,
          allow_zero_valuation_rate: rate <= 0 ? 1 : 0,
          ...(batchNo ? { batch_no: batchNo } : {}),
        },
      ],
    };

    const createdSe = await this.erpNextClient.createResource('Stock Entry', stockEntryPayload, erpSid);
    if (!createdSe?.name) {
      throw new BadRequestException('No se pudo crear el ingreso de stock en el sistema');
    }

    try {
      const submittedSe = await this.erpNextClient.updateResource(
        'Stock Entry',
        createdSe.name,
        { docstatus: 1 },
        erpSid,
      );
      return {
        stock_entry: submittedSe?.name || createdSe.name,
        item_code: itemCode,
        warehouse: data.warehouse,
        qty,
        batch_no: batchNo || null,
      };
    } catch (err: any) {
      await this.erpNextClient.deleteResource('Stock Entry', createdSe.name, erpSid).catch(() => null);
      throw new BadRequestException(`No se pudo confirmar el ingreso de stock: ${err?.message || err}`);
    }
  }

  async updateItem(itemCode: string, data: any, sid?: string) {
    const erpSid = sid || await this.getERPNextSid();
    try {
      return await this.erpNextClient.updateResource('Item', itemCode, data, erpSid);
    } catch (err: any) {
      throw new BadRequestException(`No se pudo actualizar el producto ${itemCode}: ${err?.message || err}`);
    }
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
    if (filters.item_code) erpFilters.push(['item_code', 'like', `%${filters.item_code.trim()}%`]);
    if (filters.warehouse) erpFilters.push(['warehouse', 'like', `%${filters.warehouse.trim()}%`]);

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
    if (filters.item_code) erpFilters.push(['item_code', 'like', `%${filters.item_code.trim()}%`]);
    if (filters.warehouse) erpFilters.push(['warehouse', 'like', `%${filters.warehouse.trim()}%`]);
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

    // Pre-fetch en bloque de lotes únicos + vouchers agrupados por tipo (elimina N+1)
    const uniqueBatchNos: string[] = [
      ...new Set(rawData.filter((e: any) => e.batch_no).map((e: any) => e.batch_no as string)),
    ] as string[];
    const batchExpiryMap = new Map<string, string | null>();

    const vouchersByType = new Map<string, Set<string>>();
    for (const entry of rawData) {
      if (entry.voucher_type && entry.voucher_no) {
        if (!vouchersByType.has(entry.voucher_type)) {
          vouchersByType.set(entry.voucher_type, new Set<string>());
        }
        vouchersByType.get(entry.voucher_type)!.add(entry.voucher_no);
      }
    }

    const voucherFieldsByType: Record<string, string[]> = {
      'Stock Entry': ['name', 'remarks', 'stock_entry_type', 'purpose'],
      'Purchase Receipt': ['name', 'remarks', 'supplier', 'supplier_name'],
      'Delivery Note': ['name', 'remarks', 'customer', 'customer_name'],
      'Sales Invoice': ['name', 'remarks', 'customer', 'customer_name'],
      'POS Invoice': ['name', 'remarks', 'customer', 'customer_name'],
    };

    const voucherCache = new Map<string, { description: string; metadata: any }>();

    const bulkTasks: Promise<void>[] = [];

    if (uniqueBatchNos.length > 0) {
      bulkTasks.push(
        this.erpNextClient
          .getResource(
            'Batch',
            undefined,
            {
              fields: JSON.stringify(['name', 'expiry_date']),
              filters: JSON.stringify([['name', 'in', uniqueBatchNos]]),
              limit_page_length: uniqueBatchNos.length,
            },
            erpSid
          )
          .then((res: any) => {
            const list = Array.isArray(res) ? res : (res?.data || []);
            for (const b of list) {
              if (b?.name) batchExpiryMap.set(b.name, b.expiry_date || null);
            }
          })
          .catch(() => {})
      );
    }

    for (const [vType, idSet] of vouchersByType.entries()) {
      const ids = Array.from(idSet);
      const fields = voucherFieldsByType[vType];
      if (!fields || ids.length === 0) continue;

      bulkTasks.push(
        this.erpNextClient
          .getResource(
            vType,
            undefined,
            {
              fields: JSON.stringify(fields),
              filters: JSON.stringify([['name', 'in', ids]]),
              limit_page_length: ids.length,
            },
            erpSid
          )
          .then((res: any) => {
            const list = Array.isArray(res) ? res : (res?.data || []);
            for (const v of list) {
              if (!v?.name) continue;
              const cacheKey = `${vType}:${v.name}`;
              if (vType === 'Stock Entry') {
                voucherCache.set(cacheKey, {
                  description: v.remarks || `${v.stock_entry_type || 'Stock Entry'}`,
                  metadata: {
                    stock_entry_type: v.stock_entry_type,
                    purpose: v.purpose,
                  },
                });
              } else if (vType === 'Purchase Receipt') {
                voucherCache.set(cacheKey, {
                  description: v.remarks || `Recepción de ${v.supplier_name || v.supplier || 'proveedor'}`,
                  metadata: { supplier: v.supplier, supplier_name: v.supplier_name },
                });
              } else {
                voucherCache.set(cacheKey, {
                  description: v.remarks || `Venta a ${v.customer_name || v.customer || 'cliente'}`,
                  metadata: { customer: v.customer, customer_name: v.customer_name },
                });
              }
            }
          })
          .catch(() => {})
      );
    }

    await Promise.all(bulkTasks);

    const enriched = rawData.map((entry: any) => {
      const cacheKey = `${entry.voucher_type}:${entry.voucher_no}`;
      const voucherDetail = voucherCache.get(cacheKey) || {
        description: `${entry.voucher_type || ''} ${entry.voucher_no || ''}`.trim(),
        metadata: {},
      };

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
    });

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

  // ==================== QR PERSONALIZADO: CONSULTA DE STOCK Y SUMA/RESTA EN LOTES ====================

  /**
   * Parsea un código QR escaneado con lector láser (formato estructurado MC|ITEM:...|LOT:...|WH:...|CLI:... o código simple).
   */
  private parseQrPayload(rawCode?: string): {
    itemCode?: string;
    batchNo?: string;
    warehouse?: string;
    clientLabel?: string;
  } {
    const clean = String(rawCode || '').trim();
    if (!clean) return {};

    // Formato corporativo Mani's Castle: MC|ITEM:ARA-002|LOT:LOTE-01|WH:Sucursales|CLI:ClienteA
    if (clean.toUpperCase().startsWith('MC|') || clean.includes('|ITEM:')) {
      const parts = clean.split('|');
      const out: Record<string, string> = {};
      for (const part of parts) {
        const idx = part.indexOf(':');
        if (idx <= 0) continue;
        const key = part.slice(0, idx).trim().toUpperCase();
        const val = part.slice(idx + 1).trim();
        if (!val) continue;
        if (key === 'ITEM') out.itemCode = val;
        else if (key === 'LOT' || key === 'BATCH') out.batchNo = val;
        else if (key === 'WH' || key === 'BOD') out.warehouse = val;
        else if (key === 'CLI' || key === 'SUP') out.clientLabel = val;
      }
      return out;
    }

    // Fallback si se escanea directamente un JSON
    if (clean.startsWith('{') && clean.endsWith('}')) {
      try {
        const parsed = JSON.parse(clean);
        return {
          itemCode: parsed.itemCode || parsed.item_code || parsed.item,
          batchNo: parsed.batchNo || parsed.batch_no || parsed.lot,
          warehouse: parsed.warehouse || parsed.wh,
          clientLabel: parsed.clientLabel || parsed.client || parsed.customer,
        };
      } catch {
        // continuar como código plano
      }
    }

    return { itemCode: clean };
  }

  /**
   * Consulta en tiempo real el stock de un producto y su lote al escanear o mostrar un QR.
   */
  async lookupQrStock(
    params: { code?: string; item_code?: string; batch_no?: string; warehouse?: string },
    sid?: string,
  ) {
    const erpSid = sid || (await this.getERPNextSid());
    const parsed = this.parseQrPayload(params.code);

    let itemCode = (params.item_code || parsed.itemCode || '').trim();
    let batchNo = (params.batch_no || parsed.batchNo || '').trim();
    let warehouse = (params.warehouse || parsed.warehouse || '').trim();
    const clientLabel = (parsed.clientLabel || '').trim();

    if (!itemCode && !batchNo) {
      throw new BadRequestException('Debes escanear un código QR o indicar un código de producto o lote.');
    }

    // Si solo vino un código plano y no existe como Item, intentar resolverlo como Batch
    let itemDoc: any = null;
    if (itemCode) {
      try {
        const res = await this.erpNextClient.getResource('Item', itemCode, undefined, erpSid);
        itemDoc = res?.data || res;
      } catch {
        // Puede ser un código de lote escaneado directamente
        if (!batchNo) {
          try {
            const batchRes = await this.erpNextClient.getResource('Batch', itemCode, undefined, erpSid);
            const bDoc = batchRes?.data || batchRes;
            if (bDoc?.item) {
              batchNo = bDoc.name || itemCode;
              itemCode = bDoc.item;
              const res2 = await this.erpNextClient.getResource('Item', itemCode, undefined, erpSid);
              itemDoc = res2?.data || res2;
            }
          } catch {
            // No encontrado ni como Item ni como Batch
          }
        }
      }
    } else if (batchNo) {
      try {
        const batchRes = await this.erpNextClient.getResource('Batch', batchNo, undefined, erpSid);
        const bDoc = batchRes?.data || batchRes;
        if (bDoc?.item) {
          itemCode = bDoc.item;
          const res2 = await this.erpNextClient.getResource('Item', itemCode, undefined, erpSid);
          itemDoc = res2?.data || res2;
        }
      } catch {
        // Ignorar
      }
    }

    if (!itemDoc) {
      throw new NotFoundException(`No se encontró ningún producto o lote con el código "${params.code || itemCode || batchNo}".`);
    }

    // Consultar existencias reales en Bin por bodega
    let bins: any[] = [];
    try {
      const binRes = await this.erpNextClient.getResource(
        'Bin',
        undefined,
        {
          filters: JSON.stringify([['item_code', '=', itemCode]]),
          fields: JSON.stringify(['warehouse', 'actual_qty', 'reserved_qty', 'projected_qty']),
          limit_page_length: 100,
        },
        erpSid,
      );
      bins = Array.isArray(binRes?.data) ? binRes.data : [];
    } catch {
      bins = [];
    }

    const totalStock = bins.reduce((sum, b) => sum + (Number(b.actual_qty) || 0), 0);

    // Resolver nombre exacto de bodega si vino abreviada o sin sufijo
    if (warehouse && bins.length > 0) {
      const exact = bins.find((b) => b.warehouse === warehouse);
      if (!exact) {
        const fuzzy = bins.find((b) =>
          String(b.warehouse || '').toLowerCase().includes(warehouse.toLowerCase()),
        );
        if (fuzzy) warehouse = fuzzy.warehouse;
      }
    }
    if (!warehouse && bins.length > 0) {
      const best = [...bins].sort((a, b) => (Number(b.actual_qty) || 0) - (Number(a.actual_qty) || 0))[0];
      if (best?.warehouse) warehouse = best.warehouse;
    }

    const matchedBin = bins.find((b) => b.warehouse === warehouse);
    const warehouseStock = matchedBin ? Number(matchedBin.actual_qty) || 0 : 0;

    // Consultar lote específico y lotes disponibles del producto
    let batchQty: number | null = null;
    let batchExpiryDate: string | null = null;
    let batchDisabled = false;
    if (batchNo) {
      try {
        const bRes = await this.erpNextClient.getResource('Batch', batchNo, undefined, erpSid);
        const bDoc = bRes?.data || bRes;
        if (bDoc) {
          batchQty = Number(bDoc.batch_qty) || 0;
          batchExpiryDate = bDoc.expiry_date || null;
          batchDisabled = Boolean(bDoc.disabled);
        }
      } catch {
        batchQty = 0;
      }
    }

    let availableBatches: any[] = [];
    try {
      const batchesRes = await this.erpNextClient.getResource(
        'Batch',
        undefined,
        {
          filters: JSON.stringify([['item', '=', itemCode], ['disabled', '=', 0]]),
          fields: JSON.stringify(['name', 'batch_qty', 'expiry_date']),
          limit_page_length: 50,
          order_by: 'expiry_date asc',
        },
        erpSid,
      );
      availableBatches = Array.isArray(batchesRes?.data)
        ? batchesRes.data.map((b: any) => ({
            batchNo: b.name,
            qty: Number(b.batch_qty) || 0,
            expiryDate: b.expiry_date || null,
          }))
        : [];
    } catch {
      availableBatches = [];
    }

    return {
      success: true,
      data: {
        itemCode,
        itemName: itemDoc.item_name || itemCode,
        stockUom: itemDoc.stock_uom || 'Nos',
        hasBatchNo: Boolean(itemDoc.has_batch_no),
        batchNo: batchNo || null,
        batchQty,
        batchExpiryDate,
        batchDisabled,
        warehouse: warehouse || null,
        warehouseStock,
        totalStock,
        warehouses: bins.map((b) => ({
          warehouse: b.warehouse,
          actualQty: Number(b.actual_qty) || 0,
        })),
        batches: availableBatches,
        clientLabel: clientLabel || null,
      },
    };
  }

  /**
   * Ejecuta un movimiento real confirmado (Material Receipt / Material Issue) al escanear un QR
   * para SUMAR o RESTAR unidades directamente en el lote y bodega del producto en el sistema.
   */
  async executeQrStockMovement(
    dto: {
      itemCode: string;
      warehouse: string;
      batchNo?: string;
      quantity: number;
      operation: 'add' | 'subtract';
      clientLabel?: string;
      reason?: string;
    },
    sid?: string,
  ) {
    const erpSid = sid || (await this.getERPNextSid());
    const itemCode = String(dto.itemCode || '').trim();
    const warehouse = String(dto.warehouse || '').trim();
    const batchNo = String(dto.batchNo || '').trim();
    const qty = Number(dto.quantity);
    const operation = dto.operation === 'subtract' ? 'subtract' : 'add';

    if (!itemCode) {
      throw new BadRequestException('Código de producto requerido.');
    }
    if (!warehouse) {
      throw new BadRequestException('Debes seleccionar una bodega para aplicar el movimiento.');
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new BadRequestException('La cantidad debe ser un número mayor a 0.');
    }

    // Verificar producto y existencias antes de restar
    const current = await this.lookupQrStock(
      { item_code: itemCode, batch_no: batchNo || undefined, warehouse },
      erpSid,
    );
    const info = current.data;

    if (info.hasBatchNo && !batchNo) {
      throw new BadRequestException(
        `El producto ${itemCode} maneja control por lotes. Selecciona o indica un Número de Lote.`,
      );
    }

    if (operation === 'subtract') {
      if (info.batchDisabled) {
        throw new BadRequestException(
          `El lote ${batchNo} está en Cuarentena/Deshabilitado y no permite salidas.`,
        );
      }
      if (batchNo && info.batchQty !== null && qty > info.batchQty) {
        throw new BadRequestException(
          `Stock insuficiente en el lote ${batchNo}. Disponible: ${info.batchQty} ${info.stockUom}.`,
        );
      }
      if (qty > info.warehouseStock) {
        throw new BadRequestException(
          `Stock insuficiente en la bodega ${warehouse}. Disponible: ${info.warehouseStock} ${info.stockUom}.`,
        );
      }
    }

    // Si es suma con lote nuevo que aún no existe, crearlo automáticamente en el sistema
    if (operation === 'add' && batchNo) {
      try {
        await this.erpNextClient.getResource('Batch', batchNo, undefined, erpSid);
      } catch {
        await this.erpNextClient.createResource(
          'Batch',
          {
            batch_id: batchNo,
            item: itemCode,
          },
          erpSid,
        );
      }
    }

    const stockEntryType = operation === 'add' ? 'Material Receipt' : 'Material Issue';
    const itemLine: Record<string, any> = {
      item_code: itemCode,
      qty,
      ...(operation === 'add' ? { t_warehouse: warehouse } : { s_warehouse: warehouse }),
    };
    if (batchNo) {
      itemLine.batch_no = batchNo;
      itemLine.use_serial_batch_fields = 1;
    }

    const remarksParts = [
      `[QR ${operation === 'add' ? 'ENTRADA +' : 'SALIDA -'}]`,
      dto.clientLabel ? `Cliente: ${dto.clientLabel}` : null,
      batchNo ? `Lote: ${batchNo}` : null,
      dto.reason ? `Motivo: ${dto.reason}` : null,
    ].filter(Boolean);

    const created = await this.erpNextClient.createResource(
      'Stock Entry',
      {
        stock_entry_type: stockEntryType,
        purpose: stockEntryType,
        remarks: remarksParts.join(' | '),
        items: [itemLine],
      },
      erpSid,
    );

    const seName = created?.name;
    if (!seName) {
      throw new BadRequestException('No se pudo crear el movimiento de inventario en el sistema.');
    }

    try {
      await this.erpNextClient.updateResource('Stock Entry', seName, { docstatus: 1 }, erpSid);
    } catch (err: any) {
      // Limpiar borrador huérfano si falla el submit
      try {
        await this.erpNextClient.deleteResource('Stock Entry', seName, erpSid);
      } catch {
        // silencioso
      }
      throw new BadRequestException(
        err?.message || 'ERPNext rechazó confirmar el movimiento de inventario.',
      );
    }

    // Consultar el nuevo stock actualizado inmediatamente
    const updated = await this.lookupQrStock(
      { item_code: itemCode, batch_no: batchNo || undefined, warehouse },
      erpSid,
    );

    return {
      success: true,
      message:
        operation === 'add'
          ? `Se sumaron +${qty} ${info.stockUom} de ${itemCode}${batchNo ? ` al lote ${batchNo}` : ''}.`
          : `Se restaron -${qty} ${info.stockUom} de ${itemCode}${batchNo ? ` del lote ${batchNo}` : ''}.`,
      data: {
        stockEntryName: seName,
        operation,
        quantity: qty,
        stock: updated.data,
      },
    };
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
