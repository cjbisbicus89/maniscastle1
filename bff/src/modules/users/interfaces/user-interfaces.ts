// ERP Frutos Secos - User Administration Module
// TypeScript Interfaces - Sprint 1 T1.1
// Backend Specialist Implementation

// Re-exportar tipos de DTOs para uso en frontend
export type { CreateUserDto, UpdateUserDto, UserFiltersDto } from '../dto/user-validation.dto';

// ============================================================================
// INTERFACES PRINCIPALES - BASE DE DATOS
// ============================================================================

/**
 * User Interface - DocType principal de ERPNext
 * Basado en investigación real de ERPNext v15.33.0
 */
export interface User {
  name: string;                    // Primary key (email)
  email: string;                   // Email único (login)
  first_name: string;               // Nombre
  last_name?: string;              // Apellido opcional
  full_name: string;               // Nombre completo
  username?: string;               // Username único
  user_type: 'System User' | 'Website User' | 'System Manager';
  enabled: boolean;                 // Usuario activo/inactivo
  role_profile_name?: string;      // Role Profile asignado
  module_profile?: string;          // Module Profile asignado
  user_image?: string;              // URL de avatar
  language?: string;                // Idioma preferido
  time_zone?: string;               // Timezone
  phone?: string;                   // Teléfono
  mobile_no?: string;               // Móvil
  gender?: 'Male' | 'Female' | 'Other';
  birth_date?: string;              // Fecha de nacimiento
  bio?: string;                     // Biografía
  location?: string;                // Ubicación
  
  // Configuración de seguridad
  simultaneous_sessions?: number;   // Sesiones simultáneas permitidas
  restrict_ip?: string;             // Restricción por IP
  login_after?: string;             // Horario permitido (desde)
  login_before?: string;            // Horario permitido (hasta)
  bypass_restrict_ip_check_if_2fa?: boolean;
  two_factor_auth?: boolean;         // 2FA activado (campo real verificado)
  
  // Auditoría
  last_active?: string;             // Última actividad
  last_login?: string;              // Último login
  last_ip?: string;                 // Última IP
  
  // Relaciones (child tables)
  roles: HasRole[];
  user_emails: UserEmail[];
  social_logins: UserSocialLogin[];
  user_permissions: UserPermission[];
  block_modules: BlockModule[];     // Módulos bloqueados para este usuario
  
  // Metadatos ERPNext
  creation: string;                 // Timestamp creación
  modified: string;                 // Timestamp modificación
  owner?: string;                   // Creador
  modified_by?: string;             // Modificado por
  docstatus: number;                // Status del documento
}

/**
 * BlockModule Interface - Child table del User
 * Módulos bloqueados específicamente para un usuario
 */
export interface BlockModule {
  parent: string;       // email del usuario
  module: string;       // nombre del módulo (e.g. 'Stock', 'Accounts')
  parenttype: string;   // siempre 'User'
}

/**
 * Role Interface - DocType de roles de ERPNext
 */
export interface Role {
  name: string;                    // Nombre del rol
  disabled: boolean;               // Rol deshabilitado
  desk_access: boolean;            // Acceso al desk
  is_custom: boolean;              // Rol personalizado
  restrict_to_domain?: string;      // Restricción por dominio
  
  // Configuración UI
  search_bar?: boolean;             // Barra de búsqueda
  notifications?: boolean;          // Notificaciones
  list_sidebar?: boolean;            // Sidebar en listados
  bulk_actions?: boolean;            // Acciones masivas
  view_switcher?: boolean;          // Switcher de vistas
  form_sidebar?: boolean;            // Sidebar en formularios
  two_factor_auth?: boolean;         // 2FA requerido
  
  // Relaciones
  permissions: DocPerm[];          // Permisos por doctype
  blocked_modules: BlockModule[];  // Módulos bloqueados para el rol
  
  // Metadatos
  creation: string;
  modified: string;
}

/**
 * DocPerm Interface - Permisos de rol por doctype
 * Corazón del sistema de permisos de ERPNext
 */
