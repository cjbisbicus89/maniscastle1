// Ventas Types - ERP Frutos Secos
// TypeScript interfaces for Customer, Batch, POS Invoice, Sales Invoice, Payment Entry

export interface Customer {
  name: string;
  customer_name: string;
  customer_type?: string;
  customer_group?: string;
  territory?: string;
  email_id?: string;
  mobile_no?: string;
  tax_id?: string;
  default_price_list?: string;
  status?: string;
  creation?: string;
  modified?: string;
}

export interface Batch {
  name: string;
  batch_id: string;
  item: string;
  item_name: string;
  manufacturing_date: string;
  expiry_date: string;
  batch_qty: number;
  stock_uom: string;
  supplier?: string;
  reference_doctype?: string;
  reference_name?: string;
  docstatus: number;
  status?: string;
  creation?: string;
  modified?: string;
}

export interface POSInvoice {
  name: string;
  customer: string;
  customer_name: string;
  pos_profile: string;
  posting_date: string;
  due_date: string;
  is_pos: number;
  update_stock: number;
  total: number;
  net_total: number;
  grand_total: number;
  paid_amount: number;
  outstanding_amount: number;
  status: string;
  docstatus: number;
  items: POSInvoiceItem[];
  payments: POSInvoicePayment[];
  creation?: string;
  modified?: string;
}

export interface POSInvoiceItem {
  item_code: string;
  item_name: string;
  qty: number;
  rate: number;
  amount: number;
  stock_uom: string;
  warehouse: string;
  income_account: string;
  cost_center: string;
}

export interface POSInvoicePayment {
  mode_of_payment: string;
  amount: number;
  account: string;
  type: string;
}

export interface SalesInvoice {
  name: string;
  customer: string;
  customer_name: string;
  company: string;
  posting_date: string;
  due_date: string;
  is_pos: number;
  update_stock: number;
  total: number;
  net_total: number;
  grand_total: number;
  paid_amount: number;
  outstanding_amount: number;
  status: string;
  docstatus: number;
  debit_to: string;
  items: SalesInvoiceItem[];
  creation?: string;
  modified?: string;
}

export interface SalesInvoiceItem {
  item_code: string;
  item_name: string;
  qty: number;
  rate: number;
  amount: number;
  stock_uom: string;
  warehouse: string;
  income_account: string;
  cost_center: string;
}

export interface PaymentEntry {
  name: string;
  payment_type: string;
  party_type: string;
  party: string;
  paid_amount: number;
  received_amount: number;
  mode_of_payment: string;
  company: string;
  posting_date: string;
  paid_from: string;
  paid_to: string;
  status: string;
  docstatus: number;
  creation?: string;
  modified?: string;
}

export interface POSInvoiceFilters {
  customer?: string;
  docstatus?: number;
  posting_date_from?: string;
  posting_date_to?: string;
  search?: string;
  page?: number;
  page_size?: number;
  order_by?: string;
  order?: 'asc' | 'desc';
}

export interface SalesInvoiceFilters {
  customer?: string;
  docstatus?: number;
  posting_date_from?: string;
  posting_date_to?: string;
  search?: string;
  page?: number;
  page_size?: number;
  order_by?: string;
  order?: 'asc' | 'desc';
}

export interface PaymentEntryFilters {
  party?: string;
  payment_type?: string;
  docstatus?: number;
  posting_date_from?: string;
  posting_date_to?: string;
  search?: string;
  page?: number;
  page_size?: number;
  order_by?: string;
  order?: 'asc' | 'desc';
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
}

export interface PaginatedResponse<T> {
  data: T[];
  total_count?: number;
  total?: number;
}
