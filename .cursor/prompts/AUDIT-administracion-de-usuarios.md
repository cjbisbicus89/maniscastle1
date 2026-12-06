# 🔍 AUDITORÍA EXHAUSTIVA - administracion-de-usuarios.md

## INSTRUCCIONES PARA EL AGENTE AUDITOR

**Objetivo:** Recorrer CADA elemento especificado en `administracion-de-usuarios.md` y verificar si está implementado en el código real del workspace.

**⚠️ REGLAS DEL AUDITOR:**
1. **NO implementes nada.** Solo audita y reporta.
2. **Lee PROJECT_CONTEXT.md ANTES de empezar** (regla no negociable de AGENTS.md).
3. **Busca en el código real**, no confíes en reportes previos ni en comentarios "✅ COMPLETADO".
4. **Para cada ítem**, indica: ✅ IMPLEMENTADO | ⚠️ PARCIAL | ❌ FALTANTE | 🔴 VIOLACIÓN
5. **Para cada ⚠️/❌/🔴**, indica exactamente QUÉ falta y en qué archivo debería estar.
6. **Al final**, genera un resumen con porcentaje real de completitud.

---

## CHECKLIST DE AUDITORÍA

### FASE 0: ARQUITECTURA (CRÍTICO - VERIFICAR PRIMERO)

