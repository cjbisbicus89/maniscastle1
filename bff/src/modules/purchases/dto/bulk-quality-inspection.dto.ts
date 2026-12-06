export interface BulkQualityInspectionDto {
  inspection_type: 'Incoming' | 'Outgoing' | 'In Process';
  reference_type: string;
  reference_name: string;
  items: string[]; // List of item_codes to inspect
  report_date: string;
  sample_size: number;
  inspected_by: string;
  status?: 'Accepted' | 'Rejected'; // Default status for all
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
