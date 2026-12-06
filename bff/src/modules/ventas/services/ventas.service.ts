import { Injectable, Logger } from '@nestjs/common';
import { ERPNextClient } from '../../../common/clients/erpnext.client';

@Injectable()
export class VentasService {
  private readonly logger = new Logger(VentasService.name);

  constructor(private readonly erpNextClient: ERPNextClient) {}

  // Helper para obtener sid de ERPNext
  private async getERPNextSid(): Promise<string> {
    const loginResult = await this.erpNextClient.login('Administrator', 'admin');
    return loginResult.sid;
  }

  // ==================== PROCESO 4: VENTAS Y FACTURACIÓN ====================

  // Customer (Clientes)
  async getCustomers(sid?: string) {
    this.logger.log('Getting Customers from ERPNext');
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource('Customer', undefined, undefined, erpSid);
  }

  async getCustomer(name: string, sid?: string) {
    this.logger.log(`Getting Customer ${name} from ERPNext`);
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource('Customer', name, undefined, erpSid);
  }

  // Batch (Stock en Módulo)
  async getBatches(sid?: string, filters?: string, fields?: string) {
    this.logger.log('Getting Batches from ERPNext');
    const erpSid = sid || await this.getERPNextSid();
    const params: any = {};
    if (filters) params.filters = filters;
    if (fields) params.fields = fields;
    return await this.erpNextClient.getResource('Batch', undefined, params, erpSid);
  }

  async getBatch(name: string, sid?: string) {
    this.logger.log(`Getting Batch ${name} from ERPNext`);
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource('Batch', name, undefined, erpSid);
  }

  // POS Profile
  async getPOSProfiles(sid?: string) {
    this.logger.log('Getting POS Profiles from ERPNext');
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource('POS Profile', undefined, undefined, erpSid);
  }

  // Mode of Payment
  async getPaymentModes(sid?: string) {
    this.logger.log('Getting Payment Modes from ERPNext');
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource('Mode of Payment', undefined, undefined, erpSid);
  }

  // Items (con búsqueda)
  async getItems(search?: string, sid?: string) {
    this.logger.log(`Getting Items from ERPNext${search ? ` with search: ${search}` : ''}`);
    const erpSid = sid || await this.getERPNextSid();
    
    const params: any = {
      fields: JSON.stringify(['name', 'item_name', 'item_group', 'standard_rate']),
      limit_page_length: 20,
    };
    
    if (search) {
      params.filters = JSON.stringify([
        ['Item', 'item_name', 'like', `%${search}%`],
      ]);
    }
    
    return await this.erpNextClient.getResource('Item', undefined, params, erpSid);
  }

  async getItem(name: string, sid?: string) {
    this.logger.log(`Getting Item ${name} from ERPNext`);
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource('Item', name, undefined, erpSid);
  }

  // Helper para preparar params de listado con paginación + orden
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

  // Helper para obtener count
  private async getCount(doctype: string, filters?: Record<string, any>, sid?: string): Promise<number> {
    try {
      const erpSid = sid || await this.getERPNextSid();
      const result = await this.erpNextClient.callMethod('frappe.client.get_count', { doctype, filters: filters || {} }, erpSid);
      return typeof result?.message === 'number' ? result.message : 0;
    } catch (error) {
      this.logger.warn(`Count failed for ${doctype}, returning 0`);
      return 0;
    }
  }

  // Helper para extraer filtros de negocio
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

  // POS Invoice (Punto de Venta)
  async getPOSInvoices(sid?: string, query?: Record<string, string>) {
    this.logger.log('Getting POS Invoices from ERPNext');
    const erpSid = sid || await this.getERPNextSid();
    const params = this.buildListParams(query);
    const businessFilters = this.extractBusinessFilters(query);
    const [result, total] = await Promise.all([
      this.erpNextClient.getResource('POS Invoice', undefined, params, erpSid),
      this.getCount('POS Invoice', businessFilters, erpSid),
    ]);
    const data = Array.isArray(result) ? result : (result?.data || []);
    return { data, total };
  }

  async getPOSInvoice(name: string, sid?: string) {
    this.logger.log(`Getting POS Invoice ${name} from ERPNext`);
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.getResource('POS Invoice', name, undefined, erpSid);
  }

