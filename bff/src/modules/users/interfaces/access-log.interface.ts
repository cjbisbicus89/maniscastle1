/**
 * AccessLog Interface - Registro de accesos y exportaciones
 */
export interface AccessLog {
  name: string;
  creation: string;
  modified: string;
  owner?: string;
  modified_by?: string;
  docstatus: number;
  user: string;
  operation: string;
  doctype: string;
  docname: string;
  data?: any;
  status?: string;
  timestamp?: string;
  subject?: string;
  reference_doctype?: string;
  reference_name?: string;
  [key: string]: any;
}
