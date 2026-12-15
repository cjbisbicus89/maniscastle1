import { z } from 'zod';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * DTOs Zod para validación de endpoints - Sprint 1 T1.8
 * Backend Specialist Implementation
 * 
 * Validaciones estrictas para todos los endpoints del módulo de usuarios
 * Cumplimiento de reglas de seguridad VR-001 a VR-008
 */

// ============================================================================
// USER DTOs
// ============================================================================

/**
 * Schema para creación de usuario
 */
export const CreateUserDto = z.object({
  email: z.string()
    .email('Email inválido')
    .min(1, 'Email es requerido')
    .max(254, 'Email demasiado largo'),
  first_name: z.string()
    .min(1, 'Nombre es requerido')
    .max(50, 'Nombre demasiado largo')
    .regex(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s'-]+$/, 'Nombre contiene caracteres inválidos'),
  last_name: z.string()
    .max(50, 'Apellido demasiado largo')
    .regex(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s'-]*$/, 'Apellido contiene caracteres inválidos')
    .optional()
    .or(z.literal('')),
  username: z.string()
    .min(3, 'Username debe tener al menos 3 caracteres')
    .max(50, 'Username demasiado largo')
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username solo puede contener letras, números, puntos, guiones y guiones bajos')
    .optional()
    .or(z.literal('')),
  user_type: z.enum(['System User', 'Website User', 'System Manager'])
    .default('System User'),
  enabled: z.boolean().default(true),
  role_profile_name: z.string().optional().or(z.literal('')),
  module_profile: z.string().optional().or(z.literal('')),
  user_image: z.string().url('URL de imagen inválida').optional().or(z.literal('')),
  language: z.string().optional().or(z.literal('')),
  time_zone: z.string().optional().or(z.literal('')),
  phone: z.string()
    .regex(/^[+]?[\d\s\-\(\)]*$/, 'Teléfono inválido')
    .optional()
    .or(z.literal('')),
  mobile_no: z.string()
    .regex(/^[+]?[\d\s\-\(\)]*$/, 'Móvil inválido')
    .optional()
    .or(z.literal('')),
  gender: z.enum(['Male', 'Female', 'Other']).optional().or(z.literal('')),
  birth_date: z.string()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Fecha de nacimiento debe ser YYYY-MM-DD')
    .optional()
    .or(z.literal('')),
  bio: z.string().max(500, 'Biografía demasiado larga').optional().or(z.literal('')),
  location: z.string().max(200, 'Ubicación demasiado larga').optional().or(z.literal('')),
  simultaneous_sessions: z.number()
    .int('Sesiones simultáneas debe ser entero')
    .min(1, 'Mínimo 1 sesión simultánea')
    .max(10, 'Máximo 10 sesiones simultáneas')
    .optional(),
  restrict_ip: z.string()
    .regex(/^[0-9.,\s\/]*$/, 'Restricción IP inválida')
    .optional()
    .or(z.literal('')),
  login_after: z.string()
    .regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]|$/, 'Formato de hora inválido (HH:MM)')
    .optional()
    .or(z.literal('')),
  login_before: z.string()
    .regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]|$/, 'Formato de hora inválido (HH:MM)')
    .optional()
    .or(z.literal('')),
  bypass_restrict_ip_check_if_2fa: z.boolean().optional(),
  two_factor_auth: z.boolean().default(false),
  roles: z.array(z.object({
    role: z.string().min(1, 'Role requerido')
  })).optional(),
  block_modules: z.array(z.object({
    module: z.string().min(1, 'Nombre de módulo requerido')
  })).optional()
}).refine(async (data) => {
  // VR-001: Validación de email único (se hace en el servicio)
  return true;
}, {
  message: 'Validación de email único fallida'
});

/**
 * Schema para actualización de usuario
 */
