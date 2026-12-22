import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ERPNextClient } from '../../../common/clients/erpnext.client';

@Injectable()
export class VentasService {
  private readonly logger = new Logger(VentasService.name);

  constructor(private readonly erpNextClient: ERPNextClient) {}

  // Helper para obtener sid de ERPNext
  private async getERPNextSid(): Promise<string> {
    const adminUser = process.env.ERPNEXT_ADMIN_USER || 'Administrator';
    const adminPwd = process.env.ERPNEXT_ADMIN_PASSWORD || 'admin';
    const loginResult = await this.erpNextClient.login(adminUser, adminPwd);
    return loginResult.sid;
  }

  // ==================== PROCESO 4: VENTAS Y FACTURACIÓN ====================

  // Customer (Clientes activos)
  async getCustomers(sid?: string) {
    this.logger.log('Getting Customers from ERPNext');
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource(
      'Customer',
      undefined,
      {
        fields: JSON.stringify(['name', 'customer_name', 'customer_group', 'territory']),
        filters: JSON.stringify([['disabled', '=', 0]]),
        limit_page_length: 200,
        order_by: 'customer_name asc',
      },
      erpSid,
    );
  }

  async getCustomer(name: string, sid?: string) {
    this.logger.log(`Getting Customer ${name} from ERPNext`);
    const erpSid = sid || await this.getERPNextSid();
    const res = await this.erpNextClient.getResource('Customer', name, undefined, erpSid);
    return res?.data || res;
  }

  // Warehouses (Bodegas operativas no-grupo para seleccionar salida de stock)
  async getWarehouses(sid?: string) {
    this.logger.log('Getting Warehouses for Ventas');
    const erpSid = sid || await this.getERPNextSid();
    const params = {
      fields: JSON.stringify(['name', 'warehouse_name', 'company', 'is_group']),
      filters: JSON.stringify([['is_group', '=', 0], ['disabled', '=', 0]]),
      limit_page_length: 100,
      order_by: 'name asc',
    };
    const res = await this.erpNextClient.getResource('Warehouse', undefined, params, erpSid);
    return Array.isArray(res) ? res : (res?.data || []);
  }

  // Stock disponible de un producto (general o por bodega) desde Bin
  async getItemStockAvailability(itemCode: string, warehouse?: string, sid?: string) {
    const erpSid = sid || await this.getERPNextSid();
    const filters: any[] = [['item_code', '=', itemCode]];
    if (warehouse) {
      filters.push(['warehouse', '=', warehouse]);
    }
    const [binRes, itemRes] = await Promise.all([
      this.erpNextClient.getResource(
        'Bin',
        undefined,
        {
          fields: JSON.stringify(['item_code', 'warehouse', 'actual_qty', 'reserved_qty', 'projected_qty', 'stock_uom']),
          filters: JSON.stringify(filters),
          limit_page_length: 50,
        },
        erpSid,
      ),
      this.erpNextClient.getResource('Item', itemCode, undefined, erpSid).catch(() => null),
    ]);

    const bins = Array.isArray(binRes) ? binRes : (binRes?.data || []);
    const itemDoc = itemRes?.data || itemRes || {};
    const totalAvailable = bins.reduce((sum: number, b: any) => sum + Number(b.actual_qty || 0), 0);

    return {
      item_code: itemCode,
      warehouse: warehouse || null,
      actual_qty: warehouse ? Number(bins[0]?.actual_qty || 0) : totalAvailable,
      total_qty: totalAvailable,
      stock_uom: itemDoc.stock_uom || bins[0]?.stock_uom || 'Nos',
      is_stock_item: Boolean(itemDoc.is_stock_item ?? 1),
      has_batch_no: Boolean(itemDoc.has_batch_no),
      standard_rate: Number(itemDoc.standard_rate || 0),
      warehouses: bins.map((b: any) => ({
        warehouse: b.warehouse,
        actual_qty: Number(b.actual_qty || 0),
        reserved_qty: Number(b.reserved_qty || 0),
        projected_qty: Number(b.projected_qty || 0),
      })),
    };
  }

