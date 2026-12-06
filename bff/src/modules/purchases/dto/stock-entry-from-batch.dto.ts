export interface StockEntryItemFromBatchDto {
  item_code: string;
  qty: number;
  batch_no: string;
  t_warehouse: string;
}

export interface StockEntryFromBatchDto {
  stock_entry_type: 'Material Receipt';
  purpose: 'Material Receipt';
  posting_date: string;
  company: string;
  items: StockEntryItemFromBatchDto[];
  _source_id: string;
  _source_type: 'Batch';
}
