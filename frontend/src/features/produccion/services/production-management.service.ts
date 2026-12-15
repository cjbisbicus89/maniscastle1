// Production Management Service - ERP Frutos Secos
// API integration with BFF for BOM, Work Order, Job Card, Workstation, Quality Inspection PT, Batch PT, Stock Entry Manufacture

import {
  ApiResponse,
  PaginatedResponse,
  BOM,
  BOMFormData,
  BOMFilters,
  WorkOrder,
  WorkOrderFormData,
  WorkOrderFilters,
  JobCard,
  JobCardFormData,
  JobCardFilters,
  Workstation,
  WorkstationFormData,
  WorkstationFilters,
  QualityInspectionPT,
  QualityInspectionPTFormData,
  QualityInspectionPTFilters,
  QualityInspectionTemplate,
  QualityInspectionTemplateFormData,
  QualityInspectionTemplateFilters,
  BatchPT,
  BatchPTFormData,
  BatchPTFilters,
  StockEntryManufacture,
  StockEntryManufactureFormData,
  StockEntryManufactureFilters,
  BatchQtyRequest,
  BatchQtyResponse
} from '../types/production.types';
import { fetchClient } from '@/lib/api/fetch-client';

class ProductionManagementService {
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

  // ==================== BOM ====================

  async getBOMs(filters?: BOMFilters): Promise<ApiResponse<PaginatedResponse<BOM>>> {
    const params = new URLSearchParams();
    
    if (filters?.item) params.append('item', filters.item);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.docstatus !== undefined) params.append('docstatus', filters.docstatus.toString());
    if (filters?.search) params.append('search', filters.search);
    
    // Transformar paginación estándar a formato ERPNext
    if (filters?.page && filters?.page_size) {
      const limitStart = (filters.page - 1) * filters.page_size;
      params.append('limit_start', limitStart.toString());
      params.append('limit_page_length', filters.page_size.toString());
    }
    
    if (filters?.order_by) params.append('order_by', filters.order_by);
    if (filters?.order) params.append('order', filters.order);