  // Batch (Stock en Módulo — solo lotes activos)
  async getBatches(sid?: string, filters?: string, fields?: string) {
    this.logger.log('Getting Batches from ERPNext');
    const erpSid = sid || await this.getERPNextSid();
    let parsedFilters: any[] = [['disabled', '=', 0]];
    if (filters) {
      try {
        const incoming = JSON.parse(filters);
        if (Array.isArray(incoming)) {
          parsedFilters = [...incoming, ['disabled', '=', 0]];
        }
      } catch {
        // Mantener filtro por defecto si no es JSON válido
      }
    }
    const params: any = {
      filters: JSON.stringify(parsedFilters),
      limit_page_length: 200,
      order_by: 'creation desc',
    };
    if (fields) params.fields = fields;
    return await this.erpNextClient.getResource('Batch', undefined, params, erpSid);
  }

  async getBatch(name: string, sid?: string) {
    this.logger.log(`Getting Batch ${name} from ERPNext`);
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource('Batch', name, undefined, erpSid);
  }

  // POS Profile (solo activos)
  async getPOSProfiles(sid?: string) {
    this.logger.log('Getting POS Profiles from ERPNext');
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource(
      'POS Profile',
      undefined,
      {
        fields: JSON.stringify(['name', 'warehouse', 'company', 'selling_price_list']),
        filters: JSON.stringify([['disabled', '=', 0]]),
        limit_page_length: 50,
        order_by: 'name asc',
      },
      erpSid,
    );
  }

  // Mode of Payment (solo habilitados)
  async getPaymentModes(sid?: string) {
    this.logger.log('Getting Payment Modes from ERPNext');
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource(
      'Mode of Payment',
      undefined,
      {
        fields: JSON.stringify(['name', 'mode_of_payment', 'type']),
        filters: JSON.stringify([['enabled', '=', 1]]),
        limit_page_length: 50,
        order_by: 'name asc',
      },
      erpSid,
    );
  }

  // Items (con búsqueda por código o nombre y datos clave de stock)
  async getItems(search?: string, sid?: string) {
    this.logger.log(`Getting Items from ERPNext${search ? ` with search: ${search}` : ''}`);
    const erpSid = sid || await this.getERPNextSid();

    const params: any = {
      fields: JSON.stringify([
        'name',
        'item_name',
        'item_group',
        'standard_rate',
        'stock_uom',
        'is_stock_item',
        'has_batch_no',
      ]),
      filters: JSON.stringify([['Item', 'disabled', '=', 0]]),
      limit_page_length: 40,
      order_by: 'item_name asc',
    };

    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      params.or_filters = JSON.stringify([
        ['Item', 'item_name', 'like', q],
        ['Item', 'name', 'like', q],
      ]);
    }

