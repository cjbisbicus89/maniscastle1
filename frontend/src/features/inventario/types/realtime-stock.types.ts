// Types para Stock en Tiempo Real
// Validados contra endpoints BFF /inventory/stock/*

export interface BinStock {
  name: string;
  item_code: string;
  warehouse: string;
  actual_qty: number;
  reserved_qty: number;
  ordered_qty: number;
  projected_qty: number;
  stock_value: number;
  valuation_rate: number;
  stock_uom: string;
}

export interface StockBalance {
  balance: number;
  item_code: string;
  warehouse: string;
}

export interface VoucherMetadata {
  stock_entry_type?: string;
  purpose?: string;
  workflow_state?: string;
  alistador_name?: string;
  revisor_name?: string;
  vendedor_name?: string;
  module_name?: string;
  supplier?: string;
  supplier_name?: string;
  customer?: string;
  customer_name?: string;
}

export interface StockMovement {
  // Identidad
  name: string;
  owner: string;
  creation: string;
  // Item + bodega
  item_code: string;
  warehouse: string;
  company: string;
  stock_uom: string;
  // Fechas
  posting_date: string;
  posting_time: string;
  posting_datetime: string;
  // Cantidades
  actual_qty: number;
  qty_after_transaction: number;
  // Costos
  incoming_rate: number;
  outgoing_rate: number;
  valuation_rate: number;
  stock_value: number;
  stock_value_difference: number;
  // Voucher
  voucher_type: string;
  voucher_no: string;
  voucher_detail_no: string;
  batch_no: string | null;
  batch_expiry_date: string | null;
  is_adjustment_entry: 0 | 1;
  is_cancelled: 0 | 1;
  // Enriquecido por BFF
  movement_type: 'ENTRADA' | 'SALIDA' | 'TRANSFERENCIA';
  qty_display: number;
  rate_used: number;
  value_impact: number;
  description: string;
  voucher_metadata: VoucherMetadata;
  // Solo transferencias
  from_warehouse?: string;
  to_warehouse?: string;
}

export interface BatchFefo {
  batch_no: string;
  warehouse: string;
  qty: number;
  expiry_date: string | null;
  manufacturing_date: string | null;
  item_name?: string;
}

// Filtros
export interface StockCurrentFilters {
  item_code?: string;
  warehouse?: string;
  only_positive?: boolean;
  limit?: number;
}

export interface MovementHistoryFilters {
  item_code?: string;
  warehouse?: string;
  batch_no?: string;
  voucher_no?: string;
  date_from?: string;
  date_to?: string;
  only_entries?: boolean;
  only_exits?: boolean;
  limit?: number;
}
