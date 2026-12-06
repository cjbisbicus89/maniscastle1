export interface QualityInspectionReadingDto {
  specification: string;
  status: 'Accepted' | 'Rejected';
  value?: string;
  numeric?: number;
  reading_value?: number;
  min_value?: number;
  max_value?: number;
}

export interface QualityInspectionFromReceiptDto {
  inspection_type: 'Incoming';
  reference_type: 'Purchase Receipt';
  reference_name: string;
  item_code?: string;
  item_name?: string;
  items: {
    item_code: string;
    item_name: string;
    qty: number;
    warehouse: string;
    uom: string;
    quality_inspection_template?: string;
    readings?: QualityInspectionReadingDto[];
  }[];
  report_date: string;
  inspected_by: string;
  sample_size: number;
  _source_id: string;
  _source_type: 'Purchase Receipt';
}