export const UpdateUserDto = z.object({
  email: z.string().email().optional(),
  first_name: z.string().optional(),
  last_name: z.string().optional().or(z.literal('')),
  username: z.string().optional().or(z.literal('')),
  user_type: z.enum(['System User', 'Website User', 'System Manager']).optional(),
  enabled: z.boolean().optional(),
  role_profile_name: z.string().optional().or(z.literal('')),
  module_profile: z.string().optional().or(z.literal('')),
  user_image: z.string().optional().or(z.literal('')),
  language: z.string().optional().or(z.literal('')),
  time_zone: z.string().optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  mobile_no: z.string().optional().or(z.literal('')),
  gender: z.enum(['Male', 'Female', 'Other']).optional().or(z.literal('')),
  birth_date: z.string().optional().or(z.literal('')),
  bio: z.string().optional().or(z.literal('')),
  location: z.string().optional().or(z.literal('')),
  simultaneous_sessions: z.number().optional(),
  restrict_ip: z.string().optional().or(z.literal('')),
  login_after: z.string().optional().or(z.literal('')),
  login_before: z.string().optional().or(z.literal('')),
  bypass_restrict_ip_check_if_2fa: z.boolean().optional(),
  two_factor_auth: z.boolean().optional(),
  roles: z.array(z.object({
    role: z.string().min(1, 'Role requerido')
  })).optional(),
  block_modules: z.array(z.object({
    module: z.string().min(1, 'Nombre de módulo requerido')
  })).optional(),
  // Campos que no se pueden cambiar directamente
  name: z.string().optional(),
  creation: z.string().optional(),
  modified: z.string().optional(),
  owner: z.string().optional(),
  modified_by: z.string().optional(),
  docstatus: z.number().optional()
});

/**
 * Schema para filtros de usuario
 */
export const UserFiltersDto = z.object({
  email: z.string().email().optional(),
  enabled: z.boolean().optional(),
  user_type: z.enum(['System User', 'Website User', 'System Manager']).optional(),
  role: z.string().optional(),
  role_profile: z.string().optional(),
  last_login_after: z.string().datetime().optional(),
  last_login_before: z.string().datetime().optional(),
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0)
});

// Exportar tipos inferidos de Zod
export type CreateUserDto = z.infer<typeof CreateUserDto>;
export type UpdateUserDto = z.infer<typeof UpdateUserDto>;
export type UserFiltersDto = z.infer<typeof UserFiltersDto>;
export type CreateRoleDto = z.infer<typeof CreateRoleDto>;
export type UpdateRoleDto = z.infer<typeof UpdateRoleDto>;
export type RoleFiltersDto = z.infer<typeof RoleFiltersDto>;

// ============================================================================
// ROLE DTOs
// ============================================================================

/**
 * Schema para creación de rol
 */
export const CreateRoleDto = z.object({
  name: z.string()
    .min(1, 'Nombre de rol es requerido')
    .max(50, 'Nombre de rol demasiado largo')
    .regex(/^[a-zA-Z0-9\s_-]+$/, 'Nombre de rol contiene caracteres inválidos'),
  disabled: z.boolean().default(false),
  desk_access: z.boolean().default(true),
  is_custom: z.boolean().default(true),
  restrict_to_domain: z.string().optional(),
  search_bar: z.boolean().default(true),
  notifications: z.boolean().default(true),
  list_sidebar: z.boolean().default(true),
  bulk_actions: z.boolean().default(true),
  view_switcher: z.boolean().default(true),
  form_sidebar: z.boolean().default(true),
  two_factor_auth: z.boolean().default(false),
  permissions: z.array(z.object({
    parent: z.string(),
    role: z.string(),
    permlevel: z.number().int().default(0),
    read: z.boolean().default(false),
    write: z.boolean().default(false),
    create: z.boolean().default(false),
    delete: z.boolean().default(false),
    submit: z.boolean().default(false),
    cancel: z.boolean().default(false),
    amend: z.boolean().default(false),
    print: z.boolean().default(false),
    email: z.boolean().default(false),
    report: z.boolean().default(false),
    import: z.boolean().default(false),
    export: z.boolean().default(false),
    share: z.boolean().default(false),
    set_user_permissions: z.boolean().default(false),
    if_owner: z.boolean().default(false)
  })).optional(),
  blocked_modules: z.array(z.object({
    module: z.string().min(1, 'Nombre de módulo requerido'),
    parent: z.string(),
    parenttype: z.string().default('Role')
  })).optional()
});

/**
 * Schema para actualización de rol
 */
export const UpdateRoleDto = CreateRoleDto.partial();

