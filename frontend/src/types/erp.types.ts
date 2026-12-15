/**
 * @fileoverview Tipos Core del ERP Frutos Secos
 * @description Definiciones de tipos basadas en DTOs del BFF NestJS
 * @module types/erp.types
 */

// ============================================================================
// INTERFACES PRINCIPALES - ENTIDADES ERPNext
// ============================================================================

/**
 * Usuario del Sistema - DocType User de ERPNext
 * Basado en investigación real de ERPNext v15.33.0
 */
export interface User {
  name: string;
  email: string;
  first_name: string;
  last_name?: string;
  full_name: string;
  username?: string;
  user_type: 'System User' | 'Website User' | 'System Manager';
  enabled: boolean;
  role_profile_name?: string;
  module_profile?: string;
  user_image?: string;
  language?: string;
  time_zone?: string;
  phone?: string;
  mobile_no?: string;
  gender?: 'Male' | 'Female' | 'Other';
  birth_date?: string;
  bio?: string;
  location?: string;
  simultaneous_sessions?: number;
  restrict_ip?: string;
  login_after?: string;
  login_before?: string;
  bypass_restrict_ip_check_if_2fa?: boolean;
  two_factor_auth?: boolean;
  last_active?: string;
  last_login?: string;
  last_ip?: string;
  roles: HasRole[];
  user_emails: UserEmail[];
  social_logins: UserSocialLogin[];
  creation?: string;
  modified?: string;
  modified_by?: string;
  owner?: string;
}

/**
 * Asignación de Rol a Usuario - Child Table Has Role
 */
export interface HasRole {
  name?: string;
  role: string;
  parent?: string;
  parentfield?: string;
  parenttype?: string;
}

/**
 * Email adicional de Usuario - Child Table User Email
 */
export interface UserEmail {
  name?: string;
  email_address: string;
  parent?: string;
  parentfield?: string;
  parenttype?: string;
}

/**
 * Login Social de Usuario - Child Table User Social Login
 */
export interface UserSocialLogin {
  name?: string;
  provider: string;
  userid?: string;
  username?: string;
  email?: string;
  access_token?: string;
  parent?: string;
  parentfield?: string;
  parenttype?: string;
}

/**
 * Rol del Sistema - DocType Role
 */
export interface Role {
  name: string;
  role_name: string;
  desk_access: boolean;
  two_factor_auth?: boolean;
  home_page?: string;
  restrict_to_domain?: string;
  disabled: boolean;
  is_custom?: boolean;
  creation?: string;
  modified?: string;
  modified_by?: string;
  owner?: string;
}

/**
 * Perfil de Rol - DocType Role Profile
 */
export interface RoleProfile {
  name: string;
  role_profile: string;
  disabled: boolean;
  is_standard?: boolean;
  creation?: string;
  modified?: string;
}

/**
 * Perfil de Módulo - DocType Module Profile
 */
export interface ModuleProfile {
  name: string;
  module_profile_name: string;
  disabled: boolean;
  is_standard?: boolean;
  creation?: string;
  modified?: string;
}

/**
 * Definición de Módulo - DocType Module Def
 */
export interface ModuleDef {
  name: string;
  module_name: string;
  app_name: string;
  custom?: boolean;
}

/**
 * Página de Menú - DocType Page
 */
export interface MenuPage {
  name: string;
  title: string;
  module?: string;
  icon?: string;
  restrict_to_domain?: string;
  creation?: string;
  modified?: string;
}

/**
 * Reporte - DocType Report
 */
export interface MenuReport {
  name: string;
  report_name: string;
  report_type: 'Report Builder' | 'Query Report' | 'Script Report' | 'Custom Report';
  ref_doctype?: string;
  module?: string;
  is_standard?: boolean;
  creation?: string;
  modified?: string;
}

/**
 * Permiso de Documento - DocType DocPerm
 */
export interface DocPermission {
  name?: string;
  parent?: string;
  role: string;
  permlevel: number;
  read?: boolean;
  write?: boolean;
  create?: boolean;
  delete?: boolean;
  submit?: boolean;
  cancel?: boolean;
  amend?: boolean;
  report?: boolean;
  export?: boolean;
  import?: boolean;
  share?: boolean;
  print?: boolean;
  email?: boolean;
  if_owner?: boolean;
  select?: boolean;
  set_user_permissions?: boolean;
}

// ============================================================================
// RESPUESTAS API
// ============================================================================

/**
 * Respuesta estándar de API
 */
export interface ApiResponse<T> {
  data?: T;
  success: boolean;
  message?: string;
  error?: string;
  total?: number;
  limit?: number;
  offset?: number;
}

/**
 * Paginación
 */
export interface PaginationParams {
  limit?: number;
  offset?: number;
  page?: number;
}

/**
 * Ordenamiento
 */
export interface SortParams {
  field?: string;
  order?: 'asc' | 'desc';
}

/**
 * Filtros
 */
export interface FilterParams {
  search?: string;
  [key: string]: any;
}

/**
 * Parámetros de consulta combinados
 */
export interface QueryParams extends PaginationParams, SortParams, FilterParams {}

// ============================================================================
// IMPORT/EXPORT
// ============================================================================

/**
 * Formato de exportación
 */
export type ExportFormat = 'csv' | 'excel' | 'json' | 'pdf';

/**
 * Resultado de Importación
 */
export interface ImportResult {
  success: boolean;
  total: number;
  created: number;
  updated: number;
  skipped: number;
  failed: number | Array<{row: number; error: string; data?: any}>;
  errors?: Array<{row: number; error: string; data?: any}>;
  message?: string;
  duration?: number;
}

/**
 * Resultado de Exportación
 */
export interface ExportResult {
  success: boolean;
  data: Blob;
  filename: string;
  mimeType: string;
  totalRecords: number;
}

/**
 * Datos de Preview de Importación
 */
export interface ImportPreview {
  valid: boolean;
  totalRows: number;
  headers: string[];
  sampleData: any[];
  errors?: string[];
  warnings?: string[];
}

/**
 * Filtros de Importación
 */
export interface ImportFilters {
  skipDuplicates?: boolean;
  updateExisting?: boolean;
  sendWelcomeEmail?: boolean;
}

/**
 * Filtros de Exportación
 */
export interface ExportFilters {
  enabled?: boolean;
  user_type?: string;
  roles?: string[];
  disabled?: boolean;
  is_custom?: boolean;
  limit?: number;
}

// ============================================================================
// VALIDACIONES
// ============================================================================

/**
 * Severidad de validación
 */
export type ValidationSeverity = 'error' | 'warning' | 'info';

/**
 * Resultado de validación
 */
export interface ValidationResult {
  rule: string;
  passed: boolean;
  message?: string;
  severity: ValidationSeverity;
  context?: Record<string, any>;
}

// ============================================================================
// COMPONENTES UI
// ============================================================================

/**
 * Props base para componentes
 */
export interface BaseComponentProps {
  className?: string;
  children?: React.ReactNode;
}

/**
 * Estado de carga
 */
export type LoadingState = 'idle' | 'loading' | 'success' | 'error';

/**
 * Modo de visualización
 */
export type ViewMode = 'list' | 'grid' | 'table';

// Re-exportar todo desde el archivo original para compatibilidad
export * from './user.types';