    return await this.erpNextClient.getResource('Item', undefined, params, erpSid);
  }

  async getItem(name: string, sid?: string) {
    this.logger.log(`Getting Item ${name} from ERPNext`);
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource('Item', name, undefined, erpSid);
  }

  // Helper FEFO: selecciona automáticamente el lote más próximo a vencer con stock suficiente en la bodega
  private async resolveFefoBatchForItem(
    itemCode: string,
    warehouse: string,
    qty: number,
    sid: string,
  ): Promise<string> {
    const result = await this.erpNextClient.callMethod(
      'erpnext.stock.doctype.batch.batch.get_batch_qty',
      { item_code: itemCode, warehouse },
      sid,
    );
    const rawBatches: any[] = Array.isArray(result?.message) ? result.message : [];
    const available = rawBatches.filter((b) => Number(b.qty || 0) > 0);

    if (available.length === 0) {
      throw new BadRequestException(
        `El producto ${itemCode} controla lotes y no tiene lotes con stock disponible en la bodega "${warehouse}".`,
      );
    }

    const enriched = await Promise.all(
      available.map(async (b) => {
        try {
          const batchRes = await this.erpNextClient.getResource('Batch', b.batch_no, undefined, sid);
          const doc = batchRes?.data || batchRes;
          return {
            batch_no: b.batch_no,
            qty: Number(b.qty || 0),
            expiry_date: doc?.expiry_date || null,
            disabled: Boolean(doc?.disabled),
          };
        } catch {
          return { batch_no: b.batch_no, qty: Number(b.qty || 0), expiry_date: null, disabled: false };
        }
      }),
    );

    const active = enriched
      .filter((b) => !b.disabled)
      .sort((a, b) => {
        if (!a.expiry_date) return 1;
        if (!b.expiry_date) return -1;
        return new Date(a.expiry_date).getTime() - new Date(b.expiry_date).getTime();
      });

    const enough = active.find((b) => b.qty >= qty);
    if (enough) return enough.batch_no;

    const best = active[0];
    if (!best) {
      throw new BadRequestException(
        `Los lotes del producto ${itemCode} en "${warehouse}" están en cuarentena o deshabilitados.`,
      );
    }
    throw new BadRequestException(
      `Stock insuficiente en lote FEFO para ${itemCode} en "${warehouse}". Lote ${best.batch_no} solo tiene ${best.qty} disponibles (solicitado: ${qty}).`,
    );
  }

  // Traducir errores técnicos de ERPNext (stock negativo, cuentas, etc.) a mensajes claros en español
  private formatErpStockError(rawErr: any, fallback: string): string {
    const msg = String(rawErr?.message || rawErr || fallback);
    const lower = msg.toLowerCase();
    if (lower.includes('negative stock') || lower.includes('units of item') || lower.includes('insufficient stock')) {
      return `Stock insuficiente en la bodega seleccionada para completar la venta. Verifica el stock disponible en Inventario → Stock Actual o selecciona otra bodega. (${msg.slice(0, 220)})`;
    }
    if (lower.includes('batch') && (lower.includes('required') || lower.includes('mandatory'))) {
      return `Uno de los productos requiere lote (Batch) con existencias en la bodega seleccionada. (${msg.slice(0, 200)})`;
    }
    return msg;
  }

  // Helper para preparar params de listado con paginación + orden
  private buildListParams(query?: Record<string, string>): Record<string, any> {
    if (!query) return {};
    const params: Record<string, any> = {};
    if (query.limit_start) params.limit_start = query.limit_start;
    if (query.limit_page_length || query.limit) {
      params.limit_page_length = query.limit_page_length || query.limit;
    }
    if (query.fields) params.fields = query.fields;
    if (query.order_by) {
      params.order_by = query.order ? `${query.order_by} ${query.order}` : query.order_by;
    }
    const excludeKeys = ['limit', 'limit_start', 'limit_page_length', 'page', 'page_size', 'order_by', 'order', 'fields', 'filters'];
    for (const [key, value] of Object.entries(query)) {
      if (!excludeKeys.includes(key) && value !== undefined && value !== null) {
        params[key] = value;
      }
    }
    return params;
  }

  // Helper para obtener count
  private async getCount(doctype: string, filters?: Record<string, any>, sid?: string): Promise<number> {
    try {
      const erpSid = sid || await this.getERPNextSid();
      const result = await this.erpNextClient.callMethod('frappe.client.get_count', { doctype, filters: filters || {} }, erpSid);
      return typeof result?.message === 'number' ? result.message : 0;
    } catch {
      return 0;
    }
  }

  // Helper para extraer filtros de negocio
  private extractBusinessFilters(query?: Record<string, string>): Record<string, any> {
    if (!query) return {};
    const filters: Record<string, any> = {};
    const excludeKeys = ['limit', 'limit_start', 'limit_page_length', 'page', 'page_size', 'order_by', 'order', 'fields', 'filters'];
    for (const [key, value] of Object.entries(query)) {
      if (!excludeKeys.includes(key) && value !== undefined && value !== null) {
        filters[key] = value;
      }
    }
    return filters;
  }

  // Resolver doctype real de un ticket POS (Sales Invoice con is_pos=1 o POS Invoice legacy)
  private async resolvePosDoctype(name: string, sid: string): Promise<'Sales Invoice' | 'POS Invoice'> {
    try {
      const si = await this.erpNextClient.getResource('Sales Invoice', name, undefined, sid);
      if (si?.data || si?.name) return 'Sales Invoice';
    } catch {
      // Fallback a POS Invoice legacy
    }
    return 'POS Invoice';
  }

  // ==================== POS INVOICE (CON DESCUENTO INMEDIATO EN BIN/SLE) ====================

  async getPOSInvoices(sid?: string, query?: Record<string, string>) {
    this.logger.log('Getting POS Invoices (Sales Invoice is_pos=1 + legacy POS Invoice)');
    const erpSid = sid || await this.getERPNextSid();
    const limitStart = Number(query?.limit_start || 0);
    const limitPageLength = Number(query?.limit_page_length || 20);

    const [siPosRes, legacyPosRes] = await Promise.all([
      this.erpNextClient
        .getResource(
          'Sales Invoice',
          undefined,
          {
            fields: JSON.stringify(['*']),
            filters: JSON.stringify([['is_pos', '=', 1]]),
            limit_page_length: 200,
            order_by: 'creation desc',
          },
          erpSid,
        )
        .catch(() => ({ data: [] })),
      this.erpNextClient
        .getResource(
          'POS Invoice',
          undefined,
          {
            fields: JSON.stringify(['*']),
            limit_page_length: 200,
            order_by: 'creation desc',
          },
          erpSid,
        )
        .catch(() => ({ data: [] })),
    ]);

    const siPosData = (Array.isArray(siPosRes) ? siPosRes : (siPosRes?.data || [])).map((row: any) => ({
      ...row,
      source_doctype: 'Sales Invoice',
    }));
    const legacyData = (Array.isArray(legacyPosRes) ? legacyPosRes : (legacyPosRes?.data || [])).map((row: any) => ({
      ...row,
      source_doctype: 'POS Invoice',
    }));

    const combined = [...siPosData, ...legacyData].sort((a, b) => {
      const ta = new Date(a.creation || a.posting_date || 0).getTime();
      const tb = new Date(b.creation || b.posting_date || 0).getTime();
      return tb - ta;
    });

    const paginated = combined.slice(limitStart, limitStart + limitPageLength);
    return { data: paginated, total: combined.length };
  }

  async getPOSInvoice(name: string, sid?: string) {
    this.logger.log(`Getting POS Invoice ${name} from ERPNext`);
    const erpSid = sid || await this.getERPNextSid();
    const doctype = await this.resolvePosDoctype(name, erpSid);
    const res = await this.erpNextClient.getResource(doctype, name, undefined, erpSid);
    const doc = res?.data || res;
    return { ...doc, source_doctype: doctype };
  }

  async createPOSInvoice(data: any, sid?: string) {
    try {
      this.logger.log('Creating immediate-stock POS Sale (Sales Invoice is_pos=1, update_stock=1)');
      const erpSid = sid || await this.getERPNextSid();

      if (!data.customer) throw new BadRequestException('Cliente es requerido');
      if (!data.items || !Array.isArray(data.items) || data.items.length === 0) {
        throw new BadRequestException('Al menos un producto es requerido');
      }
      if (!data.payments || !Array.isArray(data.payments) || data.payments.length === 0) {
        throw new BadRequestException('Al menos un método de pago es requerido');
      }

      const customer = await this.getCustomer(data.customer, erpSid);
      if (!customer) throw new BadRequestException(`Cliente ${data.customer} no encontrado`);

      let posProfile: any = null;
      if (data.pos_profile) {
        const profileRes = await this.erpNextClient
          .getResource('POS Profile', data.pos_profile, undefined, erpSid)
          .catch(() => null);
        posProfile = profileRes?.data || profileRes;
      }

      const selectedWarehouse =
        data.warehouse || data.set_warehouse || posProfile?.warehouse || 'Sucursales - MC';
      const shouldUpdateStock = data.update_stock !== false;
      const shouldAutoSubmit = data.auto_submit !== false;

      const enrichedItems: any[] = [];
      for (const item of data.items) {
        let itemDoc: any;
        try {
          const itemRes = await this.erpNextClient.getResource('Item', item.item_code, undefined, erpSid);
          itemDoc = itemRes?.data || itemRes;
        } catch {
          throw new BadRequestException(`El producto ${item.item_code} no existe en ERPNext`);
        }

        const itemWarehouse = item.warehouse || selectedWarehouse;
        const row: any = {
          item_code: item.item_code,
          qty: Number(item.qty),
          rate: Number(item.rate),
          warehouse: itemWarehouse,
          income_account: itemDoc?.income_account || '131505 - Ventas - MC',
          cost_center: itemDoc?.cost_center || 'Principal - MC',
        };

        if (shouldUpdateStock && itemDoc?.has_batch_no) {
          row.batch_no =
            item.batch_no ||
            (await this.resolveFefoBatchForItem(item.item_code, itemWarehouse, Number(item.qty), erpSid));
        }

        enrichedItems.push(row);
      }

      const payload: any = {
        customer: data.customer,
        posting_date: data.posting_date || new Date().toISOString().split('T')[0],
        company: posProfile?.company || customer.company || 'Manis Castle',
        is_pos: 1,
        update_stock: shouldUpdateStock ? 1 : 0,
        set_warehouse: selectedWarehouse,
        selling_price_list: posProfile?.selling_price_list || customer.default_price_list || 'Venta estándar',
        items: enrichedItems,
        payments: data.payments.map((p: any) => ({
          mode_of_payment: p.mode_of_payment,
          amount: Number(p.amount),
        })),
      };

      if (data.pos_profile) {
        payload.pos_profile = data.pos_profile;
      }
      if (customer.receivable_account) {
        payload.debit_to = customer.receivable_account;
      }

      this.logger.log('POS Sales Invoice payload:', JSON.stringify(payload, null, 2));
      const created = await this.erpNextClient.createResource('Sales Invoice', payload, erpSid);

      if (shouldAutoSubmit && created?.name) {
        try {
          const submitted = await this.erpNextClient.updateResource(
            'Sales Invoice',
            created.name,
            { docstatus: 1 },
            erpSid,
          );
          return {
            ...(submitted || created),
            docstatus: 1,
            stock_updated: shouldUpdateStock,
            source_doctype: 'Sales Invoice',
          };
        } catch (submitErr: any) {
          // Evitar dejar borradores huérfanos si ERPNext rechaza el descuento de stock
          await this.erpNextClient.deleteResource('Sales Invoice', created.name, erpSid).catch(() => null);
          throw new BadRequestException(
            this.formatErpStockError(submitErr, 'No se pudo confirmar la venta POS y descontar el stock'),
          );
        }
      }

      return { ...created, stock_updated: false, source_doctype: 'Sales Invoice' };
    } catch (error: any) {
      if (error instanceof BadRequestException) throw error;
      this.logger.error('Error creating POS Invoice:', error);
      throw new BadRequestException(this.formatErpStockError(error, 'Error al crear la venta POS'));
    }
  }

  async updatePOSInvoice(name: string, data: any, sid?: string) {
    this.logger.log(`Updating POS Invoice ${name} in ERPNext`);
    const erpSid = sid || await this.getERPNextSid();
    const doctype = await this.resolvePosDoctype(name, erpSid);
    try {
      return await this.erpNextClient.updateResource(doctype, name, data, erpSid);
    } catch (error: any) {
      throw new BadRequestException(
        this.formatErpStockError(error, `No se pudo actualizar la venta POS ${name}`),
      );
    }
  }

  async cancelPOSInvoice(name: string, reason?: string, sid?: string) {
    const erpSid = sid || await this.getERPNextSid();
    const doctype = await this.resolvePosDoctype(name, erpSid);
    const cleanReason = reason?.trim() || 'Anulación solicitada desde POS';
    this.logger.log(`[AUDIT-CANCEL] Cancelando POS (${doctype}) ${name} | Motivo: ${cleanReason}`);
    try {
      const res = await this.erpNextClient.updateResource(doctype, name, { docstatus: 2 }, erpSid);
      return { ...(res || {}), cancelled: true, reason: cleanReason, source_doctype: doctype };
    } catch (error: any) {
      throw new BadRequestException(
        this.formatErpStockError(error, `No se pudo anular la venta POS ${name}`),
      );
    }
  }

  async deletePOSInvoice(name: string, sid?: string) {
    const erpSid = sid || await this.getERPNextSid();
    const doctype = await this.resolvePosDoctype(name, erpSid);
    this.logger.log(`Deleting draft POS (${doctype}) ${name}`);
    return await this.erpNextClient.deleteResource(doctype, name, erpSid);
  }

  // ==================== SALES INVOICE (FACTURAS DE VENTA CON UPDATE_STOCK=1) ====================

  async getSalesInvoices(sid?: string, query?: Record<string, string>) {
    this.logger.log('Getting Sales Invoices (is_pos=0) from ERPNext');
    const erpSid = sid || await this.getERPNextSid();
    const params = this.buildListParams(query);
    const businessFilters = this.extractBusinessFilters(query);

    // Excluir ventas POS (is_pos=1) para que el Centro de Facturación y Listado no dupliquen
    const erpFilters: any[] = [['is_pos', '=', 0]];
    for (const [k, v] of Object.entries(businessFilters)) {
      erpFilters.push([k, '=', v]);
    }
    params.filters = JSON.stringify(erpFilters);

    const [result, total] = await Promise.all([
      this.erpNextClient.getResource('Sales Invoice', undefined, params, erpSid),
      this.getCount('Sales Invoice', { ...businessFilters, is_pos: 0 }, erpSid),
    ]);
    const data = Array.isArray(result) ? result : (result?.data || []);
    return { data, total };
  }

  async getSalesInvoice(name: string, sid?: string) {
    this.logger.log(`Getting Sales Invoice ${name} from ERPNext`);
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource('Sales Invoice', name, undefined, erpSid);
  }

  async createSalesInvoice(data: any, sid?: string) {
    try {
      this.logger.log('Creating Sales Invoice in ERPNext with stock deduction');
      const erpSid = sid || await this.getERPNextSid();

      if (!data.customer) throw new BadRequestException('Cliente es requerido');
      if (!data.items || !Array.isArray(data.items) || data.items.length === 0) {
        throw new BadRequestException('Al menos un producto es requerido');
      }

      const customer = await this.getCustomer(data.customer, erpSid);
      if (!customer) throw new BadRequestException(`Cliente ${data.customer} no encontrado`);

      const shouldUpdateStock = data.update_stock !== false;
      const shouldAutoSubmit = Boolean(data.auto_submit);
      const selectedWarehouse = data.warehouse || data.set_warehouse || 'Sucursales - MC';

      const payload: any = {
        customer: data.customer,
        posting_date: data.posting_date || new Date().toISOString().split('T')[0],
        company: customer.company || 'Manis Castle',
        is_pos: 0,
        update_stock: shouldUpdateStock ? 1 : 0,
        set_warehouse: selectedWarehouse,
        selling_price_list: customer.default_price_list || 'Venta estándar',
        items: [],
      };
      if (customer.receivable_account) {
        payload.debit_to = customer.receivable_account;
      }

      for (const item of data.items) {
        let itemDoc: any;
        try {
          const itemRes = await this.erpNextClient.getResource('Item', item.item_code, undefined, erpSid);
          itemDoc = itemRes?.data || itemRes;
        } catch {
          throw new BadRequestException(`El producto ${item.item_code} no existe en ERPNext`);
        }

        const itemWarehouse = item.warehouse || selectedWarehouse || itemDoc?.default_warehouse || 'Sucursales - MC';
        const row: any = {
          item_code: item.item_code,
          qty: Number(item.qty),
          rate: Number(item.rate),
          income_account: itemDoc?.income_account || '131505 - Ventas - MC',
          cost_center: itemDoc?.cost_center || 'Principal - MC',
          warehouse: itemWarehouse,
        };

        if (shouldUpdateStock && itemDoc?.has_batch_no) {
          row.batch_no =
            item.batch_no ||
            (await this.resolveFefoBatchForItem(item.item_code, itemWarehouse, Number(item.qty), erpSid));
        }

        payload.items.push(row);
      }

      this.logger.log('Sales Invoice payload:', JSON.stringify(payload, null, 2));
      const created = await this.erpNextClient.createResource('Sales Invoice', payload, erpSid);

      if (shouldAutoSubmit && created?.name) {
        try {
          const submitted = await this.erpNextClient.updateResource(
            'Sales Invoice',
            created.name,
            { docstatus: 1 },
            erpSid,
          );
          return {
            ...(submitted || created),
            docstatus: 1,
            stock_updated: shouldUpdateStock,
          };
        } catch (submitErr: any) {
          await this.erpNextClient.deleteResource('Sales Invoice', created.name, erpSid).catch(() => null);
          throw new BadRequestException(
            this.formatErpStockError(submitErr, 'No se pudo confirmar la factura y descontar el stock'),
          );
        }
      }

      return { ...created, stock_updated: false };
    } catch (error: any) {
      if (error instanceof BadRequestException) throw error;
      this.logger.error('Error creating Sales Invoice:', error);
      throw new BadRequestException(this.formatErpStockError(error, 'Error al crear la factura de venta'));
    }
  }

  async updateSalesInvoice(name: string, data: any, sid?: string) {
    this.logger.log(`Updating Sales Invoice ${name} in ERPNext`);
    const erpSid = sid || await this.getERPNextSid();
    try {
      return await this.erpNextClient.updateResource('Sales Invoice', name, data, erpSid);
    } catch (error: any) {
      throw new BadRequestException(
        this.formatErpStockError(error, `No se pudo actualizar la factura ${name}`),
      );
    }
  }

  // Payment Entry (Pagos)
  async getPaymentEntries(sid?: string) {
    this.logger.log('Getting Payment Entries from ERPNext');
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource('Payment Entry', undefined, undefined, erpSid);
  }

  async getPaymentEntry(name: string, sid?: string) {
    this.logger.log(`Getting Payment Entry ${name} from ERPNext`);
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource('Payment Entry', name, undefined, erpSid);
  }

  async createPaymentEntry(data: any, sid?: string) {
    this.logger.log('Creating Payment Entry in ERPNext');
    const erpSid = sid || await this.getERPNextSid();
    const defaults = {
      company: 'Manis Castle',
      posting_date: new Date().toISOString().split('T')[0],
      source_exchange_rate: 1,
      target_exchange_rate: 1,
      paid_from: '130505 - Nacionales - MC',
      paid_from_account_currency: 'COP',
      paid_to: '110505 - Caja general - MC',
      paid_to_account_currency: 'COP',
    };
    const payload = { ...defaults, ...data };
    return await this.erpNextClient.createResource('Payment Entry', payload, erpSid);
  }

  async updatePaymentEntry(name: string, data: any, sid?: string) {
    this.logger.log(`Updating Payment Entry ${name} in ERPNext`);
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.updateResource('Payment Entry', name, data, erpSid);
  }
}