export interface DocPerm {
  parent: string;       // Role name
  role: string;         // Role name (repetido)
  permlevel: number;    // Nivel de permiso (0 = nivel base)
  read: boolean;        // Permiso de lectura
  write: boolean;       // Permiso de escritura
  create: boolean;      // Permiso de creación
  delete: boolean;      // Permiso de eliminación
  submit: boolean;      // Permiso de submit
  cancel: boolean;      // Permiso de cancel
  amend: boolean;       // Permiso de enmienda
  print: boolean;       // Permiso de impresión
  email: boolean;       // Permiso de email
  report: boolean;      // Permiso de reportes
  import: boolean;      // Permiso de importación
  export: boolean;      // Permiso de exportación
  share: boolean;       // Permiso de compartir
  set_user_permissions: boolean; // Permiso de setear permisos de usuario
  if_owner: boolean;    // Solo si es owner
}

/**
 * Has Role Interface - Tabla intermedia User ↔ Role
 */
export interface HasRole {
  parent: string;       // User email
  role: string;         // Role name
  parenttype: string;   // 'User'
}

/**
 * User Permission Interface - Permisos granulares por usuario
 */
export interface UserPermission {
  name: string;                    // Primary key
  user: string;                    // User email
  allow: string;                   // DocType o permiso específico
  for_value?: string;              // Valor del permiso (documento específico)
  applicable_for?: string;         // DocType aplicable
  is_default?: boolean;            // Es permiso por defecto
  hide_descendants?: boolean;      // Ocultar documentos descendientes
  creation?: string;               // Timestamp creación
  modified?: string;               // Timestamp modificación
  owner?: string;                  // Creador
  modified_by?: string;            // Modificado por
}

// ============================================================================
// INTERFACES DE AUDITORÍA
// ============================================================================

/**
 * ActivityLog Interface - Registro de actividades del sistema
 */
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

/**
 * DocShare Interface - Sistema de sharing de documentos
 */
export interface DocShare {
  name: string;                    // Primary key
  user?: string;                   // Usuario con quien se comparte
  share_doctype: string;            // Tipo de documento
  share_name: string;               // Documento específico
  read: boolean;
  write: boolean;
  share: boolean;
  everyone: boolean;
  [key: string]: any;
}

// ============================================================================
// INTERFACES DE MENÚ Y NAVEGACIÓN
// ============================================================================

/**
 * MenuPage Interface - Páginas del sistema con control de acceso
 */
export interface MenuPage {
  name: string;            // ID interno (e.g. 'permission-manager')
  title: string;           // Título visible (e.g. 'Role Permissions Manager')
  module: string;          // Módulo al que pertenece (e.g. 'Core')
  standard: 'Yes' | 'No'; // Si es página estándar del sistema
  system_page: boolean;
  icon?: string;
  roles: HasRole[];        // Roles que pueden acceder (vacío = todos)
}

/**
 * MenuReport Interface - Reportes con control de acceso
 */
export interface MenuReport {
  name: string;            // ID del reporte
  report_name: string;     // Nombre visible
  ref_doctype: string;     // DocType base del reporte
  module: string;          // Módulo al que pertenece
  is_standard: 'Yes' | 'No';
  report_type: 'Report Builder' | 'Script Report' | 'Query Report';
  disabled: boolean;
  roles: HasRole[];        // Roles que pueden ejecutar (vacío = todos)
}

/**
 * ModuleDef Interface - Definición de módulos del sistema
 */
export interface ModuleDef {
  name: string;       // Nombre del módulo (e.g. 'Stock')
  module_name: string;
  app_name: string;   // 'frappe' o 'erpnext'
  custom: boolean;
}

// ============================================================================
// INTERFACES ADICIONALES
// ============================================================================

/**
 * UserEmail Interface - Emails adicionales del usuario
 */
export interface UserEmail {
  parent: string;           // User email
  email_account: string;    // Cuenta de email
  email_id: string;        // Email adicional
  awaiting_password: boolean;
  used_oauth: boolean;
  enable_outgoing: boolean;
}

/**
 * UserSocialLogin Interface - Configuración de logins sociales
 */
export interface UserSocialLogin {
  parent: string;     // User email
  provider: string;  // Proveedor social
  username: string;  // Username del proveedor
  userid: string;    // User ID del proveedor
}

// ============================================================================
// INTERFACES DE TEMPLATES
// ============================================================================

/**
 * User Template - Para operaciones de template
 */
