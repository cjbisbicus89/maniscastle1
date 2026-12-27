// Purchase Types - ERP Frutos Secos
// Types for Purchase Order, Purchase Receipt, Quality Inspection, Batch, Stock Entry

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

// ==================== PURCHASE ORDER ====================

export interface PurchaseOrder {
  name: string;
  supplier: string;
  supplier_name: string;
  transaction_date: string;
  schedule_date: string;
  status: 'Draft' | 'Submitted' | 'To Receive' | 'To Receive and Bill' | 'To Bill' | 'Completed' | 'Cancelled';
  docstatus: 0 | 1 | 2;
  grand_total: number;
  currency: string;
  items: PurchaseOrderItem[];
  // Additional fields from ERPNext
  company?: string;
  terms?: string;
  contact_email?: string;
  incoterm?: string;
  shipping_address_name?: string;
  billing_address_name?: string;
  transporter?: string;
  transporter_contact_no?: string;
  remarks?: string;
  customer_notes?: string;
  // Financial fields
  total_qty?: number;
  total_net_weight?: number;
  net_total?: number;
  base_total?: number;
  base_net_total?: number;
  total?: number;
  tax_withholding_net_total?: number;
  base_tax_withholding_net_total?: number;
  discount_amount?: number;
  advance_paid?: number;
  rounding_adjustment?: number;
  base_grand_total?: number;
  base_rounding_adjustment?: number;
  base_rounded_total?: number;
  rounded_total?: number;
  base_discount_amount?: number;
  total_taxes_and_charges?: number;
  base_total_taxes_and_charges?: number;
  // Price list
  buying_price_list?: string;
  price_list_currency?: string;
  conversion_rate?: number;
  plc_conversion_rate?: number;
  ignore_pricing_rule?: number;
  // Payment and terms
  payment_terms_template?: string;
  apply_discount_on?: string;
  additional_discount_percentage?: number;
  // Text fields
  in_words?: string;
  base_in_words?: string;
  // Tax and TDS
  tax_category?: string;
  apply_tds?: number;
  // Subcontracting
  is_subcontracted?: number;
  is_old_subcontracting_flow?: number;
  // Supplier
  is_internal_supplier?: number;
  represents_company?: string;
  party_account_currency?: string;
  // Naming
  naming_series?: string;
  // Grouping
  group_same_items?: number;
  disable_rounded_total?: number;
  // Audit fields
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
  // ERPNext internal fields
  per_received?: number;
  per_billed?: number;
  project?: string;
  cost_center?: string;
  language?: string;
  // Payment schedule
  payment_schedule?: PaymentSchedule[];
  // Taxes and pricing rules
  taxes?: any[];
  pricing_rules?: any[];
  supplied_items?: any[];
}

export interface PaymentSchedule {
  name: string;
  due_date: string;
  invoice_portion: number;
  discount: number;
  payment_amount: number;
  outstanding: number;
  paid_amount: number;
  discounted_amount: number;
}

export interface PurchaseOrderItem {
  item_code: string;
  item_name?: string;
  qty: number;
  rate: number;
  amount: number;
  warehouse: string;
  description?: string;
  uom?: string;
  stock_uom?: string;
  conversion_factor?: number;
  weight_per_unit?: number;
  total_weight?: number;
  page_break?: number;
  is_free_item?: number;
  delivered_by_supplier?: number;
  include_exploded_items?: number;
  discount_percentage?: number;
  discount_amount?: number;
  margin_type?: string;
  margin_rate_or_amount?: number;
  // Additional fields from API response
  item_group?: string;
  schedule_date?: string;
  image?: string;
  stock_qty?: number;
  price_list_rate?: number;
  last_purchase_rate?: number;
  base_price_list_rate?: number;
  rate_with_margin?: number;
  base_rate_with_margin?: number;
  base_rate?: number;
  base_amount?: number;
  stock_uom_rate?: number;
  apply_tds?: number;
  net_rate?: number;
  net_amount?: number;
  base_net_rate?: number;
  base_net_amount?: number;
  actual_qty?: number;
  company_total_stock?: number;
  against_blanket_order?: number;
  blanket_order_rate?: number;
  received_qty?: number;
  returned_qty?: number;
  billed_amt?: number;
  expense_account?: string;
  cost_center?: string;
  is_fixed_asset?: number;
  item_tax_rate?: string;
}

export interface PurchaseOrderFormData {
  supplier: string;
  transaction_date: string;
  schedule_date: string;
  items: PurchaseOrderItem[];
  currency?: string;
  company?: string;
  terms?: string;
  contact_email?: string;
  incoterm?: string;
  remarks?: string;
  customer_notes?: string;
  shipping_address_name?: string;
  billing_address_name?: string;
  transporter?: string;
  transporter_contact_no?: string;
}

export interface PurchaseOrderFilters {
  supplier?: string;
  status?: string;
  docstatus?: number;
  transaction_date_from?: string;
  transaction_date_to?: string;
  search?: string;
  page?: number;
  page_size?: number;
  order_by?: string;
  order?: 'asc' | 'desc';
}

// ==================== PURCHASE RECEIPT ====================

