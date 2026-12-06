/**
 * DTO para preparar un Batch desde una Quality Inspection aprobada.
 * Nota: El nombre del archivo refleja la cadena de origen (PR → QI → Batch).
 * La creación del Batch ocurre SOLO cuando QI.status = 'Accepted'.
 */
export interface BatchFromQualityInspectionDto {
  item: string;
  item_name: string;
  manufacturing_date: string;
  _source_id: string;
  _source_type: 'Quality Inspection';
  _suggested_batch_id: string;
  // Nuevos campos para detalle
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
