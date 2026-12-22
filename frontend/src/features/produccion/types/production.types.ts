// Production Types - ERP Frutos Secos
// Types for BOM, Work Order, Job Card, Workstation, Quality Inspection PT, Batch PT, Stock Entry Manufacture

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

// ==================== BOM ====================

export interface BOM {
  name: string;
  item: string;
  item_name: string;
  quantity: number;
  uom: string;
  status: 'Draft' | 'Submitted' | 'Completed' | 'Cancelled';
  docstatus: 0 | 1 | 2;
  description?: string;
  is_active?: 0 | 1;
  is_default?: 0 | 1;
  with_operations?: 0 | 1;
  company?: string;
  allow_alternative_item?: 0 | 1;
  buying_price_list?: string;
  currency?: string;
  process_loss_percentage?: number;
  process_loss_qty?: number;
  items: BOMItem[];
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
}

export interface BOMItem {
  name?: string;
  item_code: string;
  item_name?: string;
  qty: number;
  uom?: string;
  description?: string;
  stock_qty?: number;
  rate?: number;
  do_not_explode?: 0 | 1;
  allow_alternative_item?: 0 | 1;
  include_item_in_manufacturing?: 0 | 1;
}

export interface BOMFormData {
  item: string;
  quantity: number;
  uom?: string;
  stock_uom?: string;
  must_be_whole_number?: boolean;
  description?: string;
  is_active?: boolean | 0 | 1;
  is_default?: boolean | 0 | 1;
  with_operations?: boolean | 0 | 1;
  company?: string;
  allow_alternative_item?: boolean | 0 | 1;
  buying_price_list?: string;
  currency?: string;
  process_loss_percentage?: number;
  process_loss_qty?: number;
  items: BOMItem[];
}

export interface BOMFilters {
  item?: string;
  status?: string;
  docstatus?: number;
  search?: string;
  page?: number;
  page_size?: number;
  order_by?: string;
  order?: 'asc' | 'desc';
}

// ==================== WORK ORDER ====================

export interface WorkOrder {
  name: string;
  company?: string;
  production_item: string;
  item_name: string;
  bom_no: string;
  qty: number;
  qty_to_manufacture?: number;
  material_transferred_for_manufacturing: number;
  produced_qty: number;
  process_loss_qty: number;
  status: 'Draft' | 'Not Started' | 'In Progress' | 'In Process' | 'Completed' | 'Stopped' | 'Cancelled';
  docstatus: 0 | 1 | 2;
  planned_start_date: string;
  planned_end_date?: string;
  actual_start_date?: string;
  actual_end_date?: string;
  source_warehouse?: string;
  wip_warehouse?: string;
  fg_warehouse?: string;
  operations?: WorkOrderOperation[];
  required_items?: WorkOrderItem[];
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
}

export interface WorkOrderOperation {
  operation: string;
  workstation?: string;
  status?: 'Pending' | 'In Progress' | 'Completed' | 'Cancelled';
  completed_qty?: number;
  time_in_mins?: number;
}

export interface WorkOrderItem {
  item_code: string;
  item_name?: string;
  source_warehouse?: string;
  required_qty: number;
  transferred_qty?: number;
  consumed_qty?: number;
}

export interface WorkOrderFormData {
  production_item: string;
  bom_no: string;
  qty: number;
  qty_to_manufacture?: number;
  planned_start_date?: string;
  wip_warehouse?: string;
  fg_warehouse?: string;
  status?: 'Draft' | 'Not Started' | 'In Progress' | 'In Process' | 'Completed' | 'Stopped' | 'Cancelled';
  operations: WorkOrderOperation[];
}

export interface WorkOrderFilters {
  production_item?: string;
  status?: string;
  docstatus?: number;
  planned_start_date_from?: string;
  planned_start_date_to?: string;
  search?: string;
  page?: number;
  page_size?: number;
  order_by?: string;
  order?: 'asc' | 'desc';
}

// ==================== JOB CARD ====================

export interface JobCard {
  name: string;
  work_order: string;
  bom_no: string;
  production_item: string;
  item_name: string;
  operation: string;
  workstation: string;
  for_quantity: number;
  total_completed_qty: number;
  process_loss_qty: number;
  status: 'Open' | 'Work In Progress' | 'Completed' | 'Cancelled';
  docstatus: 0 | 1 | 2;
  posting_date: string;
  expected_start_date?: string;
  actual_start_date?: string;
  actual_end_date?: string;
  time_required?: number;
  total_time_in_mins?: number;
  employee?: string;
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
}

export interface JobCardFormData {
  work_order: string;
  operation: string;
  workstation: string;
  for_quantity: number;
  completed_qty?: number;
  process_loss_qty?: number;
  employee?: string;
  time_started?: string;
  time_completed?: string;
}

export interface JobCardFilters {
  work_order?: string;
  operation?: string;
  workstation?: string;
  status?: string;
  docstatus?: number;
  posting_date_from?: string;
  posting_date_to?: string;
  search?: string;
  page?: number;
  page_size?: number;
  order_by?: string;
  order?: 'asc' | 'desc';
}

// ==================== WORKSTATION ====================

export interface Workstation {
  name: string;
  workstation_name: string;
  workstation_type?: string;
  production_capacity: number;
  status: 'Production' | 'Maintenance' | 'Stopped' | 'Idle' | 'Off' | 'Problem';
  docstatus: 0 | 1 | 2;
  hour_rate_electricity?: number;
  hour_rate_labour?: number;
  hour_rate_rent?: number;
  hour_rate_consumable?: number;
  hour_rate?: number;
  total_working_hours?: number;
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
}

