// Ventas Management Service - ERP Frutos Secos
// API integration with BFF for Customer, Batch, POS Invoice, Sales Invoice, Payment Entry

import {
  ApiResponse,
  PaginatedResponse,
  POSInvoice,
  POSInvoiceFilters,
  SalesInvoice,
  SalesInvoiceFilters,
  PaymentEntry,
  PaymentEntryFilters
} from '../types/ventas.types';
import { fetchClient } from '@/lib/api/fetch-client';

class VentasManagementService {
  // Generic API request handler
  private async apiRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<{ success: boolean; data: T }> {
    const response = await fetchClient<T>(endpoint, options);
    
    // El BFF devuelve { data: [...], total: N } para listados
    if (Array.isArray(response.data)) {
      return {
        success: true,
        data: { data: response.data, total: response.total ?? response.data.length } as T,
      };
    }

    return response;
  }

  // ==================== CUSTOMER ====================

  async getCustomers(): Promise<{ success: boolean; data: any }> {
    return this.apiRequest('/ventas/customers');
  }

  async getCustomer(name: string): Promise<{ success: boolean; data: any }> {
    return this.apiRequest(`/ventas/customers/${name}`);
  }

  // ==================== POS PROFILES ====================

  async getPOSProfiles(): Promise<{ success: boolean; data: any }> {
    return this.apiRequest('/ventas/pos-profiles');
  }

  // ==================== PAYMENT MODES ====================

  async getPaymentModes(): Promise<{ success: boolean; data: any }> {
    return this.apiRequest('/ventas/payment-modes');
  }

  // ==================== WAREHOUSES & LIVE STOCK ====================

  async getWarehouses(): Promise<{ success: boolean; data: any }> {
    return this.apiRequest('/ventas/warehouses');
  }

  async getItemStock(itemCode: string, warehouse?: string): Promise<{ success: boolean; data: any }> {
    const params = new URLSearchParams({ item_code: itemCode });
    if (warehouse) params.append('warehouse', warehouse);
    return this.apiRequest(`/ventas/item-stock?${params.toString()}`);
  }

  // ==================== ITEMS ====================

  async getItems(search?: string): Promise<{ success: boolean; data: any }> {
    const endpoint = search ? `/ventas/items?search=${encodeURIComponent(search)}` : '/ventas/items';
    return this.apiRequest(endpoint);
  }

  async getItem(name: string): Promise<{ success: boolean; data: any }> {
    return this.apiRequest(`/ventas/items/${encodeURIComponent(name)}`);
  }

  // ==================== BATCH ====================

  async getBatches(filters?: any): Promise<{ success: boolean; data: any }> {
    const params = new URLSearchParams();
    if (filters?.item) params.append('item', filters.item);
    if (filters?.warehouse) params.append('warehouse', filters.warehouse);
    
    // Transformar paginación estándar a formato ERPNext
    if (filters?.page && filters?.page_size) {
      const limitStart = (filters.page - 1) * filters.page_size;
      params.append('limit_start', limitStart.toString());
      params.append('limit_page_length', filters.page_size.toString());
    }
    
    if (filters?.order_by) params.append('order_by', filters.order_by);
    if (filters?.order) params.append('order', filters.order);
    
    const endpoint = `/ventas/batches${params.toString() ? `?${params.toString()}` : ''}`;
    return this.apiRequest(endpoint);
  }

  async getBatch(name: string): Promise<{ success: boolean; data: any }> {
    return this.apiRequest(`/ventas/batches/${name}`);
  }

  // ==================== POS INVOICE ====================

  async getPOSInvoices(filters?: POSInvoiceFilters): Promise<{ success: boolean; data: PaginatedResponse<POSInvoice> }> {
    const params = new URLSearchParams();
    
    if (filters?.customer) params.append('customer', filters.customer);
    if (filters?.docstatus !== undefined) params.append('docstatus', filters.docstatus.toString());
    if (filters?.posting_date_from) params.append('posting_date_from', filters.posting_date_from);
    if (filters?.posting_date_to) params.append('posting_date_to', filters.posting_date_to);
    if (filters?.search) params.append('search', filters.search);
    
    // Transformar paginación estándar a formato ERPNext
    if (filters?.page && filters?.page_size) {
      const limitStart = (filters.page - 1) * filters.page_size;
      params.append('limit_start', limitStart.toString());
      params.append('limit_page_length', filters.page_size.toString());
    }
    
    if (filters?.order_by) params.append('order_by', filters.order_by);
    if (filters?.order) params.append('order', filters.order);
    
    const endpoint = `/ventas/pos-invoices${params.toString() ? `?${params.toString()}` : ''}`;
    return this.apiRequest<PaginatedResponse<POSInvoice>>(endpoint);
  }

  async getPOSInvoice(name: string): Promise<{ success: boolean; data: any }> {
    return this.apiRequest(`/ventas/pos-invoices/${encodeURIComponent(name)}`);
  }

