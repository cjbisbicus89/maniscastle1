// Re-exportar tipos desde el backend
export * from '../../../bff/src/modules/users/interfaces/user-interfaces';

// DTOs de usuario y rol para el frontend (evita importar decorators de NestJS/Zod)
export interface CreateUserDto {
  email: string;
  first_name: string;
  last_name?: string;
  username?: string;
  new_password?: string;
  enabled?: number | boolean;
  user_type?: string;
  role_profile_name?: string;
  module_profile?: string;
  roles?: Array<string | { role: string }>;
  language?: string;
  time_zone?: string;
  phone?: string;
  mobile_no?: string;
  user_image?: string;
  send_welcome_email?: number | boolean;
  [key: string]: any;
}

export type UpdateUserDto = Partial<CreateUserDto>;

export interface UserFiltersDto {
  search?: string;
  enabled?: number | boolean;
  user_type?: string;
  role?: string;
  page?: number;
  limit?: number;
  [key: string]: any;
}

export interface CreateRoleDto {
  name?: string;
  role_name?: string;
  desk_access?: number | boolean;
  two_factor_auth?: number | boolean;
  restrict_to_domain?: string;
  home_page?: string;
  is_custom?: number | boolean;
  disabled?: number | boolean;
  [key: string]: any;
}

export type UpdateRoleDto = Partial<CreateRoleDto>;

// Tipos adicionales específicos del frontend
export interface ApiResponse<T> {
  data: T;
  total?: number;
  message?: string;
  success?: boolean;
}

// Interfaces de auditoría definidas directamente para evitar problemas de exportación
export interface ActivityLog {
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

export interface AccessLog {
  name: string;
  creation: string;
  modified: string;
  owner?: string;
  modified_by?: string;
  docstatus: number;
  user: string;
  export_type?: string;
  doctype?: string;
  report?: string;
  page?: string;
  operation?: string;
  timestamp?: string;
  reference_doctype?: string;
  reference_name?: string;
  [key: string]: any;
}

export interface DocShare {
  name: string;
  creation: string;
  modified: string;
  owner?: string;
  modified_by?: string;
  docstatus: number;
  user?: string;
  doctype: string;
  docname: string;
  read: boolean;
  write: boolean;
  share: boolean;
  everyone: boolean;
  share_doctype?: string;
  share_name?: string;
  [key: string]: any;
}

export interface PaginationParams {
  limit?: number;
  offset?: number;
  page?: number;
}

export interface SortParams {
  field?: string;
  order?: 'asc' | 'desc';
}

export interface ImportExportResult {
  success: boolean;
  total: number;
  successful: number;
  failed: number | Array<{email?: string, name?: string, error: string}>;
  duration?: number;
  message?: string;
}

export type ExportFormat = 'csv' | 'excel' | 'pdf';

export interface FilterParams {
  search?: string;
  [key: string]: any;
}

// Combinar todos los parámetros comunes
export interface QueryParams extends PaginationParams, SortParams, FilterParams {}