export interface UserTemplate {
  id: string;
  name: string;
  description: string;
  user_type: 'System User' | 'Website User' | 'System Manager';
  enabled: boolean;
  default_roles: string[];
  permissions: {
    module: string;
    permissions: string[];
  }[];
  // UI permissions array
  ui_permissions?: {
    doctype: string;
    read: boolean;
    write: boolean;
    create: boolean;
    delete: boolean;
    submit: boolean;
    cancel: boolean;
    amend: boolean;
    print: boolean;
    email: boolean;
    report: boolean;
    import: boolean;
    export: boolean;
    share: boolean;
    set_user_permissions: boolean;
    if_owner: boolean;
  }[];
  two_factor_auth?: boolean;
  is_standard?: boolean;
  roles?: string[];
  block_modules?: string[];
  restrict_ip?: string;
  login_after?: string;
  login_before?: string;
  location?: string;
  simultaneous_sessions?: number;
  bypass_restrict_ip_check_if_2fa?: boolean;
  role_profile_name?: string;
  module_profile?: string;
  created_at: string;
  updated_at: string;
  [key: string]: any;
}

/**
 * Role Template - Para operaciones de template
 */
export interface RoleTemplate {
  id: string;
  name: string;
  description: string;
  desk_access: boolean;
  is_custom: boolean;
  disabled: boolean;
  default_permissions: {
    doctype: string;
    permissions: string[];
  }[];
  blocked_modules?: string[];
  // UI Properties
  list_sidebar?: boolean;
  bulk_actions?: boolean;
  view_switcher?: boolean;
  form_sidebar?: boolean;
  search_bar?: boolean;
  notifications?: boolean;
  two_factor_auth?: boolean;
  restrict_to_domain?: string;
  permissions?: string[];
  created_at: string;
  updated_at: string;
  [key: string]: any;
}

/**
 * ApiResponse - Respuesta estándar de API
 */
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  total?: number;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  pagination?: {
    page: number;
    limit: number;
    total?: number;
    totalPages: number;
  };
}

// ============================================================================
// INTERFACES DE EVENTOS (NATS)
// ============================================================================

/**
 * UserEvent Interface - Eventos de usuario para NATS
 */
export interface UserEvent {
  type: 'user_created' | 'user_updated' | 'user_deleted' | 'user_enabled' | 'user_disabled' | string;
  payload: {
    user?: User | string;
    timestamp?: string;
    triggered_by: string;
    [key: string]: any;
  };
}

/**
 * RoleEvent Interface - Eventos de roles para NATS
 */
export interface RoleEvent {
  type: 'role_created' | 'role_updated' | 'role_deleted' | 'role_assigned' | 'role_removed' | string;
  payload: {
    role?: Role | string;
    user?: string;
    timestamp?: string;
    triggered_by: string;
    [key: string]: any;
  };
}

/**
 * PermissionEvent Interface - Eventos de permisos para NATS
 */
export interface PermissionEvent {
  type: 'permission_granted' | 'permission_revoked' | 'permission_updated';
  payload: {
    target_type: 'user' | 'role';
    target_name: string; // email del usuario o nombre del rol
    doctype: string;
    permissions: string[];
    timestamp: string;
    triggered_by: string;
  };
}

/**
 * WebhookEvent Interface - Eventos de webhook para NATS
 */
export interface WebhookEvent {
  type: 'webhook_created' | 'webhook_updated' | 'webhook_deleted' | 
        'webhook_completed' | 'webhook_failed';
  payload: {
    webhook?: any;
    webhookId?: string;
    executionId?: string;
    error?: string;
    timestamp: string;
    triggered_by: string;
  };
}

/**
 * WorkflowEvent Interface - Eventos de workflow para NATS
 */
export interface WorkflowEvent {
  type: 'workflow_created' | 'workflow_updated' | 'workflow_deleted' | 
        'workflow_execution_started' | 'workflow_execution_completed' | 
        'workflow_execution_failed' | 'workflow_execution_cancelled' |
        'workflow_template_created';
  payload: {
    workflow?: any;
    execution?: any;
    template?: any;
    createdBy?: string;
    cancelledBy?: string;
    error?: string;
    timestamp: string;
    triggered_by: string;
  };
}

// ============================================================================
// INTERFACES DE FILTROS Y DTOs
// ============================================================================

/**
 * UserFilters Interface - Filtros para listado de usuarios
 */
export interface UserFilters {
  search?: string;
  email?: string;
  username?: string;
  enabled?: boolean;
  user_type?: string;
  role?: string;
  role_profile?: string;
  last_login_after?: string;
  last_login_before?: string;
  limit?: number;
  offset?: number;
}

/**
 * RoleFilters Interface - Filtros para listado de roles
 */
export interface RoleFilters {
  disabled?: boolean;
  desk_access?: boolean;
  is_custom?: boolean;
  module?: string;
  limit?: number;
  offset?: number;
}

