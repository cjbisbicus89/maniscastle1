// Related Data Service - ERP Frutos Secos
// Services for fetching related data (suppliers, items, warehouses, etc.)

import { ApiResponse } from '../types/purchase.types';
import { fetchClient } from '@/lib/api/fetch-client';

class RelatedDataService {
  private async apiRequest<T>(endpoint: string): Promise<ApiResponse<T>> {
    const response = await fetchClient<T>(endpoint);

    // El BFF devuelve { data: [...] } directamente para listados
    if (Array.isArray(response.data)) {
      return {
        success: true,
        data: { data: response.data } as T,
      };
    }

    return response;
  }

  // ==================== SUPPLIERS ====================

  async getSuppliers(): Promise<ApiResponse<{ data: Array<{ name: string; supplier_name: string }> }>> {
    return this.apiRequest<{ data: Array<{ name: string; supplier_name: string }> }>('/api/resource/Supplier');
  }

  // ==================== ITEMS ====================

  async getItems(filters?: { item_group?: string }): Promise<ApiResponse<{ data: Array<{ name: string; item_code: string; item_name: string; item_group: string }> }>> {
    const filterParams = filters ? `filters=${JSON.stringify([["item_group", "=", filters.item_group]])}&` : '';
    const params = `?${filterParams}limit_page_length=200`;
    return this.apiRequest<{ data: Array<{ name: string; item_code: string; item_name: string; item_group: string }> }>(`/api/resource/Item${params}`);
  }

  // ==================== WAREHOUSES ====================

  async getWarehouses(): Promise<ApiResponse<{ data: Array<{ name: string; warehouse_name: string }> }>> {
    return this.apiRequest<{ data: Array<{ name: string; warehouse_name: string }> }>('/api/resource/Warehouse');
  }

  // ==================== COMPANIES ====================

  async getCompanies(): Promise<ApiResponse<{ data: Array<{ name: string; company_name: string }> }>> {
    return this.apiRequest<{ data: Array<{ name: string; company_name: string }> }>('/api/resource/Company');
  }

  // ==================== PURCHASE ORDERS ====================

  async getPurchaseOrders(): Promise<ApiResponse<{ data: Array<{ name: string; supplier_name: string }> }>> {
    return this.apiRequest<{ data: Array<{ name: string; supplier_name: string }> }>('/api/resource/Purchase Order');
  }

  // ==================== PURCHASE RECEIPTS ====================

  async getPurchaseReceipts(): Promise<ApiResponse<{ data: Array<{ name: string; supplier_name: string }> }>> {
    return this.apiRequest<{ data: Array<{ name: string; supplier_name: string }> }>('/api/resource/Purchase Receipt');
  }

  // ==================== QUALITY INSPECTION TEMPLATES ====================

  async getQualityInspectionTemplates(): Promise<ApiResponse<{ data: Array<{ name: string; template_name: string }> }>> {
    return this.apiRequest<{ data: Array<{ name: string; template_name: string }> }>('/api/resource/Quality Inspection Template');
  }

  // ==================== BATCHES ====================

  async getBatches(itemCode?: string): Promise<ApiResponse<{ data: Array<{ name: string; batch_id: string; item: string; batch_qty?: number; expiry_date?: string }> }>> {
    const query = new URLSearchParams({ limit_page_length: '200' });
    if (itemCode && itemCode.trim()) {
      query.set('filters', JSON.stringify([['item', '=', itemCode.trim()]]));
    }
    return this.apiRequest<{ data: Array<{ name: string; batch_id: string; item: string; batch_qty?: number; expiry_date?: string }> }>(
      `/api/resource/Batch?${query.toString()}`,
    );
  }
}

export default new RelatedDataService();