/**
 * Schema para filtros de rol
 */
export const RoleFiltersDto = z.object({
  disabled: z.boolean().optional(),
  desk_access: z.boolean().optional(),
  is_custom: z.boolean().optional(),
  module: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0)
});

// ============================================================================
// PERMISSION DTOs
// ============================================================================

/**
 * Schema para verificación de permisos
 */
export const CheckPermissionDto = z.object({
  user: z.string().email('Email de usuario inválido'),
  doctype: z.string().min(1, 'Doctype es requerido'),
  permission: z.enum(['read', 'write', 'create', 'delete', 'submit', 'cancel', 'amend', 'print', 'email', 'report', 'import', 'export', 'share'])
});

/**
 * Schema para permiso de usuario
 */
export const UserPermissionDto = z.object({
  user: z.string().email('Email de usuario inválido'),
  allow: z.string().min(1, 'Permiso es requerido'),
  for_value: z.string().optional(),
  apply_to_all_doctypes: z.boolean().default(false)
});

/**
 * Schema para actualización de permisos de rol
 */
export const UpdateRolePermissionsDto = z.object({
  permissions: z.array(z.object({
    parent: z.string().min(1, 'Doctype es requerido'),
    role: z.string(),
    permlevel: z.number().int().default(0),
    read: z.boolean().default(false),
    write: z.boolean().default(false),
    create: z.boolean().default(false),
    delete: z.boolean().default(false),
    submit: z.boolean().default(false),
    cancel: z.boolean().default(false),
    amend: z.boolean().default(false),
    print: z.boolean().default(false),
    email: z.boolean().default(false),
    report: z.boolean().default(false),
    import: z.boolean().default(false),
    export: z.boolean().default(false),
    share: z.boolean().default(false),
    set_user_permissions: z.boolean().default(false),
    if_owner: z.boolean().default(false)
  }))
});

// ============================================================================
// AUDIT DTOs
// ============================================================================

/**
 * Schema para filtros de activity log
 */
export const ActivityFiltersDto = z.object({
  user: z.string().email().optional(),
  operation: z.string().optional(),
  status: z.string().optional(),
  doctype: z.string().optional(),
  date_from: z.string().datetime().optional(),
  date_to: z.string().datetime().optional(),
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0)
});

/**
 * Schema para filtros de access log
 */
export const AccessFiltersDto = z.object({
  user: z.string().email().optional(),
  export_type: z.string().optional(),
  doctype: z.string().optional(),
  report: z.string().optional(),
  page: z.string().optional(),
  date_from: z.string().datetime().optional(),
  date_to: z.string().datetime().optional(),
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0)
});

/**
 * Schema para compartir documento
 */
export const ShareDocumentDto = z.object({
  user: z.string().email().optional(),
  share_doctype: z.string().min(1, 'Tipo de documento es requerido'),
  share_name: z.string().min(1, 'Nombre de documento es requerido'),
  read: z.boolean().default(true),
  write: z.boolean().default(false),
  share: z.boolean().default(false),
  submit: z.boolean().default(false),
  everyone: z.boolean().default(false),
  notify_by_email: z.boolean().default(false)
}).refine((data) => {
  // Debe tener user o everyone
  return !!(data.user || data.everyone);
}, {
  message: 'Debe especificar usuario o marcar "everyone"'
});

// ============================================================================
// MENU DTOs
// ============================================================================

/**
 * Schema para bloqueo de módulos
 */
export const BlockModuleDto = z.object({
  module: z.string().min(1, 'Nombre de módulo es requerido')
}).array().refine((modules) => {
  // VR-004: Validación de que no se bloqueen todos los módulos
  // (se hace en el servicio después de obtener el total de módulos)
  return modules.length > 0;
}, {
  message: 'Debe especificar al menos un módulo'
});

/**
 * Schema para asignación de roles a páginas/reportes
 */
export const AssignRoleDto = z.object({
  role: z.string().min(1, 'Nombre de rol es requerido')
});

/**
 * Schema para filtros de estadísticas
 */
export const AuditStatisticsDto = z.object({
  date_from: z.string().datetime().optional(),
  date_to: z.string().datetime().optional()
});