export interface WorkstationFormData {
  workstation_name: string;
  workstation_type?: string;
  production_capacity: number;
  hour_rate_electricity?: number;
  hour_rate_labour?: number;
  hour_rate_rent?: number;
  hour_rate_consumable?: number;
}

export interface WorkstationFilters {
  workstation_type?: string;
  status?: string;
  docstatus?: number;
  search?: string;
  page?: number;
  page_size?: number;
  order_by?: string;
  order?: 'asc' | 'desc';
}

// ==================== QUALITY INSPECTION PT ====================

export interface QualityInspectionPT {
  name: string;
  inspection_type: 'Outgoing' | 'In Process';
  reference_type: string;
  reference_name: string;
  item_code: string;
  item_name: string;
  batch_no?: string;
  report_date: string;
  status: 'Draft' | 'Submitted' | 'Accepted' | 'Rejected' | 'Cancelled';
  docstatus: 0 | 1 | 2;
  sample_size: number;
  inspected_by: string;
  quality_inspection_template?: string;
  readings?: QualityInspectionReadingPT[];
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
}

export interface QualityInspectionReadingPT {
  specification: string;
  status: 'Accepted' | 'Rejected';
  value?: string;
  numeric?: number;
  min_value?: number;
  max_value?: number;
}

export interface QualityInspectionPTFormData {
  inspection_type: 'Outgoing' | 'In Process';
  reference_type: string;
  reference_name: string;
  item_code: string;
  batch_no?: string;
  report_date: string;
  sample_size?: number;
  inspected_by: string;
  quality_inspection_template?: string;
  readings?: QualityInspectionReadingPT[];
}

export interface QualityInspectionPTFilters {
  inspection_type?: string;
  reference_type?: string;
  item_code?: string;
  batch_no?: string;
  status?: string;
  docstatus?: number;
  report_date_from?: string;
  report_date_to?: string;
  search?: string;
  page?: number;
  page_size?: number;
  order_by?: string;
  order?: 'asc' | 'desc';
}

// ==================== QUALITY INSPECTION TEMPLATE ====================

export interface QualityInspectionTemplate {
  name: string;
  quality_inspection_template_name: string;
  item_group?: string;
  docstatus: 0 | 1 | 2;
  item_quality_inspection_parameter?: QualityInspectionParameter[];
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
}

export interface QualityInspectionParameter {
  specification: string;
  numeric: boolean;
  min_value?: number;
  max_value?: number;
  value?: string;
}

export interface QualityInspectionTemplateFormData {
  quality_inspection_template_name: string;
  item_group?: string;
  item_quality_inspection_parameter?: QualityInspectionParameter[];
}

export interface QualityInspectionTemplateFilters {
  item_group?: string;
  docstatus?: number;
  search?: string;
  page?: number;
  page_size?: number;
  order_by?: string;
  order?: 'asc' | 'desc';
}

// ==================== BATCH PT ====================

export interface BatchPT {
  name: string;
  batch_id: string;
  item: string;
  item_name: string;
  batch_qty: number;
  manufacturing_date?: string;
  expiry_date?: string;
  supplier?: string;
  reference_doctype?: string;
  reference_name?: string;
  stock_uom?: string;
  use_batchwise_valuation?: boolean;
  disabled?: boolean;
  docstatus: 0 | 1 | 2;
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
}

export interface BatchPTFormData {
  batch_id: string;
  item: string;
  batch_qty?: number;
  manufacturing_date?: string;
  expiry_date?: string;
  supplier?: string;
  reference_doctype?: string;
  reference_name?: string;
  stock_uom?: string;
  use_batchwise_valuation?: boolean;
}

export interface BatchPTFilters {
  item?: string;
  supplier?: string;
  reference_doctype?: string;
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

// ==================== STOCK ENTRY MANUFACTURE ====================

export interface StockEntryManufacture {
  name: string;
  stock_entry_type: string;
  purpose: string;
  posting_date: string;
  posting_time?: string;
  company: string;
  status: 'Draft' | 'Submitted' | 'Completed' | 'Cancelled';
  docstatus: 0 | 1 | 2;
  total_amount: number;
  total_incoming_value: number;
  total_outgoing_value: number;
  from_warehouse?: string;
  to_warehouse?: string;
  work_order?: string;
  bom_no?: string;
  fg_completed_qty?: number;
  items: StockEntryManufactureItem[];
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
}

export interface StockEntryManufactureItem {
  item_code: string;
  item_name: string;
  qty: number;
  warehouse?: string;
  t_warehouse?: string;
  batch_no?: string;
  rate?: number;
  amount?: number;
  description?: string;
}

export interface StockEntryManufactureFormData {
  stock_entry_type: string;
  purpose: string;
  posting_date: string;
  posting_time?: string;
  company: string;
  from_warehouse?: string;
  to_warehouse?: string;
  work_order?: string;
  bom_no?: string;
  fg_completed_qty?: number;
  items: StockEntryManufactureItem[];
}

export interface StockEntryManufactureFilters {
  stock_entry_type?: string;
  purpose?: string;
  company?: string;
  work_order?: string;
  docstatus?: number;
  posting_date_from?: string;
  posting_date_to?: string;
  search?: string;
  page?: number;
  page_size?: number;
  order_by?: string;
  order?: 'asc' | 'desc';
}

// ==================== UTILITY ENDPOINTS ====================

export interface BatchQtyRequest {
  item_code: string;
  warehouse: string;
}

export interface BatchQtyResponse {
  message: string;
  data?: BatchQtyData[];
}

export interface BatchQtyData {
  batch_no: string;
  qty: number;
  expiry_date?: string;
  manufacturing_date?: string;
}
