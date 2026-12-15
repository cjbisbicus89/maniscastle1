export interface PurchaseReceiptItemFromOrderDto {
  item_code: string;
  item_name: string;
  qty: number;
  warehouse: string;
  uom: string;
  rate: number;
  discount_percentage: number;
  discount_amount: number;
  purchase_order: string;
  purchase_order_item: string;
  batch_no?: string;
}

export interface PurchaseReceiptFromOrderDto {
  supplier: string;
  supplier_name: string;
  posting_date: string;
  company: string;
  ignore_pricing_rule: number;
  items: PurchaseReceiptItemFromOrderDto[];
  _source_id: string;
  _source_type: 'Purchase Order';
}
