// Related Data Service - ERP Frutos Secos - Production
// Services for fetching related data for production module (items, warehouses, work orders, BOMs, etc.)

import { ApiResponse } from '../types/production.types';
import { fetchClient } from '@/lib/api/fetch-client';

class RelatedDataService {
  private async apiRequest<T>(endpoint: string): Promise<ApiResponse<T>> {
    const response = await fetchClient<any>(endpoint);

    // El BFF devuelve { data: [...] } o { data: { data: [...] } }
    if (Array.isArray(response?.data)) {
      return {
        success: true,
        data: { data: response.data } as T,
      };
    }

    if (response?.data && Array.isArray(response.data.data)) {
      return {
        success: true,
        data: response.data as T,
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

  // ==================== ITEMS ====================

  async getItems(filters?: {
    item_group?: string;
    has_batch_no?: number;
  }): Promise<
    ApiResponse<{
      data: Array<{ name: string; item_name: string; item_group?: string; has_batch_no?: number }>;
    }>
  > {
    const filterArr: Array<[string, string, unknown]> = [['disabled', '=', 0]];
    if (filters?.item_group) {
      filterArr.push(['item_group', '=', filters.item_group]);
    }
    if (typeof filters?.has_batch_no === 'number') {
      filterArr.push(['has_batch_no', '=', filters.has_batch_no]);
    }
    const query = this.buildQuery(
      ['name', 'item_name', 'item_group', 'has_batch_no'],
      filterArr,
      200,
      'item_name asc',
    );
    return this.apiRequest(`/api/resource/Item${query}`);
  }

  // ==================== WAREHOUSES ====================

  async getWarehouses(): Promise<
    ApiResponse<{ data: Array<{ name: string; warehouse_name: string }> }>
  > {
    const query = this.buildQuery(
      ['name', 'warehouse_name'],
      [
        ['is_group', '=', 0],
        ['disabled', '=', 0],
      ],
      200,
      'warehouse_name asc',
    );
    return this.apiRequest(`/api/resource/Warehouse${query}`);
  }

  // ==================== COMPANIES ====================

  async getCompanies(): Promise<
    ApiResponse<{ data: Array<{ name: string; company_name: string }> }>
  > {
    const query = this.buildQuery(['name', 'company_name'], undefined, 50);
    return this.apiRequest(`/api/resource/Company${query}`);
  }

  // ==================== WORK ORDERS ====================

  async getWorkOrders(): Promise<
    ApiResponse<{
      data: Array<{ name: string; production_item: string; item_name?: string; status: string; bom_no?: string }>;
    }>
  > {
    const query = this.buildQuery(
      ['name', 'production_item', 'item_name', 'status', 'bom_no'],
      [
        ['docstatus', '=', 1],
        ['status', 'not in', ['Completed', 'Stopped', 'Cancelled']],
      ],
      100,
      'creation desc',
    );
    return this.apiRequest(`/api/resource/Work%20Order${query}`);
  }

  // ==================== BOMs ====================

  async getBOMs(): Promise<
    ApiResponse<{ data: Array<{ name: string; item: string; item_name: string; is_default?: number }> }>
  > {
    const query = this.buildQuery(
      ['name', 'item', 'item_name', 'is_default'],
      [
        ['docstatus', '=', 1],
        ['is_active', '=', 1],
      ],
      100,
      'is_default desc, creation desc',
    );
    return this.apiRequest(`/api/resource/BOM${query}`);
  }

  // ==================== WORKSTATIONS ====================

  async getWorkstations(): Promise<
    ApiResponse<{ data: Array<{ name: string; workstation_name: string }> }>
  > {
    const query = this.buildQuery(['name', 'workstation_name'], undefined, 100);
    return this.apiRequest(`/api/resource/Workstation${query}`);
  }

  // ==================== OPERATIONS ====================

  async getOperations(): Promise<
    ApiResponse<{ data: Array<{ name: string; operation_name?: string }> }>
  > {
    const query = this.buildQuery(['name'], undefined, 100);
    return this.apiRequest(`/api/resource/Operation${query}`);
  }

  // ==================== EMPLOYEES ====================

  async getEmployees(): Promise<
    ApiResponse<{ data: Array<{ name: string; employee_name: string }> }>
  > {
    const query = this.buildQuery(
      ['name', 'employee_name'],
      [['status', '=', 'Active']],
      100,
      'employee_name asc',
    );
    return this.apiRequest(`/api/resource/Employee${query}`);
  }

  // ==================== QUALITY INSPECTION TEMPLATES ====================

  async getQualityInspectionTemplates(): Promise<
    ApiResponse<{ data: Array<{ name: string; quality_inspection_template_name?: string }> }>
  > {
    const query = this.buildQuery(['name'], undefined, 100);
    return this.apiRequest(`/api/resource/Quality%20Inspection%20Template${query}`);
  }

  // ==================== BATCHES ====================

  async getBatches(filters?: {
    item?: string;
  }): Promise<
    ApiResponse<{
      data: Array<{ name: string; batch_id?: string; item: string; item_name?: string; batch_qty?: number }>;
    }>
  > {
    const filterArr: Array<[string, string, unknown]> = [['disabled', '=', 0]];
    if (filters?.item) {
      filterArr.push(['item', '=', filters.item]);
    }
    const query = this.buildQuery(
      ['name', 'batch_id', 'item', 'item_name', 'batch_qty'],
      filterArr,
      200,
      'creation desc',
    );
    return this.apiRequest(`/api/resource/Batch${query}`);
  }

  // ==================== REFERENCE DOCUMENTS (QUALITY PT) ====================

  async getReferenceDocuments(
    referenceType: string,
  ): Promise<ApiResponse<{ data: Array<Record<string, any>> }>> {
    if (referenceType === 'Job Card') {
      const query = this.buildQuery(
        ['name', 'work_order', 'operation', 'status'],
        [['docstatus', '!=', 2]],
        100,
        'creation desc',
      );
      return this.apiRequest(`/api/resource/Job%20Card${query}`);
    }
    if (referenceType === 'Delivery Note') {
      const query = this.buildQuery(
        ['name', 'customer_name', 'posting_date'],
        [['docstatus', '!=', 2]],
        100,
        'creation desc',
      );
      return this.apiRequest(`/api/resource/Delivery%20Note${query}`);
    }
    // Default: Stock Entry (priorizando Fabricación / Transferencias activas)
    const query = this.buildQuery(
      ['name', 'stock_entry_type', 'posting_date', 'work_order'],
      [['docstatus', '!=', 2]],
      100,
      'creation desc',
    );
    return this.apiRequest(`/api/resource/Stock%20Entry${query}`);
  }

  // ==================== UOMs ====================

  async getUOMs(): Promise<
    ApiResponse<{ data: Array<{ name: string; uom_name: string; must_be_whole_number: number }> }>
  > {
    const query = this.buildQuery(
      ['name', 'uom_name', 'must_be_whole_number'],
      [['enabled', '=', 1]],
      200,
      'name asc',
    );
    return this.apiRequest(`/api/resource/UOM${query}`);
  }

  // ==================== CURRENCIES ====================

  async getCurrencies(): Promise<
    ApiResponse<{ data: Array<{ name: string; currency_name?: string; symbol?: string }> }>
  > {
    const query = this.buildQuery(
      ['name', 'currency_name', 'symbol'],
      [['enabled', '=', 1]],
      50,
      'name asc',
    );
    return this.apiRequest(`/api/resource/Currency${query}`);
  }
}

export default new RelatedDataService();
