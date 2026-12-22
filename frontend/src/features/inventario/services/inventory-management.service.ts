// Inventory Management Service - ERP Frutos Secos
// API integration with BFF for Packing Slip, Delivery Note, Stock Entry, Batch

import {
  ApiResponse,
  PaginatedResponse,
  StockEntry,
  StockEntryFormData,
  StockEntryFilters,
  Batch,
  BatchFormData,
  BatchFilters
} from '../types/inventory.types';
import { fetchClient } from '@/lib/api/fetch-client';

class InventoryManagementService {
  // Generic API request handler
  private async apiRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    return fetchClient<T>(endpoint, options);
  }

  // ==================== PROCESO 3: ORQUESTACIÓN UNIFICADA (STOCK ENTRY) ====================

  async createAlistamiento(data: any): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>('/inventory/alistamiento', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async approveRevision(
    id: string, 
    data: { 
      revisor_name: string, 
      canastilla_no: string,
      canastillas_qty?: number,
      bolsas_qty?: number,
      cajas_qty?: number
    }
  ): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/inventory/movimientos/${encodeURIComponent(id)}/revisar`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async executeDespacho(id: string): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/inventory/movimientos/${encodeURIComponent(id)}/despachar`, {
      method: 'PUT',
    });
  }

  async confirmRecepcion(id: string, data: { vendedor_name: string }): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/inventory/movimientos/${encodeURIComponent(id)}/recibir`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  // ==================== STOCK ENTRY (GENÉRICO) ====================

  async getStockEntries(filters?: StockEntryFilters): Promise<ApiResponse<PaginatedResponse<StockEntry>>> {
    const params = new URLSearchParams();
    
    if (filters?.stock_entry_type) params.append('stock_entry_type', filters.stock_entry_type);
    if (filters?.purpose) params.append('purpose', filters.purpose);
    if (filters?.company) params.append('company', filters.company);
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

    const endpoint = `/inventory/stock-entries${params.toString() ? `?${params.toString()}` : ''}`;
    const response = await this.apiRequest<any>(endpoint);

    const rawList: any[] = Array.isArray(response.data)
      ? response.data
      : Array.isArray(response.data?.data)
        ? response.data.data
        : [];
    const totalCount =
      typeof response.total === 'number'
        ? response.total
        : typeof response.data?.total === 'number'
          ? response.data.total
          : rawList.length;

    const normalized = rawList.map((item: any) => ({
      ...item,
      status:
        item.docstatus === 0
          ? 'Draft'
          : item.docstatus === 1
            ? 'Submitted'
            : item.docstatus === 2
              ? 'Cancelled'
              : 'Draft',
    }));

    return {
      success: true,
      data: {
        data: normalized,
        total: totalCount,
        page: filters?.page || 1,
        pageSize: filters?.page_size || normalized.length || 10,
      } as PaginatedResponse<StockEntry>,
    };
  }

  async getStockEntry(id: string): Promise<ApiResponse<StockEntry>> {
    const res = await this.apiRequest<any>(`/inventory/stock-entries/${encodeURIComponent(id)}`);
    return {
      ...res,
      data: res.data?.data || res.data,
    };
  }

  async createStockEntry(data: StockEntryFormData): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>('/inventory/stock-entries', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateStockEntry(id: string, data: Partial<StockEntryFormData>): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/inventory/stock-entries/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async submitStockEntry(id: string): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/api/resource/stock-entry/${encodeURIComponent(id)}/submit`, {
      method: 'PUT',
    });
  }

  async verifyStockEntry(id: string, vendedor_name: string): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/inventory/stock-entries/${encodeURIComponent(id)}/verify`, {
      method: 'PUT',
      body: JSON.stringify({ vendedor_name }),
    });
  }

  async cancelStockEntry(id: string, reason?: string): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/api/resource/stock-entry/${encodeURIComponent(id)}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({ reason: reason || 'Anulación solicitada desde Movimientos de Inventario' }),
    });
  }

  async deleteStockEntry(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/inventory/stock-entries/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // ==================== BATCH (LOTES PT) ====================

  async getBatches(filters?: BatchFilters): Promise<ApiResponse<PaginatedResponse<Batch>>> {
    const params = new URLSearchParams();
    
    if (filters?.item) params.append('item', filters.item);
    if (filters?.docstatus !== undefined) params.append('docstatus', filters.docstatus.toString());
    if (filters?.manufacturing_date_from) params.append('manufacturing_date_from', filters.manufacturing_date_from);
    if (filters?.manufacturing_date_to) params.append('manufacturing_date_to', filters.manufacturing_date_to);
    if (filters?.expiry_date_from) params.append('expiry_date_from', filters.expiry_date_from);
    if (filters?.expiry_date_to) params.append('expiry_date_to', filters.expiry_date_to);
    if (filters?.search) params.append('search', filters.search);
    
    // Transformar paginación estándar a formato ERPNext
    if (filters?.page && filters?.page_size) {
      const limitStart = (filters.page - 1) * filters.page_size;
      params.append('limit_start', limitStart.toString());
      params.append('limit_page_length', filters.page_size.toString());
    }
    
    if (filters?.order_by) params.append('order_by', filters.order_by);
    if (filters?.order) params.append('order', filters.order);

    const endpoint = `/inventory/batches${params.toString() ? `?${params.toString()}` : ''}`;
    const response = await this.apiRequest<any>(endpoint);

    const rawList: any[] = Array.isArray(response.data)
      ? response.data
      : Array.isArray(response.data?.data)
        ? response.data.data
        : [];
    const totalCount =
      typeof response.total === 'number'
        ? response.total
        : typeof response.data?.total === 'number'
          ? response.data.total
          : rawList.length;

    const normalized = rawList.map((item: any) => ({
      ...item,
      disabled: Boolean(item.disabled),
      batch_qty: Number(item.batch_qty ?? 0),
      status: item.disabled ? 'Disabled' : 'Active',
    }));

    return {
      success: true,
      data: {
        data: normalized,
        total: totalCount,
        page: filters?.page || 1,
        pageSize: filters?.page_size || normalized.length || 10,
      } as PaginatedResponse<Batch>,
    };
  }

  async getBatch(id: string): Promise<ApiResponse<Batch>> {
    const res = await this.apiRequest<any>(`/inventory/batches/${encodeURIComponent(id)}`);
    const doc = res.data?.data || res.data;
    return {
      ...res,
      data: doc
        ? {
            ...doc,
            disabled: Boolean(doc.disabled),
            batch_qty: Number(doc.batch_qty ?? 0),
            status: doc.disabled ? 'Disabled' : 'Active',
          }
        : doc,
    };
  }

  async enableBatchTracking(itemCode: string): Promise<ApiResponse<any>> {
    return this.apiRequest(`/inventory/items/${encodeURIComponent(itemCode)}/enable-batch`, {
      method: 'POST',
    });
  }

  async createBatch(data: BatchFormData): Promise<ApiResponse<Batch>> {
    return this.apiRequest<Batch>('/api/resource/batch', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateBatch(
    id: string,
    data: Partial<BatchFormData & { disabled?: boolean | number; description?: string }>
  ): Promise<ApiResponse<Batch>> {
    return this.apiRequest<Batch>(`/api/resource/batch/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async submitBatch(id: string): Promise<ApiResponse<Batch>> {
    return this.apiRequest<Batch>(`/api/resource/batch/${encodeURIComponent(id)}/submit`, {
      method: 'PUT',
    });
  }

  async cancelBatch(id: string, reason?: string): Promise<ApiResponse<Batch>> {
    return this.apiRequest<Batch>(`/api/resource/batch/${encodeURIComponent(id)}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({ reason: reason || 'Anulación solicitada desde Lotes PT Inventario' }),
    });
  }

  async deleteBatch(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/api/resource/batch/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // ==================== PORTAL B2B (MÓDULOS) ====================

  async getModules(): Promise<ApiResponse<any[]>> {
    return this.apiRequest<any[]>('/inventory/modules');
  }

  async getModulesAdmin(): Promise<ApiResponse<any[]>> {
    const res = await this.apiRequest<any>('/inventory/modules-admin');
    return { success: true, data: this.extractArray(res) };
  }

  async createModuleAdmin(data: {
    customer_name: string;
    customer_group?: string;
    custom_pin: string;
  }): Promise<ApiResponse<any>> {
    return this.apiRequest<any>('/inventory/modules-admin', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateModuleAdmin(
    name: string,
    data: {
      customer_name?: string;
      customer_group?: string;
      custom_pin?: string;
      disabled?: number | boolean;
    },
  ): Promise<ApiResponse<any>> {
    return this.apiRequest<any>(`/inventory/modules-admin/${encodeURIComponent(name)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async getCatalog(): Promise<ApiResponse<any[]>> {
    return this.apiRequest<any[]>('/inventory/catalog');
  }

  async validatePin(moduleName: string, pin: string): Promise<ApiResponse<{ success: boolean, module: string, customer_name?: string, warehouse?: string }>> {
    return this.apiRequest<{ success: boolean, module: string, customer_name?: string, warehouse?: string }>('/inventory/validate-pin', {
      method: 'POST',
      body: JSON.stringify({ moduleName, pin }),
    });
  }

  // ==================== SELECTS/AUTOCOMPLETAR (usando ResourceController genérico) ====================

  private extractArray(res: any): any[] {
    if (Array.isArray(res?.data)) return res.data;
    if (Array.isArray(res?.data?.data)) return res.data.data;
    if (Array.isArray(res)) return res;
    return [];
  }

  async getCustomers(): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams({
      limit_page_length: '200',
      fields: JSON.stringify(['name', 'customer_name']),
      filters: JSON.stringify([['disabled', '=', 0]]),
      order_by: 'customer_name asc',
    });
    const response = await this.apiRequest<any>(`/api/resource/Customer?${params.toString()}`);
    return { success: true, data: this.extractArray(response) };
  }

  async getSuppliers(): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams({
      limit_page_length: '200',
      fields: JSON.stringify(['name', 'supplier_name']),
      filters: JSON.stringify([['disabled', '=', 0]]),
      order_by: 'supplier_name asc',
    });
    const response = await this.apiRequest<any>(`/api/resource/Supplier?${params.toString()}`);
    return { success: true, data: this.extractArray(response) };
  }

  async getWarehouses(): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams({
      limit_page_length: '100',
      fields: JSON.stringify(['name', 'warehouse_name', 'company']),
      filters: JSON.stringify([
        ['is_group', '=', 0],
        ['disabled', '=', 0],
      ]),
      order_by: 'warehouse_name asc',
    });
    const response = await this.apiRequest<any>(`/api/resource/Warehouse?${params.toString()}`);
    return { success: true, data: this.extractArray(response) };
  }

  async getUsers(): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams({
      limit_page_length: '100',
      fields: JSON.stringify(['name', 'full_name']),
      filters: JSON.stringify([
        ['enabled', '=', 1],
        ['name', '!=', 'Guest'],
      ]),
      order_by: 'full_name asc',
    });
    const response = await this.apiRequest<any>(`/api/resource/User?${params.toString()}`);
    return { success: true, data: this.extractArray(response) };
  }

  async getItems(): Promise<ApiResponse<any[]>> {
    const response = await this.apiRequest<any>('/inventory/items?limit=500');
    return { success: true, data: this.extractArray(response) };
  }

  // ==================== CATÁLOGO DE PRODUCTOS (ERPNEXT ITEM) ====================

  async getItemsMeta(): Promise<
    ApiResponse<{
      item_groups: Array<{ name: string; is_group: boolean }>;
      uoms: string[];
      warehouses: Array<{ name: string; warehouse_name: string; company?: string }>;
    }>
  > {
    return this.apiRequest('/inventory/items/meta');
  }

  async getItemsCatalog(filters?: {
    search?: string;
    item_group?: string;
    include_disabled?: boolean;
    limit?: number;
  }): Promise<ApiResponse<{ data: any[]; total: number }>> {
    const params = new URLSearchParams();
    if (filters?.search) params.append('search', filters.search);
    if (filters?.item_group && filters.item_group !== 'ALL') {
      params.append('item_group', filters.item_group);
    }
    if (filters?.include_disabled) params.append('include_disabled', 'true');
    if (filters?.limit) params.append('limit', String(filters.limit));
    const q = params.toString() ? `?${params.toString()}` : '';
    return this.apiRequest(`/inventory/items${q}`);
  }

  async createCatalogItem(data: {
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
    opening_stock?: number;
    opening_warehouse?: string;
    opening_batch_expiry?: string;
  }): Promise<ApiResponse<any>> {
    return this.apiRequest('/inventory/items', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateCatalogItem(itemCode: string, data: Record<string, any>): Promise<ApiResponse<any>> {
    return this.apiRequest(`/inventory/items/${encodeURIComponent(itemCode)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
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
    }
  ): Promise<ApiResponse<any>> {
    return this.apiRequest(`/inventory/items/${encodeURIComponent(itemCode)}/adjust-stock`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }
}

export default new InventoryManagementService();
