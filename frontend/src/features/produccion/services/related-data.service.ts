// Related Data Service - ERP Frutos Secos - Production
// Services for fetching related data for production module (items, warehouses, work orders, BOMs, etc.)

import { ApiResponse } from '../types/production.types';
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

  // ==================== ITEMS ====================

  async getItems(filters?: { item_group?: string }): Promise<ApiResponse<{ data: Array<{ name: string; item_name: string; item_group: string }> }>> {
    const params = filters ? `?filters=${JSON.stringify([["item_group", "=", filters.item_group]])}` : '';
    return this.apiRequest<{ data: Array<{ name: string; item_name: string; item_group: string }> }>(`/api/resource/item${params}`);
  }

  // ==================== WAREHOUSES ====================

  async getWarehouses(): Promise<ApiResponse<{ data: Array<{ name: string; warehouse_name: string }> }>> {
    return this.apiRequest<{ data: Array<{ name: string; warehouse_name: string }> }>('/api/resource/warehouse');
  }

  // ==================== COMPANIES ====================

  async getCompanies(): Promise<ApiResponse<{ data: Array<{ name: string; company_name: string }> }>> {
    return this.apiRequest<{ data: Array<{ name: string; company_name: string }> }>('/api/resource/company');
  }

  // ==================== WORK ORDERS ====================

  async getWorkOrders(): Promise<ApiResponse<{ data: Array<{ name: string; production_item: string; status: string }> }>> {
    return this.apiRequest<{ data: Array<{ name: string; production_item: string; status: string }> }>('/api/resource/work-order');
  }

  // ==================== BOMs ====================

  async getBOMs(): Promise<ApiResponse<{ data: Array<{ name: string; item: string; item_name: string }> }>> {
    return this.apiRequest<{ data: Array<{ name: string; item: string; item_name: string }> }>('/api/resource/bom');
  }

  // ==================== WORKSTATIONS ====================

  async getWorkstations(): Promise<ApiResponse<{ data: Array<{ name: string; workstation_name: string }> }>> {
    return this.apiRequest<{ data: Array<{ name: string; workstation_name: string }> }>('/api/resource/workstation');
  }

  // ==================== OPERATIONS ====================

  async getOperations(): Promise<ApiResponse<{ data: Array<{ name: string; operation_name: string }> }>> {
    return this.apiRequest<{ data: Array<{ name: string; operation_name: string }> }>('/api/resource/operation');
  }

  // ==================== EMPLOYEES ====================

  async getEmployees(): Promise<ApiResponse<{ data: Array<{ name: string; employee_name: string }> }>> {
    return this.apiRequest<{ data: Array<{ name: string; employee_name: string }> }>('/api/resource/employee');
  }

  // ==================== QUALITY INSPECTION TEMPLATES ====================

  async getQualityInspectionTemplates(): Promise<ApiResponse<{ data: Array<{ name: string; template_name: string }> }>> {
    return this.apiRequest<{ data: Array<{ name: string; template_name: string }> }>('/api/resource/quality-inspection-template');
  }

  // ==================== BATCHES ====================

  async getBatches(filters?: { item?: string }): Promise<ApiResponse<{ data: Array<{ name: string; batch_id: string; item: string; item_name: string }> }>> {
    const params = filters ? `?filters=${JSON.stringify([["item", "=", filters.item]])}` : '';
    return this.apiRequest<{ data: Array<{ name: string; batch_id: string; item: string; item_name: string }> }>(`/api/resource/batch${params}`);
  }

  // ==================== UOMs ====================

  async getUOMs(): Promise<ApiResponse<{ data: Array<{ name: string; uom_name: string; must_be_whole_number: number }> }>> {
    return this.apiRequest<{ data: Array<{ name: string; uom_name: string; must_be_whole_number: number }> }>('/api/resource/uom?limit_page_length=500&fields=["name","uom_name","must_be_whole_number"]');
  }
}

export default new RelatedDataService();