  async createPOSInvoice(data: any): Promise<{ success: boolean; data: any }> {
    return this.apiRequest('/ventas/pos-invoices', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updatePOSInvoice(name: string, data: any): Promise<{ success: boolean; data: any }> {
    return this.apiRequest(`/ventas/pos-invoices/${encodeURIComponent(name)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async cancelPOSInvoice(name: string, reason?: string): Promise<{ success: boolean; data: any }> {
    return this.apiRequest(`/ventas/pos-invoices/${encodeURIComponent(name)}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({ reason: reason || 'Anulación solicitada desde Punto de Venta (POS)' }),
    });
  }

  async deletePOSInvoice(name: string): Promise<{ success: boolean; data: any }> {
    return this.apiRequest(`/ventas/pos-invoices/${encodeURIComponent(name)}`, {
      method: 'DELETE',
    });
  }

  // ==================== SALES INVOICE ====================

  async getSalesInvoices(filters?: SalesInvoiceFilters): Promise<{ success: boolean; data: PaginatedResponse<SalesInvoice> }> {
    const params = new URLSearchParams();
    
    if (filters?.customer) params.append('customer', filters.customer);
    if (filters?.docstatus !== undefined) params.append('docstatus', filters.docstatus.toString());
    if (filters?.posting_date_from) params.append('posting_date_from', filters.posting_date_from);
    if (filters?.posting_date_to) params.append('posting_date_to', filters.posting_date_to);
    if (filters?.search) params.append('search', filters.search);
    
    // Transformar paginación estándar a formato ERPNext
    if (filters?.page && filters?.page_size) {
      const limitStart = (filters.page - 1) * filters.page_size;
      params.append('limit_start', limitStart.toString());
      params.append('limit_page_length', filters.page_size.toString());
    }
    
    if (filters?.order_by) params.append('order_by', filters.order_by);
    if (filters?.order) params.append('order', filters.order);
    
    const endpoint = `/ventas/sales-invoices${params.toString() ? `?${params.toString()}` : ''}`;
    return this.apiRequest<PaginatedResponse<SalesInvoice>>(endpoint);
  }

  async getSalesInvoice(name: string): Promise<{ success: boolean; data: any }> {
    return this.apiRequest(`/ventas/sales-invoices/${encodeURIComponent(name)}`);
  }

  async createSalesInvoice(data: any): Promise<{ success: boolean; data: any }> {
    return this.apiRequest('/ventas/sales-invoices', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateSalesInvoice(name: string, data: any): Promise<{ success: boolean; data: any }> {
    return this.apiRequest(`/ventas/sales-invoices/${encodeURIComponent(name)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async cancelSalesInvoice(name: string, reason?: string): Promise<{ success: boolean; data: any }> {
    return this.apiRequest(`/api/resource/sales-invoice/${encodeURIComponent(name)}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({ reason: reason || 'Anulación solicitada desde Facturación de Ventas' }),
    });
  }

  async deleteSalesInvoice(name: string): Promise<{ success: boolean; data: any }> {
    return this.apiRequest(`/api/resource/sales-invoice/${encodeURIComponent(name)}`, {
      method: 'DELETE',
    });
  }

  // ==================== PAYMENT ENTRY ====================

  async getPaymentEntries(filters?: PaymentEntryFilters): Promise<{ success: boolean; data: PaginatedResponse<PaymentEntry> }> {
    const params = new URLSearchParams();
    
    if (filters?.party) params.append('party', filters.party);
    if (filters?.payment_type) params.append('payment_type', filters.payment_type);
    if (filters?.docstatus !== undefined) params.append('docstatus', filters.docstatus.toString());
    if (filters?.posting_date_from) params.append('posting_date_from', filters.posting_date_from);
    if (filters?.posting_date_to) params.append('posting_date_to', filters.posting_date_to);
    if (filters?.search) params.append('search', filters.search);
    
    // Transformar paginación estándar a formato ERPNext
    if (filters?.page && filters?.page_size) {
      const limitStart = (filters.page - 1) * filters.page_size;
      params.append('limit_start', limitStart.toString());
      params.append('limit_page_length', filters.page_size.toString());
    }
    
    if (filters?.order_by) params.append('order_by', filters.order_by);
    if (filters?.order) params.append('order', filters.order);
    
    const endpoint = `/ventas/payments${params.toString() ? `?${params.toString()}` : ''}`;
    return this.apiRequest<PaginatedResponse<PaymentEntry>>(endpoint);
  }

  async getPaymentEntry(name: string): Promise<{ success: boolean; data: any }> {
    return this.apiRequest(`/ventas/payments/${name}`);
  }

  async createPaymentEntry(data: any): Promise<{ success: boolean; data: any }> {
    return this.apiRequest('/ventas/payments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updatePaymentEntry(name: string, data: any): Promise<{ success: boolean; data: any }> {
    return this.apiRequest(`/ventas/payments/${name}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }
}

export default new VentasManagementService();