/**
 * ActivityFilters Interface - Filtros para activity logs
 */
export interface ActivityFilters {
  user?: string;
  operation?: string;
  status?: string;
  doctype?: string;
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
}

/**
 * AccessFilters Interface - Filtros para access logs
 */
export interface AccessFilters {
  user?: string;
  export_type?: string;
  doctype?: string;
  report?: string;
  page?: string;
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
}

// ============================================================================
// TIPOS ADICIONALES PARA MÓDULOS SPRINT 2-4
// ============================================================================

export type ValidationSeverity = 'error' | 'warning' | 'info';

export interface ValidationRule {
  field: string;
  rule: string;
  message: string;
  severity?: ValidationSeverity;
  [key: string]: any;
}

export interface ValidationResult {
  valid: boolean;
  errors: Array<{ field: string; message: string; severity?: ValidationSeverity; rule?: string }>;
  warnings?: Array<{ field: string; message: string; severity?: ValidationSeverity; rule?: string }>;
  rules?: ValidationRule[];
  [key: string]: any;
}

export interface ShareFilters {
  doctype?: string;
  user?: string;
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
  [key: string]: any;
}

export interface BulkOperation {
  id?: string;
  type: string;
  targets?: string[];
  data?: Record<string, any>;
  status?: string;
  total?: number;
  successful?: any[];
  failed?: any[];
  warnings?: any[];
  createdBy?: string;
  createdAt?: string;
  [key: string]: any;
}

export interface BulkOperationResult<T = any> {
  operationId?: string;
  total?: number;
  successful?: any[];
  failed?: any[];
  warnings?: any[];
  errors?: Array<{ target: string; error: string }>;
  operation?: BulkOperation;
  [key: string]: any;
}

export type ExportFormat = 'csv' | 'xlsx' | 'json' | 'pdf';

export interface ImportPreview {
  headers: string[];
  rows: any[][];
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors?: Array<{ row: number; message: string }>;
  [key: string]: any;
}

export interface ImportExportResult {
  success: boolean;
  processed: number;
  failed: number;
  errors?: string[];
  fileUrl?: string;
  [key: string]: any;
}

export interface ModuleProfile {
  id?: string;
  name: string;
  description?: string;
  modules: string[];
  blockedModules?: string[];
  isActive?: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedAt?: string;
  [key: string]: any;
}

// UserType Interface - Tipos de Usuario
export interface UserType {
  name: string;
  is_standard: boolean;
  role?: string;
  creation?: string;
  modified?: string;
  owner?: string;
  modified_by?: string;
  [key: string]: any;
}

export interface UserTypeFilters {
  search?: string;
  is_standard?: boolean;
  limit?: number;
  offset?: number;
  [key: string]: any;
}

// UserPermission Filters
export interface UserPermissionFilters {
  search?: string;
  user?: string;
  allow?: string;
  applicable_for?: string;
  is_default?: boolean;
  limit?: number;
  offset?: number;
  [key: string]: any;
}

// UserPermission Event
export interface UserPermissionEvent {
  type: 'permission_granted' | 'permission_revoked' | 'permission_updated';
  payload: {
    target_type: 'user' | 'role';
    target_name: string;
    doctype: string;
    permissions: string[];
    timestamp: string;
    triggered_by: string;
  };
}

// Menu Management Interfaces
export interface ModuleDef {
  name: string;
  module_name: string;
  app_name: string;
  custom: boolean;
  [key: string]: any;
}

export interface MenuPage {
  name: string;
  title: string;
  module: string;
  standard: 'Yes' | 'No';
  system_page: boolean;
  icon?: string;
  roles: HasRole[];
  [key: string]: any;
}

export interface MenuReport {
  name: string;
  report_name: string;
  ref_doctype: string;
  module: string;
  is_standard: 'Yes' | 'No';
  report_type: 'Report Builder' | 'Script Report' | 'Query Report';
  disabled: boolean;
  roles: HasRole[];
  [key: string]: any;
}

export interface EffectiveMenuForUser {
  modules: ModuleDef[];
  pages: MenuPage[];
  reports: MenuReport[];
  [key: string]: any;
}

export type CreateModuleProfileDtoType = Omit<ModuleProfile, 'id' | 'createdAt' | 'updatedAt'>;
export type UpdateModuleProfileDtoType = Partial<CreateModuleProfileDtoType>;

// ============================================================================
// EXPORTS
// ============================================================================

// All interfaces already exported with 'export interface' above