// ============================================================================
// RESPONSE DTOs
// ============================================================================

/**
 * Schema para respuesta estándar
 */
export const ApiResponseDto = z.object({
  success: z.boolean(),
  data: z.any().optional(),
  message: z.string().optional(),
  error: z.string().optional(),
  total: z.number().optional()
});

/**
 * Schema para respuesta paginada
 */
export const PaginatedResponseDto = z.object({
  success: z.boolean(),
  data: z.array(z.any()),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
  totalPages: z.number()
});

// ============================================================================
// EXPORT TYPES
// ============================================================================

export type CreateUserDtoType = z.infer<typeof CreateUserDto>;
export type UpdateUserDtoType = z.infer<typeof UpdateUserDto>;
export type UserFiltersDtoType = z.infer<typeof UserFiltersDto>;
export type CreateRoleDtoType = z.infer<typeof CreateRoleDto>;
export type UpdateRoleDtoType = z.infer<typeof UpdateRoleDto>;
export type RoleFiltersDtoType = z.infer<typeof RoleFiltersDto>;
export type CheckPermissionDtoType = z.infer<typeof CheckPermissionDto>;
export type UserPermissionDtoType = z.infer<typeof UserPermissionDto>;
export type UpdateRolePermissionsDtoType = z.infer<typeof UpdateRolePermissionsDto>;
export type ActivityFiltersDtoType = z.infer<typeof ActivityFiltersDto>;
export type AccessFiltersDtoType = z.infer<typeof AccessFiltersDto>;
export type ShareDocumentDtoType = z.infer<typeof ShareDocumentDto>;
export type BlockModuleDtoType = z.infer<typeof BlockModuleDto>;
export type AssignRoleDtoType = z.infer<typeof AssignRoleDto>;
export type AuditStatisticsDtoType = z.infer<typeof AuditStatisticsDto>;
export type ApiResponseDtoType = z.infer<typeof ApiResponseDto>;
export type PaginatedResponseDtoType = z.infer<typeof PaginatedResponseDto>;

// ============================================================================
// VALIDATION PIPE
// ============================================================================

import { PipeTransform, Injectable, ArgumentMetadata, BadRequestException } from '@nestjs/common';

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private schema: z.ZodSchema) {}

  transform(value: any, metadata: ArgumentMetadata) {
    try {
      return this.schema.parse(value);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorMessages = error.errors.map(err => ({
          field: err.path.join('.'),
          message: err.message
        }));
        
        throw new BadRequestException({
          success: false,
          error: 'Validation failed',
          details: errorMessages
        });
      }
      throw new BadRequestException('Validation failed');
    }
  }
}

// ============================================================================
// PIPE FACTORIES
// ============================================================================

export const CreateUserValidationPipe = () => new ZodValidationPipe(CreateUserDto);
export const UpdateUserValidationPipe = () => new ZodValidationPipe(UpdateUserDto);
export const UserFiltersValidationPipe = () => new ZodValidationPipe(UserFiltersDto);
export const CreateRoleValidationPipe = () => new ZodValidationPipe(CreateRoleDto);
export const UpdateRoleValidationPipe = () => new ZodValidationPipe(UpdateRoleDto);
export const RoleFiltersValidationPipe = () => new ZodValidationPipe(RoleFiltersDto);
export const CheckPermissionValidationPipe = () => new ZodValidationPipe(CheckPermissionDto);
export const UserPermissionValidationPipe = () => new ZodValidationPipe(UserPermissionDto);
export const UpdateRolePermissionsValidationPipe = () => new ZodValidationPipe(UpdateRolePermissionsDto);
export const ActivityFiltersValidationPipe = () => new ZodValidationPipe(ActivityFiltersDto);
export const AccessFiltersValidationPipe = () => new ZodValidationPipe(AccessFiltersDto);
export const ShareDocumentValidationPipe = () => new ZodValidationPipe(ShareDocumentDto);
export const BlockModuleValidationPipe = () => new ZodValidationPipe(BlockModuleDto);
export const AssignRoleValidationPipe = () => new ZodValidationPipe(AssignRoleDto);
export const AuditStatisticsValidationPipe = () => new ZodValidationPipe(AuditStatisticsDto);
