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

  private buildQuery(
    fields: string[],
    filters?: Array<[string, string, unknown]>,
    limit = 200,
    orderBy?: string,
  ): string {
    const params = new URLSearchParams();
    params.set('limit_page_length', String(limit));
    params.set('fields', JSON.stringify(fields));
    if (filters && filters.length > 0) {
      params.set('filters', JSON.stringify(filters));
    }
    if (orderBy) {
      params.set('order_by', orderBy);
    }
    return `?${params.toString()}`;
  }

  // ==================== SUPPLIERS ====================

  async getSuppliers(): Promise<ApiResponse<{ data: Array<{ name: string; supplier_name: string }> }>> {
    const query = this.buildQuery(
      ['name', 'supplier_name'],
      [['disabled', '=', 0]],
      200,
      'supplier_name asc',
    );
    return this.apiRequest<{ data: Array<{ name: string; supplier_name: string }> }>(
      `/api/resource/Supplier${query}`,
    );
  }

  // ==================== ITEMS ====================

  async getItems(filters?: { item_group?: string }): Promise<ApiResponse<{ data: Array<{ name: string; item_code: string; item_name: string; item_group: string }> }>> {
    const filterArr: Array<[string, string, unknown]> = [['disabled', '=', 0]];
    if (filters?.item_group) {
      filterArr.push(['item_group', '=', filters.item_group]);
    }
    const query = this.buildQuery(
      ['name', 'item_code', 'item_name', 'item_group'],
      filterArr,
      200,
      'item_name asc',
    );
    return this.apiRequest<{ data: Array<{ name: string; item_code: string; item_name: string; item_group: string }> }>(
      `/api/resource/Item${query}`,
    );
  }

  // ==================== WAREHOUSES ====================

  async getWarehouses(): Promise<ApiResponse<{ data: Array<{ name: string; warehouse_name: string }> }>> {
    const query = this.buildQuery(
      ['name', 'warehouse_name'],
      [
        ['is_group', '=', 0],
        ['disabled', '=', 0],
      ],
      200,
      'warehouse_name asc',
    );
    return this.apiRequest<{ data: Array<{ name: string; warehouse_name: string }> }>(
      `/api/resource/Warehouse${query}`,
    );
  }

  // ==================== COMPANIES ====================

  async getCompanies(): Promise<ApiResponse<{ data: Array<{ name: string; company_name: string }> }>> {
    const query = this.buildQuery(['name', 'company_name'], undefined, 50, 'company_name asc');
    return this.apiRequest<{ data: Array<{ name: string; company_name: string }> }>(
      `/api/resource/Company${query}`,
    );
  }

  // ==================== PURCHASE ORDERS ====================

  async getPurchaseOrders(): Promise<ApiResponse<{ data: Array<{ name: string; supplier_name: string; status?: string }> }>> {
    const query = this.buildQuery(
      ['name', 'supplier_name', 'status'],
      [
        ['docstatus', '=', 1],
        ['status', 'not in', ['Cancelled', 'Closed']],
      ],
      200,
      'creation desc',
    );
    return this.apiRequest<{ data: Array<{ name: string; supplier_name: string; status?: string }> }>(
      `/api/resource/Purchase%20Order${query}`,
    );
  }

  // ==================== PURCHASE RECEIPTS ====================

  async getPurchaseReceipts(): Promise<ApiResponse<{ data: Array<{ name: string; supplier_name: string; status?: string }> }>> {
    const query = this.buildQuery(
      ['name', 'supplier_name', 'status'],
      [['docstatus', '!=', 2]],
      200,
      'creation desc',
    );
    return this.apiRequest<{ data: Array<{ name: string; supplier_name: string; status?: string }> }>(
      `/api/resource/Purchase%20Receipt${query}`,
    );
  }

  // ==================== QUALITY INSPECTION TEMPLATES ====================

  async getQualityInspectionTemplates(): Promise<ApiResponse<{ data: Array<{ name: string; quality_inspection_template_name?: string }> }>> {
    const query = this.buildQuery(['name'], undefined, 100, 'name asc');
    return this.apiRequest<{ data: Array<{ name: string; quality_inspection_template_name?: string }> }>(
      `/api/resource/Quality%20Inspection%20Template${query}`,
    );
  }

  // ==================== BATCHES ====================

  async getBatches(itemCode?: string): Promise<ApiResponse<{ data: Array<{ name: string; batch_id: string; item: string; batch_qty?: number; expiry_date?: string }> }>> {
    const filterArr: Array<[string, string, unknown]> = [['disabled', '=', 0]];
    if (itemCode && itemCode.trim()) {
      filterArr.push(['item', '=', itemCode.trim()]);
    }
    const query = this.buildQuery(
      ['name', 'batch_id', 'item', 'batch_qty', 'expiry_date'],
      filterArr,
      200,
      'creation desc',
    );
    return this.apiRequest<{ data: Array<{ name: string; batch_id: string; item: string; batch_qty?: number; expiry_date?: string }> }>(
      `/api/resource/Batch${query}`,
    );
  }
}

export default new RelatedDataService();