    const endpoint = `/api/resource/bom${params.toString() ? `?${params.toString()}` : ''}`;
    return this.apiRequest<PaginatedResponse<BOM>>(endpoint);
  }

  async getBOM(id: string): Promise<ApiResponse<BOM>> {
    return this.apiRequest<BOM>(`/api/resource/bom/${encodeURIComponent(id)}`);
  }

  async createBOM(data: BOMFormData): Promise<ApiResponse<BOM>> {
    return this.apiRequest<BOM>('/api/resource/bom', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateBOM(id: string, data: Partial<BOMFormData>): Promise<ApiResponse<BOM>> {
    return this.apiRequest<BOM>(`/api/resource/bom/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async submitBOM(id: string): Promise<ApiResponse<BOM>> {
    return this.apiRequest<BOM>(`/api/resource/bom/${encodeURIComponent(id)}/submit`, {
      method: 'PUT',
    });
  }

  async cancelBOM(id: string, reason?: string): Promise<ApiResponse<BOM>> {
    return this.apiRequest<BOM>(`/api/resource/bom/${encodeURIComponent(id)}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({ reason: reason || 'Anulación solicitada desde Recetas (BOM)' }),
    });
  }

  async deleteBOM(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/api/resource/bom/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // ==================== WORK ORDER ====================

  async getWorkOrders(filters?: WorkOrderFilters): Promise<ApiResponse<PaginatedResponse<WorkOrder>>> {
    const params = new URLSearchParams();
    
    if (filters?.production_item) params.append('production_item', filters.production_item);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.docstatus !== undefined) params.append('docstatus', filters.docstatus.toString());
    if (filters?.planned_start_date_from) params.append('planned_start_date_from', filters.planned_start_date_from);
    if (filters?.planned_start_date_to) params.append('planned_start_date_to', filters.planned_start_date_to);
    if (filters?.search) params.append('search', filters.search);
    
    // Transformar paginación estándar a formato ERPNext
    if (filters?.page && filters?.page_size) {
      const limitStart = (filters.page - 1) * filters.page_size;
      params.append('limit_start', limitStart.toString());
      params.append('limit_page_length', filters.page_size.toString());
    }
    
    if (filters?.order_by) params.append('order_by', filters.order_by);
    if (filters?.order) params.append('order', filters.order);

    const endpoint = `/api/resource/work-order${params.toString() ? `?${params.toString()}` : ''}`;
    return this.apiRequest<PaginatedResponse<WorkOrder>>(endpoint);
  }

  async getWorkOrder(id: string): Promise<ApiResponse<WorkOrder>> {
    return this.apiRequest<WorkOrder>(`/api/resource/work-order/${encodeURIComponent(id)}`);
  }

  async createWorkOrder(data: WorkOrderFormData): Promise<ApiResponse<WorkOrder>> {
    return this.apiRequest<WorkOrder>('/api/resource/work-order', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateWorkOrder(id: string, data: Partial<WorkOrderFormData>): Promise<ApiResponse<WorkOrder>> {
    return this.apiRequest<WorkOrder>(`/api/resource/work-order/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async submitWorkOrder(id: string): Promise<ApiResponse<WorkOrder>> {
    return this.apiRequest<WorkOrder>(`/api/resource/work-order/${encodeURIComponent(id)}/submit`, {
      method: 'PUT',
    });
  }

  async cancelWorkOrder(id: string, reason?: string): Promise<ApiResponse<WorkOrder>> {
    return this.apiRequest<WorkOrder>(`/api/resource/work-order/${encodeURIComponent(id)}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({ reason: reason || 'Anulación solicitada desde Órdenes de Fabricación' }),
    });
  }

  async deleteWorkOrder(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/api/resource/work-order/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // ==================== JOB CARD ====================

  async getJobCards(filters?: JobCardFilters): Promise<ApiResponse<PaginatedResponse<JobCard>>> {
    const params = new URLSearchParams();
    
    if (filters?.work_order) params.append('work_order', filters.work_order);
    if (filters?.operation) params.append('operation', filters.operation);
    if (filters?.workstation) params.append('workstation', filters.workstation);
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

    const endpoint = `/api/resource/job-card${params.toString() ? `?${params.toString()}` : ''}`;
    return this.apiRequest<PaginatedResponse<JobCard>>(endpoint);
  }

  async getJobCard(id: string): Promise<ApiResponse<JobCard>> {
    return this.apiRequest<JobCard>(`/api/resource/job-card/${encodeURIComponent(id)}`);
  }

  async createJobCard(data: JobCardFormData): Promise<ApiResponse<JobCard>> {
    return this.apiRequest<JobCard>('/api/resource/job-card', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateJobCard(id: string, data: Partial<JobCardFormData>): Promise<ApiResponse<JobCard>> {
    return this.apiRequest<JobCard>(`/api/resource/job-card/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async submitJobCard(id: string): Promise<ApiResponse<JobCard>> {
    return this.apiRequest<JobCard>(`/api/resource/job-card/${encodeURIComponent(id)}/submit`, {
      method: 'PUT',
    });
  }

  async cancelJobCard(id: string, reason?: string): Promise<ApiResponse<JobCard>> {
    return this.apiRequest<JobCard>(`/api/resource/job-card/${encodeURIComponent(id)}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({ reason: reason || 'Anulación solicitada desde Tarjetas de Trabajo' }),
    });
  }

  async deleteJobCard(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/api/resource/job-card/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // ==================== WORKSTATION ====================

  async getWorkstations(filters?: WorkstationFilters): Promise<ApiResponse<PaginatedResponse<Workstation>>> {
    const params = new URLSearchParams();
    
    if (filters?.workstation_type) params.append('workstation_type', filters.workstation_type);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.docstatus !== undefined) params.append('docstatus', filters.docstatus.toString());
    if (filters?.search) params.append('search', filters.search);
    
    // Transformar paginación estándar a formato ERPNext
    if (filters?.page && filters?.page_size) {
      const limitStart = (filters.page - 1) * filters.page_size;
      params.append('limit_start', limitStart.toString());
      params.append('limit_page_length', filters.page_size.toString());
    }
    
    if (filters?.order_by) params.append('order_by', filters.order_by);
    if (filters?.order) params.append('order', filters.order);

    const endpoint = `/api/resource/workstation${params.toString() ? `?${params.toString()}` : ''}`;
    return this.apiRequest<PaginatedResponse<Workstation>>(endpoint);
  }

  async getWorkstation(id: string): Promise<ApiResponse<Workstation>> {
    return this.apiRequest<Workstation>(`/api/resource/workstation/${encodeURIComponent(id)}`);
  }

  async createWorkstation(data: WorkstationFormData): Promise<ApiResponse<Workstation>> {
    return this.apiRequest<Workstation>('/api/resource/workstation', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateWorkstation(id: string, data: Partial<WorkstationFormData>): Promise<ApiResponse<Workstation>> {
    return this.apiRequest<Workstation>(`/api/resource/workstation/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteWorkstation(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/api/resource/workstation/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // ==================== QUALITY INSPECTION PT ====================

  async getQualityInspectionsPT(filters?: QualityInspectionPTFilters): Promise<ApiResponse<PaginatedResponse<QualityInspectionPT>>> {
    const params = new URLSearchParams();
    
    if (filters?.inspection_type) params.append('inspection_type', filters.inspection_type);
    if (filters?.reference_type) params.append('reference_type', filters.reference_type);
    if (filters?.item_code) params.append('item_code', filters.item_code);
    if (filters?.batch_no) params.append('batch_no', filters.batch_no);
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
    return this.apiRequest<PaginatedResponse<QualityInspectionPT>>(endpoint);
  }

  async getQualityInspectionPT(id: string): Promise<ApiResponse<QualityInspectionPT>> {
    return this.apiRequest<QualityInspectionPT>(`/api/resource/quality-inspection/${encodeURIComponent(id)}`);
  }

  async createQualityInspectionPT(data: QualityInspectionPTFormData): Promise<ApiResponse<QualityInspectionPT>> {
    return this.apiRequest<QualityInspectionPT>('/api/resource/quality-inspection', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateQualityInspectionPT(id: string, data: Partial<QualityInspectionPTFormData>): Promise<ApiResponse<QualityInspectionPT>> {
    return this.apiRequest<QualityInspectionPT>(`/api/resource/quality-inspection/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async submitQualityInspectionPT(id: string): Promise<ApiResponse<QualityInspectionPT>> {
    return this.apiRequest<QualityInspectionPT>(`/api/resource/quality-inspection/${encodeURIComponent(id)}/submit`, {
      method: 'PUT',
    });
  }

  async cancelQualityInspectionPT(id: string, reason?: string): Promise<ApiResponse<QualityInspectionPT>> {
    return this.apiRequest<QualityInspectionPT>(`/api/resource/quality-inspection/${encodeURIComponent(id)}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({ reason: reason || 'Anulación solicitada desde Control de Calidad PT' }),
    });
  }

  async deleteQualityInspectionPT(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/api/resource/quality-inspection/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // ==================== QUALITY INSPECTION TEMPLATE ====================

  async getQualityInspectionTemplates(filters?: QualityInspectionTemplateFilters): Promise<ApiResponse<PaginatedResponse<QualityInspectionTemplate>>> {
    const params = new URLSearchParams();
    
    if (filters?.item_group) params.append('item_group', filters.item_group);
    if (filters?.docstatus !== undefined) params.append('docstatus', filters.docstatus.toString());
    if (filters?.search) params.append('search', filters.search);
    
    // Transformar paginación estándar a formato ERPNext
    if (filters?.page && filters?.page_size) {
      const limitStart = (filters.page - 1) * filters.page_size;
      params.append('limit_start', limitStart.toString());
      params.append('limit_page_length', filters.page_size.toString());
    }
    
    if (filters?.order_by) params.append('order_by', filters.order_by);
    if (filters?.order) params.append('order', filters.order);

    const endpoint = `/api/resource/quality-inspection-template${params.toString() ? `?${params.toString()}` : ''}`;
    return this.apiRequest<PaginatedResponse<QualityInspectionTemplate>>(endpoint);
  }

  async getQualityInspectionTemplate(id: string): Promise<ApiResponse<QualityInspectionTemplate>> {
    return this.apiRequest<QualityInspectionTemplate>(`/api/resource/quality-inspection-template/${id}`);
  }

  async createQualityInspectionTemplate(data: QualityInspectionTemplateFormData): Promise<ApiResponse<QualityInspectionTemplate>> {
    return this.apiRequest<QualityInspectionTemplate>('/api/resource/quality-inspection-template', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateQualityInspectionTemplate(id: string, data: Partial<QualityInspectionTemplateFormData>): Promise<ApiResponse<QualityInspectionTemplate>> {
    return this.apiRequest<QualityInspectionTemplate>(`/api/resource/quality-inspection-template/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteQualityInspectionTemplate(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/api/resource/quality-inspection-template/${id}`, {
      method: 'DELETE',
    });
  }

  // ==================== BATCH PT ====================

  async getBatchesPT(filters?: BatchPTFilters): Promise<ApiResponse<PaginatedResponse<BatchPT>>> {
    const params = new URLSearchParams();
    
    if (filters?.item) params.append('item', filters.item);
    if (filters?.supplier) params.append('supplier', filters.supplier);
    if (filters?.reference_doctype) params.append('reference_doctype', filters.reference_doctype);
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
    return this.apiRequest<PaginatedResponse<BatchPT>>(endpoint);
  }

  async getBatchPT(id: string): Promise<ApiResponse<BatchPT>> {
    return this.apiRequest<BatchPT>(`/api/resource/batch/${encodeURIComponent(id)}`);
  }

  async createBatchPT(data: BatchPTFormData): Promise<ApiResponse<BatchPT>> {
    return this.apiRequest<BatchPT>('/api/resource/batch', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateBatchPT(
    id: string,
    data: Partial<BatchPTFormData & { disabled?: boolean | number; description?: string }>
  ): Promise<ApiResponse<BatchPT>> {
    return this.apiRequest<BatchPT>(`/api/resource/batch/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteBatchPT(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/api/resource/batch/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // ==================== STOCK ENTRY MANUFACTURE ====================

  async getStockEntriesManufacture(filters?: StockEntryManufactureFilters): Promise<ApiResponse<PaginatedResponse<StockEntryManufacture>>> {
    const params = new URLSearchParams();
    
    if (filters?.stock_entry_type) params.append('stock_entry_type', filters.stock_entry_type);
    if (filters?.purpose) params.append('purpose', filters.purpose);
    if (filters?.company) params.append('company', filters.company);
    if (filters?.work_order) params.append('work_order', filters.work_order);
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
    return this.apiRequest<PaginatedResponse<StockEntryManufacture>>(endpoint);
  }

  async getStockEntryManufacture(id: string): Promise<ApiResponse<StockEntryManufacture>> {
    return this.apiRequest<StockEntryManufacture>(`/api/resource/stock-entry/${encodeURIComponent(id)}`);
  }

  async createStockEntryManufacture(data: StockEntryManufactureFormData): Promise<ApiResponse<StockEntryManufacture>> {
    return this.apiRequest<StockEntryManufacture>('/api/resource/stock-entry', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateStockEntryManufacture(id: string, data: Partial<StockEntryManufactureFormData>): Promise<ApiResponse<StockEntryManufacture>> {
    return this.apiRequest<StockEntryManufacture>(`/api/resource/stock-entry/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async submitStockEntryManufacture(id: string): Promise<ApiResponse<StockEntryManufacture>> {
    return this.apiRequest<StockEntryManufacture>(`/api/resource/stock-entry/${encodeURIComponent(id)}/submit`, {
      method: 'PUT',
    });
  }

  async cancelStockEntryManufacture(id: string, reason?: string): Promise<ApiResponse<StockEntryManufacture>> {
    return this.apiRequest<StockEntryManufacture>(`/api/resource/stock-entry/${encodeURIComponent(id)}/cancel`, {
      method: 'PUT',
      body: JSON.stringify({ reason: reason || 'Anulación solicitada desde Salidas de Material' }),
    });
  }

  async deleteStockEntryManufacture(id: string): Promise<ApiResponse<{ data: string }>> {
    return this.apiRequest<{ data: string }>(`/api/resource/stock-entry/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // ==================== UTILITY ENDPOINTS = : ORQUESTACIÓN ====================

  async prepareMaterialTransfer(woId: string): Promise<ApiResponse<any>> {
    return this.apiRequest<any>(`/production/work-orders/${woId}/prepare-transfer`);
  }

  async prepareManufacture(woId: string): Promise<ApiResponse<any>> {
    return this.apiRequest<any>(`/production/work-orders/${woId}/prepare-manufacture`);
  }

  async completeJobCard(id: string, data: any): Promise<ApiResponse<any>> {
    return this.apiRequest<any>(`/production/job-cards/${id}/complete`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async getBatchQty(request: BatchQtyRequest): Promise<ApiResponse<BatchQtyResponse>> {
    return this.apiRequest<BatchQtyResponse>('/production/batch-qty', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }
}

export default new ProductionManagementService();