#### 0.1 Regla BFF como Única Puerta de Entrada
- [ ] **Frontend NUNCA llama directamente a ERPNext (localhost:8000 o erpnext-app:8000)**
  - Buscar en `C:\ERP\frontend\src\` cualquier referencia a `localhost:8000`, `localhost:8000`, `erpnext-app`, `/api/resource/`, `/api/method/frappe.`
  - Si existe → 🔴 VIOLACIÓN CRÍTICA
- [ ] **Todos los servicios BFF usan `ErpNextClientService`** (no conexión directa a Redis, PostgreSQL, etc.)
  - Buscar en `C:\ERP\bff\src\` imports de `ioredis`, `redis`, `pg`, `typeorm` que NO sean via el BFF client
  - Verificar `cache.service.ts` NO usa Redis directamente
- [ ] **Tests mockean el BFF, no ERPNext directamente**
  - Buscar en archivos `*.spec.ts` referencias directas a ERPNext API
- [ ] **Credenciales NO hardcodeadas en código**
  - Buscar en todo el workspace: passwords, api_key, api_secret en código fuente (NO en .env)

---

### FASE 1: DATA MODELS / INTERFACES TypeScript

#### 1.1 Interfaces Backend (`C:\ERP\bff\src\modules\users\interfaces\`)
Verificar que CADA interface exista con TODOS sus campos:

- [ ] **User** interface con campos: `name`, `email`, `first_name`, `last_name`, `full_name`, `username`, `user_type` (union type 3 valores), `enabled`, `role_profile_name`, `module_profile`, `user_image`, `language`, `time_zone`, `phone`, `mobile_no`, `gender` (union type), `birth_date`, `bio`, `location`, `simultaneous_sessions`, `restrict_ip`, `login_after`, `login_before`, `bypass_restrict_ip_check_if_2fa`, `two_factor_auth`, `last_active`, `last_login`, `last_ip`, `roles` (HasRole[]), `user_emails` (UserEmail[]), `social_logins` (UserSocialLogin[]), `user_permissions` (UserPermission[]), `block_modules` (BlockModule[]), `creation`, `modified`, `owner`, `modified_by`, `docstatus`

- [ ] **Role** interface con campos: `name`, `disabled`, `desk_access`, `is_custom`, `restrict_to_domain`, `search_bar`, `notifications`, `list_sidebar`, `bulk_actions`, `view_switcher`, `form_sidebar`, `two_factor_auth`, `permissions` (DocPerm[]), `blocked_modules` (BlockModule[]), `creation`, `modified`

- [ ] **DocPerm** interface con campos: `parent`, `role`, `permlevel`, `read`, `write`, `create`, `delete`, `submit`, `cancel`, `amend`, `print`, `email`, `report`, `import`, `export`, `share`, `set_user_permissions`, `if_owner`

- [ ] **UserPermission** interface con campos: `name`, `user`, `allow`, `for_value`, `applicable_for`, `is_default`, `hide_descendants`, `creation`, `modified`, `owner`, `modified_by`

- [ ] **HasRole** interface con campos: `parent`, `role`, `parenttype`

- [ ] **BlockModule** interface con campos: `parent`, `module`, `parenttype`

- [ ] **UserEmail** interface con campos: `email_account`, `email_id`, `awaiting_password`, `used_oauth`, `enable_outgoing`

- [ ] **UserSocialLogin** interface con campos: `provider`, `username`, `userid`

- [ ] **ActivityLog** interface con campos: `name`, `user`, `operation`, `subject`, `status`, `reference_doctype`, `reference_name`, `creation`

- [ ] **AccessLog** interface con campos: `name`, `user`, `export_type`, `reference_doctype`, `report_name`, `page`, `method`, `creation`

- [ ] **DocShare** interface con campos: `name`, `user`, `share_doctype`, `share_name`, `read`, `write`, `share`, `submit`, `everyone`, `notify_by_email`

- [ ] **MenuPage** interface con campos: `name`, `title`, `module`, `standard`, `system_page`, `icon`, `roles` (HasRole[])

- [ ] **MenuReport** interface con campos: `name`, `report_name`, `ref_doctype`, `module`, `is_standard`, `report_type`, `disabled`, `roles` (HasRole[])

- [ ] **ModuleDef** interface con campos: `name`, `module_name`, `app_name`, `custom`

#### 1.2 Interfaces Frontend (`C:\ERP\frontend\src\types\`)
- [ ] **Archivo `user.types.ts` existe** y re-exporta o define todas las interfaces anteriores
- [ ] **ApiResponse<T>** interface genérica
- [ ] **PaginationParams**, **SortParams**, **FilterParams**, **QueryParams** interfaces

#### 1.3 DTOs de Validación (`C:\ERP\bff\src\modules\users\dto\`)
- [ ] **CreateUserDto** con validación Zod de todos los campos requeridos
- [ ] **UpdateUserDto** con campos opcionales
- [ ] **UserFilters** DTO con: `search`, `email`, `username`, `enabled`, `user_type`, `role`, `role_profile`, `last_login_after`, `last_login_before`, `limit`, `offset`

---

### FASE 2: BACKEND SERVICES (NestJS BFF)

#### 2.1 UserManagementService (`C:\ERP\bff\src\modules\users\services\`)
Verificar que exista con TODOS estos métodos:
- [ ] `getUsers(filters?: UserFilters): Promise<User[]>`
- [ ] `getUser(email: string): Promise<User>`
- [ ] `createUser(user: Partial<User>): Promise<User>`
- [ ] `updateUser(email: string, user: Partial<User>): Promise<User>`
- [ ] `deleteUser(email: string): Promise<void>`
- [ ] `enableUser(email: string): Promise<void>`
- [ ] `disableUser(email: string): Promise<void>`
- [ ] `resetPassword(email: string): Promise<void>`
- [ ] `getUserRoles(email: string): Promise<string[]>`
- [ ] `assignRole(email: string, role: string): Promise<void>`
- [ ] `removeRole(email: string, role: string): Promise<void>`

#### 2.2 RoleManagementService
- [ ] `getRoles(filters?: RoleFilters): Promise<Role[]>`
- [ ] `getRole(name: string): Promise<Role>`
- [ ] `createRole(role: Partial<Role>): Promise<Role>`
- [ ] `updateRole(name: string, role: Partial<Role>): Promise<Role>`
- [ ] `deleteRole(name: string): Promise<void>`
- [ ] `getRolePermissions(role: string): Promise<DocPerm[]>`
- [ ] `updateRolePermissions(role: string, permissions: DocPerm[]): Promise<void>`
- [ ] `cloneRole(source: string, target: string): Promise<Role>`

#### 2.3 PermissionManagementService
- [ ] `hasPermission(user: string, doctype: string, permission: string): Promise<boolean>`
- [ ] `getUserPermissions(user: string): Promise<UserPermission[]>`
- [ ] `grantUserPermission(permission: Partial<UserPermission>): Promise<void>`
- [ ] `revokeUserPermission(name: string): Promise<void>`
- [ ] `getRolePermissions(role: string): Promise<DocPerm[]>`
- [ ] `updateRolePermissions(role: string, permissions: DocPerm[]): Promise<void>`

#### 2.4 AuditService
- [ ] `getActivityLogs(filters?: ActivityFilters): Promise<ActivityLog[]>`
- [ ] `getAccessLogs(filters?: AccessFilters): Promise<AccessLog[]>`
- [ ] `getSharedDocuments(filters?: ShareFilters): Promise<DocShare[]>`
- [ ] `shareDocument(share: Partial<DocShare>): Promise<DocShare>`
- [ ] `revokeShare(name: string): Promise<void>`

#### 2.5 MenuManagementService
- [ ] `getModules(): Promise<ModuleDef[]>`
- [ ] `getUserBlockedModules(email: string): Promise<string[]>`
- [ ] `blockModuleForUser(email: string, module: string): Promise<void>`
- [ ] `unblockModuleForUser(email: string, module: string): Promise<void>`
- [ ] `setUserModules(email: string, blockedModules: string[]): Promise<void>`
- [ ] `getPages(): Promise<MenuPage[]>`
- [ ] `getPage(name: string): Promise<MenuPage>`
- [ ] `addRoleToPage(pageName: string, role: string): Promise<void>`
- [ ] `removeRoleFromPage(pageName: string, role: string): Promise<void>`
- [ ] `getReports(): Promise<MenuReport[]>`
- [ ] `getReport(name: string): Promise<MenuReport>`
- [ ] `addRoleToReport(reportName: string, role: string): Promise<void>`
- [ ] `removeRoleFromReport(reportName: string, role: string): Promise<void>`
- [ ] `getEffectiveMenuForUser(email: string): Promise<{modules, pages, reports}>`

#### 2.6 EventBusService
- [ ] `publishUserEvent(event: UserEvent): Promise<void>`
- [ ] `publishRoleEvent(event: RoleEvent): Promise<void>`
- [ ] `publishPermissionEvent(event: PermissionEvent): Promise<void>`
- [ ] `subscribeToUserEvents(callback): void`
- [ ] `subscribeToRoleEvents(callback): void`
- [ ] `subscribeToPermissionEvents(callback): void`
- [ ] `publishSyncEvent(type): Promise<void>`
- [ ] `subscribeToSyncEvents(callback): void`

#### 2.7 CacheService
- [ ] `get(key)`, `set(key, value, ttl)`, `delete(key)`, `clear()`, `exists(key)`
- [ ] `increment(key)`, `decrement(key)`
- [ ] `getUser(email)`, `setUser(email, user)`
- [ ] `getRole(name)`, `setRole(name, role)`
- [ ] `healthCheck()`
- [ ] **NO usa Redis directamente** (usa ErpNextClientService)

#### 2.8 Servicios Adicionales (Sprint 2-4)
- [ ] `role-profile.service.ts` - Perfiles de rol
- [ ] `module-profile.service.ts` - Perfiles de módulo
- [ ] `user-permissions.service.ts` - Permisos específicos de usuario
- [ ] `bulk-operations.service.ts` - Operaciones masivas
- [ ] `import-export.service.ts` - Import/Export CSV/Excel
- [ ] `advanced-validation.service.ts` - Validaciones VR-001 a VR-008
- [ ] `workflow-automation.service.ts` - Automatización de workflows
- [ ] `notification-service.service.ts` - Sistema de notificaciones
- [ ] `audit-trail.service.ts` - Audit trail completo
- [ ] `access-log.service.ts` - Logs de acceso

---

### FASE 3: BFF ENDPOINTS (Controllers)

Verificar que existan controllers con TODAS estas rutas:

#### 3.1 User Management Routes
- [ ] `POST   /api/v1/users` - Crear usuario
- [ ] `GET    /api/v1/users` - Listar con filtros
- [ ] `GET    /api/v1/users/:id` - Obtener usuario
- [ ] `PUT    /api/v1/users/:id` - Actualizar usuario
- [ ] `DELETE /api/v1/users/:id` - Eliminar usuario
- [ ] `POST   /api/v1/users/:id/enable` - Habilitar
- [ ] `POST   /api/v1/users/:id/disable` - Deshabilitar
- [ ] `POST   /api/v1/users/:id/reset-password` - Reset password

#### 3.2 Role Management Routes
- [ ] `GET    /api/v1/roles` - Listar roles
- [ ] `POST   /api/v1/roles` - Crear rol
- [ ] `GET    /api/v1/roles/:id` - Obtener rol
- [ ] `PUT    /api/v1/roles/:id` - Actualizar rol
- [ ] `DELETE /api/v1/roles/:id` - Eliminar rol
- [ ] `POST   /api/v1/roles/:id/clone` - Clonar rol
- [ ] `GET    /api/v1/roles/:id/permissions` - Permisos del rol
- [ ] `PUT    /api/v1/roles/:id/permissions` - Actualizar permisos

#### 3.3 Permission Management Routes
- [ ] `GET    /api/v1/permissions/check` - Verificar permiso
- [ ] `GET    /api/v1/permissions/user/:id` - Permisos de usuario
- [ ] `POST   /api/v1/permissions/grant` - Conceder permiso
- [ ] `DELETE /api/v1/permissions/:id` - Revocar permiso
- [ ] `GET    /api/v1/permissions/matrix` - Matriz de permisos

#### 3.4 Audit Routes
- [ ] `GET    /api/v1/audit/activity` - Activity logs
- [ ] `GET    /api/v1/audit/access` - Access logs
- [ ] `GET    /api/v1/audit/shares` - Document shares
- [ ] `POST   /api/v1/audit/share` - Compartir documento

#### 3.5 Menu Management Routes
- [ ] Endpoints para módulos, páginas, reportes y menú efectivo por usuario

---

### FASE 4: FRONTEND COMPONENTS (Next.js)

#### 4.1 Componentes Reutilizables (`C:\ERP\frontend\src\components\`)
- [ ] **UserPicker.tsx** - Selector de usuarios con búsqueda, multi-select, filtros por rol/estado
- [ ] **RolePicker.tsx** - Selector de roles con búsqueda, indicadores de permisos
- [ ] **PermissionMatrix.tsx** - Grid de permisos por rol/doctype, editable inline
- [ ] **ActivityTimeline.tsx** - Timeline de actividades con filtros por tipo/fecha
- [ ] **PermissionChecker.tsx** - Verificador de permisos en tiempo real

#### 4.2 Pantallas de Gestión de Usuarios
- [ ] **UserList.tsx** - Listado con filtros: enabled, user_type, role_profile, last_login. Columnas: Email, Full Name, Roles, User Type, Last Login, Status. Acciones: Editar, Deshabilitar, Reset Password, Ver Actividad
- [ ] **UserForm.tsx** - Formulario completo con secciones: Basic Info, Personal Info, Security, Roles & Permissions, Email Accounts, Social Logins

#### 4.3 Pantallas de Gestión de Roles
- [ ] **RoleList.tsx** - Listado con filtros: disabled, desk_access, is_custom. Columnas: Role Name, Disabled, Desk Access, Custom, Users Count
- [ ] **RoleForm.tsx** - Formulario con: Basic Info, UI Configuration, Permissions Matrix, Blocked Modules

#### 4.4 Pantallas de Perfiles
- [ ] **RoleProfileManager.tsx** - Listado + formulario de Role Profiles
- [ ] **ModuleProfileManager.tsx** - Listado + formulario de Module Profiles

#### 4.5 Pantallas de Tipos y Permisos
- [ ] **UserTypeManagement.tsx** - Listado + formulario de User Types
- [ ] **UserPermission.tsx** - Listado + formulario de User Permissions granulares

#### 4.6 Pantallas de Menú (SECCIÓN 6 DEL SPEC - CRÍTICA)
- [ ] **MenuManagement.tsx** con 4 sub-pantallas:
  - **6.1** Configuración de Módulos por Usuario (Grid con toggles ON/OFF)
  - **6.2** Control de Acceso a Páginas del Sistema (Tabla con roles por página)
  - **6.3** Control de Acceso a Reportes (Tabla con roles por reporte)
  - **6.4** Vista de Menú Efectivo por Usuario (Árbol de navegación simulado)

#### 4.7 Pantallas de Auditoría
- [ ] **ActivityLog** - Listado con filtros: User, Operation, Status, Doctype, Date Range
- [ ] **AccessLog** - Listado con filtros: User, Export Type, Doctype, Report, Page, Date Range
- [ ] **DocShareManager** - Listado de documentos compartidos con acciones: Editar, Revocar

#### 4.8 Pantallas de Gestión de Permisos
- [ ] **PermissionManager** - Matrix interactiva de permisos por Rol y Doctype
- [ ] **BulkPermissionEditor** - Edición masiva + templates + import/export
- [ ] **PermissionReports** - 4 reportes: por usuario, por rol, por doctype, usuarios sin permisos

#### 4.9 Componentes Sprint 4 Avanzados
- [ ] **AdvancedBulkEditor.tsx** - Editor masivo avanzado
- [ ] **WorkflowDesigner.tsx** - Diseñador de workflows
- [ ] **NotificationCenter.tsx** - Centro de notificaciones
- [ ] **AdvancedImportExport.tsx** - Import/Export avanzado

---

### FASE 5: FRONTEND API SERVICES

#### 5.1 API Services (`C:\ERP\frontend\src\services\api\`)
- [ ] **user-management.api.ts** - Conecta a BFF (NO mocks, NO ERPNext directo)
- [ ] **user-permission.api.ts** - Conecta a BFF
- [ ] **user-type-management.api.ts** - Conecta a BFF
- [ ] **menu-management.api.ts** - Conecta a BFF
- [ ] ¿Usa `process.env.NEXT_PUBLIC_BFF_URL` para la URL del BFF?

---

### FASE 6: STATE MANAGEMENT (Zustand)

- [ ] **UserManagementState** store con: users, roles, roleProfiles, moduleProfiles, userTypes, loading, error + actions: fetchUsers, fetchRoles, createUser, updateUser, deleteUser, assignRole, removeRole
- [ ] **PermissionState** store con: permissions, userPermissions, activityLogs, accessLogs, sharedDocs + actions: fetchPermissions, updatePermissions, grantPermission, revokePermission, fetchActivityLogs, fetchAccessLogs
- [ ] **MenuManagementState** store con: modules, pages, reports, selectedUserBlockedModules + actions: fetchModules, fetchPages, fetchReports, loadUserModuleAccess, setUserModules, updatePageRoles, updateReportRoles, getEffectiveMenu

---

### FASE 7: EVENT BUS / EVENTOS REACTIVOS (NATS)

- [ ] **UserEvent** interface con types: user_created, user_updated, user_deleted, user_enabled, user_disabled
- [ ] **RoleEvent** interface con types: role_created, role_updated, role_deleted, role_assigned, role_removed
- [ ] **PermissionEvent** interface con types: permission_granted, permission_revoked, permission_updated
- [ ] **ReactiveAgentConfig** implementado:
  - user_created → send_welcome_email, assign_default_roles
  - role_assigned → update_user_permissions_cache, log_activity
  - permission_updated → invalidate_user_sessions, notify_affected_users

---

### FASE 8: VALIDACIONES DE NEGOCIO (Verifier Rules)

- [ ] **VR-001** Email único - Verificar duplicados antes de crear usuario
- [ ] **VR-002** Username único - Validar disponibilidad en tiempo real
- [ ] **VR-003** Prevención de asignación circular de roles
- [ ] **VR-004** Validación de permisos de módulo (no bloquear todos)
- [ ] **VR-005** Integridad de roles en páginas/reportes (roles existen)
- [ ] **VR-006** Validación de 2FA (requiere email o teléfono)
- [ ] **VR-007** Consistencia de permisos (User Permission > Role Permission > DocPerm)
- [ ] **VR-008** Validación de cascada (eliminar rol → reasignar usuarios)

---

### FASE 9: SEGURIDAD AVANZADA

- [ ] **2FA Integration** - TOTP, backup codes, SMS/Email, enforcement por rol
- [ ] **Session Management** - Timeout configurable, concurrent sessions, device management
- [ ] **Rate Limiting** - Login attempts (5/15min), API calls (1000/min), password reset (3/hr)
- [ ] **Audit Trail** - Who, What, When, Where, How + Before/After values

---

### FASE 10: TESTING

- [ ] **Unit tests** para TODOS los services del BFF (>85% coverage)
- [ ] **Integration tests** para API endpoints con mock de ERPNext
- [ ] **E2E tests** implementados:
  - E2E-001: Flujo completo creación de usuario
  - E2E-002: Gestión de permisos de menú
  - E2E-003: Bloqueo de módulos por usuario
  - E2E-004: Eventos reactivos en tiempo real
  - E2E-005: Validaciones de seguridad automáticas
- [ ] **Performance tests**:
  - PERF-001: User list < 2s con 1000 usuarios
  - PERF-002: hasPermission < 100ms
- [ ] **Stress tests**:
  - STRESS-001: 100 usuarios creados simultáneamente (>95% success)
- [ ] **UI tests**:
  - UI-001: Responsive en iPhone X, iPad, Desktop

---

### FASE 11: UX/UI

- [ ] **Skeleton screens** para listados y formularios
- [ ] **Loading states** - Spinners contextuales
- [ ] **Error boundaries** - Catch-all para React errors
- [ ] **Retry mechanisms** - 3 intentos con backoff
- [ ] **Responsive design** - Mobile-first
- [ ] **Dark mode** support
- [ ] **Accessibility WCAG AA**

---

### FASE 12: PERFORMANCE

- [ ] **Permission cache** - TTL 15min con invalidación
- [ ] **User data cache** - TTL 5min
- [ ] **Role hierarchy cache** - TTL 1hora
- [ ] **Debounce searches** - 300ms
- [ ] **Virtual scrolling** para listados > 1000

---

### FASE 13: INTERNACIONALIZACIÓN

- [ ] **i18n** configurado con traducciones para user_management, permissions, errors
- [ ] **Timezone handling** implementado

---

## FORMATO DEL REPORTE FINAL

```markdown
# REPORTE DE AUDITORÍA - administracion-de-usuarios.md
Fecha: [fecha]
Auditor: [agente]

## RESUMEN EJECUTIVO
- Total ítems especificados: [N]
- ✅ Implementados: [N] ([%])
- ⚠️ Parciales: [N] ([%])
- ❌ Faltantes: [N] ([%])
- 🔴 Violaciones: [N]

## DETALLE POR FASE
[Para cada fase, listar cada ítem con su estado]

## TOP 10 ÍTEMS FALTANTES MÁS CRÍTICOS
[Ordenados por impacto]

## VIOLACIONES DE ARQUITECTURA
[Si las hay]

## RECOMENDACIÓN
[Qué implementar primero]
```

---

**⚠️ RECORDATORIO FINAL:**
- Lee PROJECT_CONTEXT.md ANTES de empezar
- Busca en archivos REALES, no confíes en reportes previos
- El BFF es la ÚNICA puerta de entrada (REGLA DE ORO)
- Reporta HONESTAMENTE, sin inflar porcentajes
