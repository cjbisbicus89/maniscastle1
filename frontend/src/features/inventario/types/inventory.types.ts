// Inventory Types - ERP Frutos Secos
// Types for Stock Entry, Batch

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  total?: number;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

// ==================== STOCK ENTRY (MOVIMIENTOS Y RECEPCIONES) ====================

export interface StockEntry {
  name: string;
  stock_entry_type: 'Material Receipt' | 'Material Transfer' | 'Material Issue' | 'Manufacture' | 'Repack';
  purpose: string;
  posting_date: string;
  posting_time?: string;
  company: string;
  from_warehouse?: string;
  to_warehouse?: string;
  status: 'Draft' | 'Submitted' | 'Completed' | 'Cancelled';
  docstatus: 0 | 1 | 2;
  module_name?: string;
  workflow_state?: 'Alistado' | 'Revisado' | 'Despachado' | 'Recibido';
  alistador_name?: string;
  revisor_name?: string;
  vendedor_name?: string;
  canastilla_no?: string;
  canastillas_qty?: number;
  bolsas_qty?: number;
  cajas_qty?: number;
  reception_verified?: boolean | number;
  vendedor_signature?: string;
  delivery_confirmed?: boolean;
  delivery_confirmed_by?: string;
  delivery_confirmed_date?: string;
  items: StockEntryItem[];
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
}

export interface StockEntryItem {
  item_code: string;
  item_name?: string;
  item_group?: string;
  item_type?: string;
  uom?: string;
  stock_uom?: string;
  batch_no?: string;
  presentation?: number;
  qty: number;
  s_warehouse?: string;
  t_warehouse?: string;
  valuation_rate?: number;
  basic_rate?: number;
  description?: string;
}

export interface StockEntryFormData {
  stock_entry_type: 'Material Receipt' | 'Material Transfer' | 'Material Issue' | 'Manufacture' | 'Repack';
  purpose: string;
  posting_date: string;
  posting_time?: string;
  company: string;
  module_name?: string;
  reception_verified?: boolean;
  vendedor_name?: string;
  vendedor_signature?: string;
  delivery_confirmed?: boolean;
  delivery_confirmed_by?: string;
  delivery_confirmed_date?: string;
  items: StockEntryItem[];
}

export interface StockEntryFilters {
  stock_entry_type?: string;
  purpose?: string;
  company?: string;
  docstatus?: number;
  posting_date_from?: string;
  posting_date_to?: string;
  search?: string;
  page?: number;
  page_size?: number;
  order_by?: string;
  order?: 'asc' | 'desc';
}

// ==================== BATCH (LOTES PT) ====================

export interface Batch {
  name: string;
  item: string;
  item_name?: string;
  batch_id: string;
  stock_uom?: string;
  batch_qty?: number;
  expiry_date?: string;
  manufacturing_date?: string;
  status: 'Active' | 'Disabled' | 'Draft' | 'Submitted' | 'Completed' | 'Cancelled';
  docstatus?: 0 | 1 | 2;
  disabled?: boolean | number;
  supplier?: string;
  supplier_name?: string;
  description?: string;
  reference_doctype?: string;
  reference_name?: string;
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
}

export interface BatchFormData {
  item: string;
  batch_id: string;
  expiry_date?: string;
  manufacturing_date?: string;
  supplier?: string;
  description?: string;
  disabled?: boolean | number;
}

export interface BatchFilters {
  item?: string;
  supplier?: string;
  docstatus?: number;
  manufacturing_date_from?: string;
  manufacturing_date_to?: string;
  expiry_date_from?: string;
  expiry_date_to?: string;
  search?: string;
  page?: number;
  page_size?: number;
  order_by?: string;
  order?: 'asc' | 'desc';
}