  async createPOSInvoice(data: any, sid?: string) {
    try {
      this.logger.log('Creating POS Invoice in ERPNext');
      const erpSid = sid || await this.getERPNextSid();
      
      // Validar datos requeridos
      if (!data.customer) {
        throw new Error('Cliente es requerido');
      }
      if (!data.pos_profile) {
        throw new Error('POS Profile es requerido');
      }
      if (!data.items || !Array.isArray(data.items) || data.items.length === 0) {
        throw new Error('Al menos un item es requerido');
      }
      if (!data.payments || !Array.isArray(data.payments) || data.payments.length === 0) {
        throw new Error('Al menos un método de pago es requerido');
      }
      
      // Obtener información del cliente desde ERPNext
      const customer = await this.getCustomer(data.customer, erpSid);
      if (!customer) {
        throw new Error(`Cliente ${data.customer} no encontrado`);
      }
      
      // Obtener información del POS Profile desde ERPNext
      const posProfile = await this.erpNextClient.getResource('POS Profile', data.pos_profile, undefined, erpSid);
      if (!posProfile) {
        throw new Error(`POS Profile ${data.pos_profile} no encontrado`);
      }
      
      // Construir payload con información del cliente y POS Profile
      const payload = {
        customer: data.customer,
        pos_profile: data.pos_profile,
        company: posProfile.company || customer.company,
        set_warehouse: posProfile.warehouse || 'Sucursales - MC',
        selling_price_list: posProfile.selling_price_list || 'Venta estándar',
        debit_to: customer.receivable_account,
        items: data.items,
        payments: data.payments,
      };
      
      // Validar y enriquecer items con información de ERPNext
      if (payload.items && Array.isArray(payload.items)) {
        const enrichedItems = [];
        for (const item of payload.items) {
          try {
            const itemData = await this.erpNextClient.getResource('Item', item.item_code, undefined, erpSid);
            enrichedItems.push({
              item_code: item.item_code,
              qty: item.qty,
              rate: item.rate,
              income_account: itemData?.income_account || '131505 - Ventas - MC',
              cost_center: itemData?.cost_center || 'Principal - MC',
              warehouse: payload.set_warehouse,
            });
          } catch (error) {
            // Si el item no existe, lanzar error descriptivo
            throw new Error(`Item ${item.item_code} no existe en ERPNext`);
          }
        }
        payload.items = enrichedItems;
      }
      
      this.logger.log('POS Invoice payload:', JSON.stringify(payload, null, 2));
      return await this.erpNextClient.createResource('POS Invoice', payload, erpSid);
    } catch (error: any) {
      this.logger.error('Error creating POS Invoice:', error);
      throw new Error(`Error al crear POS Invoice: ${error.message || error}`);
    }
  }

  async updatePOSInvoice(name: string, data: any, sid?: string) {
    this.logger.log(`Updating POS Invoice ${name} in ERPNext`);
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.updateResource('POS Invoice', name, data, erpSid);
  }

  // Sales Invoice (Alternativa a POS Invoice)
  async getSalesInvoices(sid?: string, query?: Record<string, string>) {
    this.logger.log('Getting Sales Invoices from ERPNext');
    const erpSid = sid || await this.getERPNextSid();
    const params = this.buildListParams(query);
    const businessFilters = this.extractBusinessFilters(query);
    const [result, total] = await Promise.all([
      this.erpNextClient.getResource('Sales Invoice', undefined, params, erpSid),
      this.getCount('Sales Invoice', businessFilters, erpSid),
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
      this.logger.log('Creating Sales Invoice in ERPNext');
      const erpSid = sid || await this.getERPNextSid();

      if (!data.customer) throw new Error('Cliente es requerido');
      if (!data.items || !Array.isArray(data.items) || data.items.length === 0) throw new Error('Al menos un item es requerido');

      // Obtener datos del cliente desde ERPNext
      const customer = await this.getCustomer(data.customer, erpSid);
      if (!customer) throw new Error(`Cliente ${data.customer} no encontrado`);

      // Construir payload con datos dinámicos
      const payload: any = {
        customer: data.customer,
        posting_date: data.posting_date || new Date().toISOString().split('T')[0],
        company: customer.company,
        debit_to: customer.receivable_account,
        selling_price_list: customer.default_price_list || 'Venta estándar',
        items: [],
      };

      // Validar y enriquecer items desde ERPNext
      for (const item of data.items) {
        try {
          const itemData = await this.erpNextClient.getResource('Item', item.item_code, undefined, erpSid);
          payload.items.push({
            item_code: item.item_code,
            qty: item.qty,
            rate: item.rate,
            income_account: itemData?.income_account,
            cost_center: itemData?.cost_center,
            warehouse: itemData?.default_warehouse || 'Sucursales - MC',
          });
        } catch {
          throw new Error(`Item ${item.item_code} no existe en ERPNext`);
        }
      }

      this.logger.log('Sales Invoice payload:', JSON.stringify(payload, null, 2));
      return await this.erpNextClient.createResource('Sales Invoice', payload, erpSid);
    } catch (error: any) {
      this.logger.error('Error creating Sales Invoice:', error);
      throw new Error(`Error al crear Sales Invoice: ${error.message || error}`);
    }
  }

  async updateSalesInvoice(name: string, data: any, sid?: string) {
    this.logger.log(`Updating Sales Invoice ${name} in ERPNext`);
    const erpSid = sid || await this.getERPNextSid();
    return await this.erpNextClient.updateResource('Sales Invoice', name, data, erpSid);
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
    // Aplicar defaults verificados para Payment Entry en Manis Castle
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
