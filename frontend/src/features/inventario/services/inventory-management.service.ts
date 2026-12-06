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
    return this.apiRequest<StockEntry>(`/inventory/movimientos/${id}/revisar`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async executeDespacho(id: string): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/inventory/movimientos/${id}/despachar`, {
      method: 'PUT',
    });
  }

  async confirmRecepcion(id: string, data: { vendedor_name: string }): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/inventory/movimientos/${id}/recibir`, {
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
    const response = await this.apiRequest<PaginatedResponse<StockEntry>>(endpoint);
    
    // Mapear docstatus a status
    if (response.data?.data) {
      response.data.data = response.data.data.map((item: any) => ({
        ...item,
        status: item.docstatus === 0 ? 'Draft' : item.docstatus === 1 ? 'Submitted' : item.docstatus === 2 ? 'Cancelled' : 'Draft'
      }));
    }
    
    return response;
  }

  async getStockEntry(id: string): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/inventory/stock-entries/${id}`);
  }

  async createStockEntry(data: StockEntryFormData): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>('/inventory/stock-entries', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateStockEntry(id: string, data: Partial<StockEntryFormData>): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/inventory/stock-entries/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async submitStockEntry(id: string): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/inventory/stock-entries/${id}/submit`, {
      method: 'PUT',
    });
  }

  async verifyStockEntry(id: string, vendedor_name: string): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/inventory/stock-entries/${id}/verify`, {
      method: 'PUT',
      body: JSON.stringify({ vendedor_name }),
    });
  }

  async cancelStockEntry(id: string): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/inventory/stock-entries/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ docstatus: 2 }),
    });
  }

  async deleteStockEntry(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/inventory/stock-entries/${id}`, {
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
    const response = await this.apiRequest<PaginatedResponse<Batch>>(endpoint);
    
    // Mapear docstatus a status
    if (response.data?.data) {
      response.data.data = response.data.data.map((item: any) => ({
        ...item,
        status: item.docstatus === 0 ? 'Draft' : item.docstatus === 1 ? 'Submitted' : item.docstatus === 2 ? 'Cancelled' : 'Draft'
      }));
    }
    
    return response;
  }

  async getBatch(id: string): Promise<ApiResponse<Batch>> {
    return this.apiRequest<Batch>(`/inventory/batches/${id}`);
  }

  async createBatch(data: BatchFormData): Promise<ApiResponse<Batch>> {
    return this.apiRequest<Batch>('/inventory/batches', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateBatch(id: string, data: BatchFormData): Promise<ApiResponse<Batch>> {
    const response = await this.apiRequest<Batch>(`/inventory/batches/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return response;
  }

  async submitBatch(id: string): Promise<ApiResponse<Batch>> {
    return this.apiRequest<Batch>(`/inventory/batches/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ docstatus: 1 }),
    });
  }

  async cancelBatch(id: string): Promise<ApiResponse<Batch>> {
    return this.apiRequest<Batch>(`/inventory/batches/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ docstatus: 2 }),
    });
  }

  async deleteBatch(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/inventory/batches/${id}`, {
      method: 'DELETE',
    });
  }

  // ==================== PORTAL B2B (MÓDULOS) ====================

  async getModules(): Promise<ApiResponse<any[]>> {
    return this.apiRequest<any[]>('/inventory/modules');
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

  async getCustomers(): Promise<ApiResponse<any[]>> {
    const response = await this.apiRequest<any>('/api/resource/customer');
    // ERPNext devuelve { data: [...] }, extraemos el array
    return {
      success: true,
      data: response.data?.data || []
    };
  }

  async getWarehouses(): Promise<ApiResponse<any[]>> {
    const response = await this.apiRequest<any>('/api/resource/warehouse');
    // ERPNext devuelve { data: [...] }, extraemos el array
    return {
      success: true,
      data: response.data?.data || []
    };
  }

  async getUsers(): Promise<ApiResponse<any[]>> {
    const response = await this.apiRequest<any>('/api/resource/user');
    // ERPNext devuelve { data: [...] }, extraemos el array
    return {
      success: true,
      data: response.data?.data || []
    };
  }

  async getItems(): Promise<ApiResponse<any[]>> {
    const response = await this.apiRequest<any>('/api/resource/item');
    // ERPNext devuelve { data: [...] }, extraemos el array
    return {
      success: true,
      data: response.data?.data || []
    };
  }
}

export default new InventoryManagementService();