export interface PurchaseReceipt {
  name: string;
  company?: string;
  supplier: string;
  supplier_name: string;
  posting_date: string;
  posting_time?: string;
  status: 'Draft' | 'Submitted' | 'To Bill' | 'Completed' | 'Cancelled';
  docstatus: 0 | 1 | 2;
  grand_total: number;
  currency: string;
  per_billed: number;
  per_returned: number;
  items: PurchaseReceiptItem[];
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
}

export interface PurchaseReceiptItem {
  item_code: string;
  item_name: string;
  qty: number;
  received_qty?: number;
  rejected_qty?: number;
  warehouse: string;
  rate?: number;
  amount?: number;
  description?: string;
  purchase_order?: string;
  purchase_order_item?: string;
  batch_no?: string;
}

export interface PurchaseReceiptFormData {
  supplier: string;
  posting_date: string;
  posting_time?: string;
  items: PurchaseReceiptItem[];
  currency?: string;
}

export interface PurchaseReceiptFilters {
  supplier?: string;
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

// ==================== QUALITY INSPECTION ====================

export interface QualityInspection {
  name: string;
  inspection_type: 'Incoming' | 'Outgoing' | 'In Process';
  reference_type: string;
  reference_name: string;
  item_code: string;
  item_name: string;
  batch_no?: string;
  remarks?: string;
  report_date: string;
  status: 'Draft' | 'Submitted' | 'Accepted' | 'Rejected' | 'Cancelled';
  docstatus: 0 | 1 | 2;
  sample_size: number;
  inspected_by: string;
  quality_inspection_template?: string;
  readings: QualityInspectionReading[];
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
}

export interface QualityInspectionReading {
  specification: string;
  status: 'Accepted' | 'Rejected';
  value?: string;
  numeric?: number; // Flag: 1 if numeric, 0 otherwise
  reading_value?: number; // Actual numeric value
  min_value?: number;
  max_value?: number;
}

export interface QualityInspectionPrepData {
  inspection_type: 'Incoming' | 'Outgoing' | 'In Process';
  reference_type: string;
  reference_name: string;
  item_code?: string;
  item_name?: string;
  report_date: string;
  sample_size: number;
  inspected_by: string;
  items: {
    item_code: string;
    item_name: string;
    qty: number;
    warehouse: string;
    uom: string;
    quality_inspection_template?: string;
    readings?: QualityInspectionReading[];
  }[];
  _source_id: string;
  _source_type: string;
}

export interface QualityInspectionFormData {
  inspection_type: 'Incoming' | 'Outgoing' | 'In Process';
  reference_type: string;
  reference_name: string;
  item_code: string;
  item_name?: string;
  report_date: string;
  sample_size?: number;
  inspected_by: string;
  quality_inspection_template?: string;
  readings?: QualityInspectionReading[];
}

export interface BulkQualityInspectionFormData {
  inspection_type: 'Incoming' | 'Outgoing' | 'In Process';
  reference_type: string;
  reference_name: string;
  items: string[];
  report_date: string;
  sample_size: number;
  inspected_by: string;
  status?: 'Accepted' | 'Rejected';
}

export interface BulkQualityInspectionResponse {
  success: boolean;
  results: {
    item_code: string;
    success: boolean;
    name?: string;
    message?: string;
  }[];
}

export interface QualityInspectionFilters {
  inspection_type?: string;
  reference_type?: string;
  item_code?: string;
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

// ==================== BATCH ====================

export interface Batch {
  name: string;
  batch_id: string;
  item: string;
  item_name: string;
  batch_qty: number;
  manufacturing_date?: string;
  expiry_date?: string;
  supplier?: string;
  stock_uom?: string;
  use_batchwise_valuation?: boolean;
  disabled?: boolean;
  docstatus: 0 | 1 | 2;
  // Auditoría
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
  // Campos adicionales comunes en ERPNext
  description?: string;
  item_group?: string;
  reference_doctype?: string;
  reference_name?: string;
}

export interface BatchFormData {
  batch_id: string;
  item: string;
  batch_qty?: number;
  manufacturing_date?: string;
  expiry_date?: string;
  supplier?: string;
  stock_uom?: string;
  use_batchwise_valuation?: boolean;
  description?: string;
  // Detalle adicional
  reference_type?: string;
  reference_name?: string;
  sample_size?: number;
  inspected_by?: string;
  report_date?: string;
  warehouse?: string;
  readings_summary?: {
    total: number;
    accepted: number;
    rejected: number;
  };
}

export interface BatchFromQualityInspection {
  item: string;
  item_name: string;
  manufacturing_date: string;
  _source_id: string;
  _source_type: 'Quality Inspection';
  _suggested_batch_id: string;
  reference_type?: string;
  reference_name?: string;
  sample_size?: number;
  inspected_by?: string;
  report_date?: string;
  supplier?: string;
  warehouse?: string;
  readings_summary?: {
    total: number;
    accepted: number;
    rejected: number;
  };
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

// ==================== STOCK ENTRY ====================

export interface StockEntry {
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
  to_warehouse?: string;
  items: StockEntryItem[];
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
}

export interface StockEntryItem {
  item_code: string;
  item_name: string;
  qty: number;
  warehouse?: string;
  t_warehouse?: string;
  rate?: number;
  amount?: number;
  description?: string;
}

export interface StockEntryFormData {
  stock_entry_type: string;
  purpose: string;
  posting_date: string;
  posting_time?: string;
  company: string;
  to_warehouse?: string;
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
