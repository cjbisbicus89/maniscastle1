// Purchase Management Service - ERP Frutos Secos
// API integration with BFF for Purchase Order, Purchase Receipt, Quality Inspection, Batch, Stock Entry

import {
  ApiResponse,
  PaginatedResponse,
  PurchaseOrder,
  PurchaseOrderFormData,
  PurchaseOrderFilters,
  PurchaseReceipt,
  PurchaseReceiptFormData,
  PurchaseReceiptFilters,
  QualityInspection,
  QualityInspectionFormData,
  BulkQualityInspectionFormData,
  BulkQualityInspectionResponse,
  QualityInspectionFilters,
  QualityInspectionPrepData,
  Batch,
  BatchFormData,
  BatchFromQualityInspection,
  BatchFilters,
  StockEntry,
  StockEntryFormData,
  StockEntryFilters
} from '../types/purchase.types';
import { fetchClient } from '@/lib/api/fetch-client';

class PurchaseManagementService {
  // Generic API request handler
  private async apiRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const response = await fetchClient<T>(endpoint, options);

    // El BFF devuelve { data: [...], total: N } para listados
    // fetchClient ya devuelve { success: true, data: ..., total: ... }
    if (Array.isArray(response.data)) {
      return {
        success: true,
        data: { data: response.data, total: response.total ?? response.data.length } as T,
      };
    }

    return response;
  }

  /**
   * Obtener detalle de un ítem
   */
  async getItem(itemCode: string): Promise<ApiResponse<any>> {
    return this.apiRequest<any>(`/api/resource/item/${encodeURIComponent(itemCode)}`);
  }

  // ==================== INCOTERMS ====================

  async getIncoterms(): Promise<ApiResponse<{ name: string }[]>> {
    return fetchClient<{ name: string }[]>('/purchases/incoterms');
  }

  // ==================== PURCHASE ORDER ====================

  async getPurchaseOrders(filters?: PurchaseOrderFilters): Promise<ApiResponse<PaginatedResponse<PurchaseOrder>>> {
    const params = new URLSearchParams();
    
    if (filters?.supplier) params.append('supplier', filters.supplier);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.docstatus !== undefined) params.append('docstatus', filters.docstatus.toString());
    if (filters?.transaction_date_from) params.append('transaction_date_from', filters.transaction_date_from);
    if (filters?.transaction_date_to) params.append('transaction_date_to', filters.transaction_date_to);
    if (filters?.search) params.append('search', filters.search);
    
    // Transformar paginación estándar a formato ERPNext
    if (filters?.page && filters?.page_size) {
      const limitStart = (filters.page - 1) * filters.page_size;
      params.append('limit_start', limitStart.toString());
      params.append('limit_page_length', filters.page_size.toString());
    }
    
    // ERPNext usa order_by y order para ordenamiento
    if (filters?.order_by) params.append('order_by', filters.order_by);
    if (filters?.order) params.append('order', filters.order);

    const endpoint = `/api/resource/purchase-order${params.toString() ? `?${params.toString()}` : ''}`;
    return this.apiRequest<PaginatedResponse<PurchaseOrder>>(endpoint);
  }

  async getPurchaseOrder(id: string): Promise<ApiResponse<PurchaseOrder>> {
    return this.apiRequest<PurchaseOrder>(`/api/resource/purchase-order/${encodeURIComponent(id)}`);
  }

  async createPurchaseOrder(data: PurchaseOrderFormData): Promise<ApiResponse<PurchaseOrder>> {
    return this.apiRequest<PurchaseOrder>('/api/resource/purchase-order', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updatePurchaseOrder(id: string, data: Partial<PurchaseOrderFormData>): Promise<ApiResponse<PurchaseOrder>> {
    return this.apiRequest<PurchaseOrder>(`/api/resource/purchase-order/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async submitPurchaseOrder(id: string): Promise<ApiResponse<PurchaseOrder>> {
    return this.apiRequest<PurchaseOrder>(`/api/resource/purchase-order/${encodeURIComponent(id)}/submit`, {
      method: 'PUT',
    });
  }

  async cancelPurchaseOrder(id: string, reason?: string): Promise<ApiResponse<PurchaseOrder>> {
    return this.apiRequest<PurchaseOrder>(`/api/resource/purchase-order/${encodeURIComponent(id)}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({ reason: reason || 'Anulación solicitada desde el módulo de compras' }),
    });
  }

  async deletePurchaseOrder(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/api/resource/purchase-order/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // ==================== PURCHASE RECEIPT ====================

  async getPurchaseReceipts(filters?: PurchaseReceiptFilters): Promise<ApiResponse<PaginatedResponse<PurchaseReceipt>>> {
    const params = new URLSearchParams();
    
    if (filters?.supplier) params.append('supplier', filters.supplier);
    if (filters?.status) params.append('status', filters.status);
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

    const endpoint = `/api/resource/purchase-receipt${params.toString() ? `?${params.toString()}` : ''}`;
    return this.apiRequest<PaginatedResponse<PurchaseReceipt>>(endpoint);
  }

  async getPurchaseReceipt(id: string): Promise<ApiResponse<PurchaseReceipt>> {
    return this.apiRequest<PurchaseReceipt>(`/api/resource/purchase-receipt/${encodeURIComponent(id)}`);
  }

  async createPurchaseReceipt(data: PurchaseReceiptFormData): Promise<ApiResponse<PurchaseReceipt>> {
    return this.apiRequest<PurchaseReceipt>('/purchases/receipts', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updatePurchaseReceipt(id: string, data: Partial<PurchaseReceiptFormData>): Promise<ApiResponse<PurchaseReceipt>> {
    return this.apiRequest<PurchaseReceipt>(`/api/resource/purchase-receipt/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async submitPurchaseReceipt(id: string): Promise<ApiResponse<PurchaseReceipt>> {
    return this.apiRequest<PurchaseReceipt>(`/api/resource/purchase-receipt/${encodeURIComponent(id)}/submit`, {
      method: 'PUT',
    });
  }

  async cancelPurchaseReceipt(id: string, reason?: string): Promise<ApiResponse<PurchaseReceipt>> {
    return this.apiRequest<PurchaseReceipt>(`/api/resource/purchase-receipt/${encodeURIComponent(id)}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({ reason: reason || 'Anulación solicitada desde el módulo de recepciones' }),
    });
  }

  async deletePurchaseReceipt(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/api/resource/purchase-receipt/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // ==================== QUALITY INSPECTION ====================

  async getQualityInspections(filters?: QualityInspectionFilters): Promise<ApiResponse<PaginatedResponse<QualityInspection>>> {
    const params = new URLSearchParams();
    
    if (filters?.inspection_type) params.append('inspection_type', filters.inspection_type);
    if (filters?.reference_type) params.append('reference_type', filters.reference_type);
    if (filters?.item_code) params.append('item_code', filters.item_code);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.docstatus !== undefined) params.append('docstatus', filters.docstatus.toString());
    if (filters?.report_date_from) params.append('report_date_from', filters.report_date_from);
    if (filters?.report_date_to) params.append('report_date_to', filters.report_date_to);
    if (filters?.search) params.append('search', filters.search);
    
    // Transformar paginación estándar a formato ERPNext
    if (filters?.page && filters?.page_size) {
      const limitStart = (filters.page - 1) * filters.page_size;
      params.append('limit_start', limitStart.toString());
      params.append('limit_page_length', filters.page_size.toString());
    }
    
    if (filters?.order_by) params.append('order_by', filters.order_by);
    if (filters?.order) params.append('order', filters.order);

    const endpoint = `/api/resource/quality-inspection${params.toString() ? `?${params.toString()}` : ''}`;
    return this.apiRequest<PaginatedResponse<QualityInspection>>(endpoint);
  }

  async getQualityInspection(id: string): Promise<ApiResponse<QualityInspection>> {
    return this.apiRequest<QualityInspection>(`/api/resource/quality-inspection/${encodeURIComponent(id)}`);
  }

  async createQualityInspection(data: QualityInspectionFormData): Promise<ApiResponse<QualityInspection>> {
    return this.apiRequest<QualityInspection>('/api/resource/quality-inspection', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async createBulkQualityInspections(data: BulkQualityInspectionFormData): Promise<ApiResponse<BulkQualityInspectionResponse>> {
    return this.apiRequest<BulkQualityInspectionResponse>('/purchases/bulk-quality-inspections', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateQualityInspection(id: string, data: Partial<QualityInspectionFormData>): Promise<ApiResponse<QualityInspection>> {
    return this.apiRequest<QualityInspection>(`/api/resource/quality-inspection/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async submitQualityInspection(id: string): Promise<ApiResponse<QualityInspection>> {
    return this.apiRequest<QualityInspection>(`/api/resource/quality-inspection/${encodeURIComponent(id)}/submit`, {
      method: 'PUT',
    });
  }

  async cancelQualityInspection(id: string, reason?: string): Promise<ApiResponse<QualityInspection>> {
    return this.apiRequest<QualityInspection>(`/api/resource/quality-inspection/${encodeURIComponent(id)}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({ reason: reason || 'Anulación solicitada desde Control de Calidad MP' }),
    });
  }

  async deleteQualityInspection(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/api/resource/quality-inspection/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // ==================== BATCH ====================

  async getBatches(filters?: BatchFilters): Promise<ApiResponse<PaginatedResponse<Batch>>> {
    const params = new URLSearchParams();
    
    if (filters?.item) params.append('item', filters.item);
    if (filters?.supplier) params.append('supplier', filters.supplier);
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

    const endpoint = `/api/resource/batch${params.toString() ? `?${params.toString()}` : ''}`;
    return this.apiRequest<PaginatedResponse<Batch>>(endpoint);
  }

  async getBatch(id: string): Promise<ApiResponse<Batch>> {
    return this.apiRequest<Batch>(`/api/resource/batch/${encodeURIComponent(id)}`);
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
      body: JSON.stringify({ reason: reason || 'Anulación solicitada desde Lotes MP' }),
    });
  }

  async deleteBatch(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/api/resource/batch/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // ==================== STOCK ENTRY ====================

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

    const endpoint = `/api/resource/stock-entry${params.toString() ? `?${params.toString()}` : ''}`;
    return this.apiRequest<PaginatedResponse<StockEntry>>(endpoint);
  }

  async getStockEntry(id: string): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/api/resource/stock-entry/${id}`);
  }

  async createStockEntry(data: StockEntryFormData): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>('/api/resource/stock-entry', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateStockEntry(id: string, data: Partial<StockEntryFormData>): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/api/resource/stock-entry/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async submitStockEntry(id: string): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/api/resource/stock-entry/${id}/submit`, {
      method: 'PUT',
    });
  }

  async cancelStockEntry(id: string): Promise<ApiResponse<StockEntry>> {
    return this.apiRequest<StockEntry>(`/api/resource/stock-entry/${id}/cancel`, {
      method: 'PUT',
    });
  }

  async deleteStockEntry(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/api/resource/stock-entry/${id}`, {
      method: 'DELETE',
    });
  }

  // ==================== GUIDED FLOW - PRE-POPULATION ====================

  /**
   * Preparar datos para crear Purchase Receipt desde Purchase Order
   */
  async preparePurchaseReceiptFromOrder(poId: string): Promise<ApiResponse<any>> {
    return this.apiRequest(`/purchases/orders/${poId}/prepare-receipt`);
  }

  /**
   * Preparar datos para crear Quality Inspection desde Purchase Receipt
   */
  async prepareQualityInspectionFromReceipt(prId: string): Promise<ApiResponse<QualityInspectionPrepData>> {
    return this.apiRequest<QualityInspectionPrepData>(`/purchases/receipts/${prId}/prepare-quality-inspection`);
  }

  /**
   * Preparar datos para crear Batch desde Quality Inspection
   */
  async prepareBatchFromQualityInspection(qiId: string): Promise<ApiResponse<BatchFromQualityInspection>> {
    return this.apiRequest<BatchFromQualityInspection>(`/purchases/quality-inspections/${qiId}/prepare-batch`);
  }

  /**
   * Asignar un lote a un ítem específico en una Recepción de Compra
   */
  async assignBatchToReceipt(prId: string, itemCode: string, batchNo: string): Promise<ApiResponse<any>> {
    return this.apiRequest<any>(`/purchases/receipts/${prId}/assign-batch`, {
      method: 'POST',
      body: JSON.stringify({ item_code: itemCode, batch_no: batchNo }),
    });
  }

  /**
   * Preparar datos para crear Stock Entry desde Batch
   */
  async prepareStockEntryFromBatch(batchId: string): Promise<ApiResponse<any>> {
    return this.apiRequest(`/purchases/batches/${batchId}/prepare-stock-entry`);
  }
}

export default new PurchaseManagementService();
