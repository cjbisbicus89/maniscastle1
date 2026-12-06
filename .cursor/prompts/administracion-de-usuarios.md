# 📋 ADMINISTRACIÓN DE USUARIOS - ERP FRUTOS SECOS
## Investigación Exhaustiva con Lupa - ERPNext v15.33.0

**Fecha:** 2026-03-27 | **Actualizado:** 2026-04-06  
**Investigador:** Orchestrator Agent  
**Estado:** ✅ COMPLETADO - Análisis detallado de 23 doctypes

---

## 🔴 REGLA NO NEGOCIABLE - ARQUITECTURA BFF

> **⚠️ CRÍTICO:** El NestJS BFF es la ÚNICA puerta de entrada hacia ERPNext y la Base de Datos.
> Ningún agente, servicio o componente puede escribir código que acceda directamente a ERPNext.

### **Flujo Obligatorio (PROJECT_CONTEXT.MD):**
```
Frontend (Next.js)
      ↓
  NestJS BFF (puerto 3000)  ← ÚNICA PUERTA DE ENTRADA
      ↓              ↓
  ERPNext (8000)   PostgreSQL (5432)
      ↓
  Event Bus (NATS)
      ↓
  Reactive Agents
```

### **Flujo de Agentes Obligatorio:**
```
Spec (administracion-de-usuarios.md)
      ↓
  Orchestrator Agent (lee PROJECT_CONTEXT.md)
      ↓
  ┌─────────────────────────┐
  │ Backend Specialist      │ → NestJS BFF (módulo users)
  │ Frontend Specialist     │ → Next.js components
  │ Integration Agent       │ → ERPNext Sync-Check
  │ Verifier (Chaos Monkey) │ → Tests + merge
  └─────────────────────────┘
      ↓
  Memory Agent → PROJECT_CONTEXT.md actualizado
```

### **Violaciones que BLOQUEAN el merge:**
- ❌ Frontend llama directamente a `http://localhost:8000` (ERPNext)
- ❌ Servicio NestJS importa desde ERPNext sin pasar por el cliente BFF
- ❌ Tests mockan ERPNext directamente en lugar del BFF
- ❌ Credenciales hardcodeadas en código

---

## 🔍 INVESTIGACIÓN DETALLADA - CON LUPA

### 📊 ESTADO ACTUAL DEL SISTEMA DE USUARIOS

#### **Usuarios Existentes:**
- **Administrator** (System User) - Activo, 47 roles asignados
- **Guest** (Website User) - Activo, sin roles

#### **Roles Disponibles:** 47 roles estándar de ERPNext
- Administrator, System Manager, All, Guest
- Sales Manager, Sales User, Sales Master Manager
- Purchase Manager, Purchase User, Purchase Master Manager
- Accounts Manager, Accounts User
- Stock Manager, Stock User
- HR Manager, HR User
- Projects Manager, Projects User
- Manufacturing Manager, Manufacturing User
- Quality Manager, Auditor, Analytics
- Delivery Manager, Delivery User
- Item Manager, Fleet Manager
- Support Team, Website Manager, Newsletter Manager
- Maintenance Manager, Maintenance User
- Agriculture Manager, Agriculture User
- Fulfillment User, Inbox User
- Desk User, Workspace Manager
- Dashboard Manager, Knowledge Base Editor, Knowledge Base Contributor
- Report Manager, Script Manager, Translator, Blogger, Prepared Report User

---

## 🏗️ ARQUITECTURA DE ADMINISTRACIÓN DE USUARIOS

### **1. USUARIO (User) - DocType Principal**

#### **Campos Obligatorios:**
- `email` (Data, Email, Required) - Email principal del usuario
- `first_name` (Data, Required) - Primer nombre

#### **Campos Clave:**
- `full_name` (Data, Read Only) - Nombre completo auto-generado
- `username` (Data) - Username para login
- `user_type` (Select) - System User/Website User/System Manager
- `enabled` (Check, Read Only) - Estado del usuario
- `role_profile_name` (Link to Role Profile) - Perfil de rol asignado
- `module_profile` (Link to Module Profile) - Perfil de módulo

#### **Información Personal:**
- `user_image` (Attach Image) - Avatar (Gravatar)
- `language` (Link to Language) - Idioma preferido
- `time_zone` (Autocomplete) - Zona horaria
- `phone`, `mobile_no` - Teléfonos
- `gender` (Select) - Género
- `birth_date` (Date) - Fecha de nacimiento
- `bio` (Text Editor) - Biografía
- `location` (Data) - Ubicación

#### **Configuración de Seguridad:**
- `simultaneous_sessions` (Int) - Sesiones simultáneas permitidas
- `restrict_ip` (Data) - IPs permitidas (separadas por coma)
- `login_after` (Time) - Solo login después de esta hora
- `login_before` (Time) - Solo login antes de esta hora
- `bypass_restrict_ip_check_if_2fa` (Check) - Omitir restricción IP con 2FA

#### **Tracking y Auditoría:**
- `last_active` (Datetime) - Última actividad
- `last_login` (Datetime) - Último login
- `last_ip` (Data) - Última IP usada
- `creation`, `modified` - Timestamps estándar

#### **Child Tables:**
- `roles` (Has Role) - Roles asignados al usuario
- `user_emails` (User Email) - Cuentas de email adicionales
- `social_logins` (User Social Login) - Logins sociales
- `user_permissions` (User Permission) - Permisos específicos

---

### **2. ROLES (Role) - Gestión de Roles**

#### **Campos Principales:**
- `name` - Nombre del rol
- `disabled` (Check) - Rol deshabilitado
- `desk_access` (Check) - Acceso al Desk
- `is_custom` (Check) - Rol personalizado
- `restrict_to_domain` (Link to Domain) - Restringir a dominio

#### **Configuración de UI:**
- `search_bar` (Check) - Barra de búsqueda
- `notifications` (Check) - Notificaciones
- `list_sidebar` (Check) - Sidebar en listas
- `bulk_actions` (Check) - Acciones en lote
- `view_switcher` (Check) - Switcher de vistas
- `form_sidebar` (Check) - Sidebar en formularios
- `two_factor_auth` (Check) - Requerir 2FA

#### **Child Tables:**
- `permissions` (DocPerm) - Permisos por doctype
- `blocked_modules` (Block Module) - Módulos bloqueados

---

### **3. ROLE PROFILE (Role Profile) - Perfiles de Rol**

#### **Concepto:**
- Permite crear perfiles predefinidos de roles
- Un usuario puede tener un Role Profile
- El Role Profile contiene múltiples roles

#### **Campos:**
- `name` - Nombre del perfil
- `roles` (Table to Has Role) - Roles incluidos en el perfil

---

### **4. MODULE PROFILE (Module Profile) - Perfiles de Módulo**

#### **Concepto:**
- Define qué módulos están disponibles para un usuario
- Control de acceso a módulos específicos

#### **Campos:**
- `name` - Nombre del perfil
- `modules` (Table) - Módulos incluidos

---

### **5. USER TYPE (User Type) - Tipos de Usuario**

#### **Campos:**
- `name` - Nombre del tipo
- `is_standard` (Check) - Tipo estándar del sistema
- `role` (Link to Role) - Rol por defecto

#### **Tipos Existentes:**
- System User, Website User, System Manager

---

### **6. USER PERMISSION (User Permission) - Permisos Específicos**

#### **Concepto:**
- Permisos granulares a nivel de documento específico
- Permite acceso solo a ciertos registros

#### **Campos:**
- `user` (Link to User) - Usuario
- `allow` (Link to DocType) - Doctype permitido
- `for_value` (Dynamic Link) - Documento específico
- `applicable_for` (Link to DocType) - Aplicable para
- `is_default` (Check) - Permiso por defecto
- `hide_descendants` (Check) - Ocultar descendientes

---

### **7. DOCPERM (DocPerm) - Gestor de Permisos de Rol**

#### **Concepto:**
- Define qué puede hacer cada rol en cada doctype
- Es el corazón del sistema de permisos

#### **Campos:**
- `parent` (DocType) - Doctype al que aplica
- `role` (Link to Role) - Rol
- `permlevel` (Int) - Nivel de permiso
- `read`, `write`, `create`, `delete` - Operaciones CRUD
- `submit`, `cancel`, `amend` - Operaciones de flujo
- `print`, `email`, `report` - Operaciones de salida
- `import`, `export` - Operaciones de datos
- `share`, `set_user_permissions` - Operaciones de sharing
- `if_owner` (Check) - Solo si es propietario

#### **Doctypes con Permisos Configurados:**
- User, Role, User Permission, File, ToDo, Note
- Item, Sales Order, Purchase Order, Customer, Supplier

---

### **8. CUSTOM DOCPERM (Custom DocPerm)**

#### **Concepto:**
- Permite sobreescribir permisos estándar
- Para customizaciones específicas

#### **Campos:**
- Mismos que DocPerm pero con scope de customización

---

### **9. HAS ROLE (Has Role) - Child Table**

#### **Concepto:**
- Tabla intermedia User ↔ Role
- Define qué roles tiene cada usuario

#### **Campos:**
- `parent` (User) - Usuario
- `role` (Link to Role) - Rol
- `parenttype` - Siempre "User"

---

### **10. ACTIVITY LOG (Activity Log)**

#### **Concepto:**
- Registro de todas las actividades de usuarios
- Auditoría completa del sistema

#### **Campos:**
- `user` (Link to User) - Usuario que realizó la acción
- `operation` - Tipo de operación (Create, Update, Delete, etc.)
- `subject` - Descripción de la acción
- `status` - Estado de la operación
- `reference_doctype` - Doctype afectado
- `reference_name` - Documento afectado
- `creation` - Timestamp de la actividad

---

### **11. ACCESS LOG (Access Log)**

#### **Concepto:**
- Registro de accesos y exportaciones
- Control de acceso a datos

#### **Campos:**
- `user` (Link to User) - Usuario
- `export_type` - Tipo de exportación
- `reference_doctype` - Doctype accedido
- `report_name` - Reporte accedido
- `page` - Página accedida
- `method` - Método API llamado
- `creation` - Timestamp del acceso

---

### **12. DOCSHARE (DocShare) - Compartir Documentos**

#### **Concepto:**
- Sistema de sharing de documentos
- Permite compartir documentos específicos con usuarios

#### **Campos:**
- `user` (Link to User) - Usuario con quien se comparte
- `share_doctype` (Link to DocType) - Tipo de documento
- `share_name` (Dynamic Link) - Documento específico
- `read`, `write`, `share`, `submit` - Permisos de sharing
- `everyone` (Check) - Compartir con todos
- `notify_by_email` (Check) - Notificar por email

---

### **13. USER EMAIL (User Email) - Emails Adicionales**

#### **Campos:**
- `email_account` (Link to Email Account) - Cuenta de email
- `email_id` (Data, Email) - Email adicional
- `awaiting_password` (Check) - Esperando contraseña
- `used_oauth` (Check) - Usó OAuth
- `enable_outgoing` (Check) - Habilitar saliente

---

### **14. USER SOCIAL LOGIN (User Social Login)**

#### **Campos:**
- `provider` (Data) - Proveedor social (Google, Facebook, etc.)
- `username` (Data) - Username del proveedor
- `userid` (Data) - User ID del proveedor

---

### **15. PAGE (Page) - Páginas del Sistema**

#### **Campos Relevantes:**
- `system_page` (Check) - Página del sistema
- `module` (Link to Module Def) - Módulo al que pertenece
- `restrict_to_domain` (Link to Domain) - Restricción de dominio
- `standard` (Select) - Página estándar
- `roles` (Table to Has Role) - Roles con acceso

---

### **16. REPORT (Report) - Reportes del Sistema**

#### **Campos Relevantes:**
- `ref_doctype` (Link to DocType) - Doctype base
- `is_standard` (Select) - Reporte estándar
- `module` (Link to Module Def) - Módulo
- `report_type` (Select) - Tipo de reporte
- `roles` (Table to Has Role) - Roles con acceso

---

### **17. MODULE DEF (Module Def) - Módulos del Sistema**

#### **Módulos Disponibles (20 módulos - verificados en DB):**
- **ERPNext:** Stock, Manufacturing, Selling, Buying, CRM, Accounts, Projects, Setup
- **Frappe:** Core, Desk, Website, Workflow, Email, Custom, Geo, Integrations, Printing, Contacts, Social, Automation

#### **Campos:**
- `module_name` (Data) - Nombre del módulo
- `app_name` (Data) - App a la que pertenece (`frappe` o `erpnext`)
- `custom` (Check) - Si es un módulo personalizado

---

### **18. PAGE (Page) - Control de Acceso a Páginas del Sistema**

#### **Concepto:**
- Cada página del sistema (workspace, herramienta) tiene una lista de roles que pueden accederla
- Si la lista de roles está vacía → TODOS los usuarios pueden acceder
- Si tiene roles asignados → solo esos roles ven la página en el menú

#### **Páginas del sistema (verificadas en DB):**
- `permission-manager` → solo System Manager
- `workflow-builder` → solo System Manager
- `user-profile`, `dashboard-view`, `print-format-builder` → roles múltiples
- `sales-funnel`, `stock-balance`, `point-of-sale` → roles de negocio

#### **Estructura:**
```json
{
  "name": "permission-manager",
  "title": "Role Permissions Manager",
  "module": "Core",
  "standard": "Yes",
  "system_page": false,
  "roles": [
    {"role": "System Manager", "parent": "permission-manager"}
  ]
}
```

#### **Cómo gestionar acceso a páginas:**
1. `GET /api/resource/Page/{name}` → obtiene página con su lista de roles
2. Modificar el array `roles` agregando/quitando `Has Role`
3. `PUT /api/resource/Page/{name}` → actualiza la página con los nuevos roles

---

### **19. REPORT - Control de Acceso a Reportes**

#### **Concepto:**
- Igual que Page: cada reporte tiene una lista de roles con acceso
- Lista vacía = todos los roles pueden ver el reporte
- Lista con roles = solo esos roles ven el reporte en el menú

#### **Reportes del sistema con control de roles:**
- `Document Share Report` → solo System Manager
- `Trial Balance for Party` → Accounts Manager
- `Profitability Analysis` → Sales Manager
- `Accounts Payable` → Accounts User/Manager

#### **Cómo gestionar acceso a reportes:**
1. `GET /api/resource/Report/{name}` → obtiene reporte con su lista de roles
2. Modificar el array `roles`
3. `PUT /api/resource/Report/{name}` → actualiza

---

## 🔧 MÉTODOS API DISPONIBLES

> ⚠️ **REGLA CRÍTICA:** Estos endpoints de ERPNext son consumidos EXCLUSIVAMENTE por el NestJS BFF.
> El Frontend NUNCA llama a estos endpoints directamente. El Frontend solo habla con `/api/v1/*` del BFF.

### **Flujo de Consumo Correcto:**
```
Frontend → POST /api/v1/users (BFF) → BFF internamente llama → ERPNext API
```

### **API Methods para Permisos (VERIFICADOS en v15.33.0) - USO INTERNO BFF:**
- `/api/method/frappe.client.has_permission` - Verificar permiso de un usuario sobre un documento
- `/api/method/frappe.core.page.permission_manager.permission_manager.get_permissions` - Obtener permisos de rol por doctype
- `/api/method/frappe.core.page.permission_manager.permission_manager.update` - Actualizar un permiso específico de rol
- `/api/method/frappe.core.page.permission_manager.permission_manager.reset` - Resetear permisos de rol a valores por defecto
- `/api/method/frappe.core.page.permission_manager.permission_manager.get_users_with_role` - Listar usuarios que tienen un rol
- `/api/method/frappe.core.page.permission_manager.permission_manager.add` - Agregar fila de permiso a un rol
- `/api/method/frappe.core.page.permission_manager.permission_manager.remove` - Eliminar fila de permiso de un rol

> ⚠️ ADVERTENCIA: `frappe.permissions.get_permissions` NO EXISTE en v15.33.0. Usar solo los métodos verificados arriba.

### **API Methods Estándar (VERIFICADOS en v15.33.0):**
- `/api/resource/{DocType}` GET - Listar registros
- `/api/resource/{DocType}/{name}` GET - Obtener registro específico
- `/api/resource/{DocType}` POST - Crear registro
- `/api/resource/{DocType}/{name}` PUT - Actualizar registro
- `/api/resource/{DocType}/{name}` DELETE - Eliminar registro
- `/api/method/frappe.client.get_value` - Obtener campo específico de un documento
- `/api/method/frappe.client.set_value` - Actualizar campo específico de un documento
- `/api/method/frappe.client.get_count` - Contar registros con filtros

### **API Methods para Menú y Módulos (VERIFICADOS en v15.33.0):**
- `/api/resource/Page` GET - Listar páginas del sistema
- `/api/resource/Page/{name}` GET - Obtener página con sus roles asignados
- `/api/resource/Report` GET - Listar reportes
- `/api/resource/Report/{name}` GET - Obtener reporte con sus roles asignados
- `/api/resource/Module Def` GET - Listar módulos disponibles
- `/api/resource/Module Def/{name}` GET - Obtener módulo específico

> 📋 PATRÓN: Tanto `Page` como `Report` tienen una child table `roles` con registros `Has Role`. Agregar/quitar roles de menú = insertar/eliminar registros en esa child table via PUT al documento padre.

---

## 📋 REQUERIMIENTOS DE IMPLEMENTACIÓN FRONTEND

### **1. MÓDULO DE ADMINISTRACIÓN DE USUARIOS**

#### **Pantallas Requeridas:**

##### **1.1 Gestión de Usuarios**
- **Listado de Usuarios** con filtros avanzados
  - Filtros: enabled, user_type, role_profile, last_login, last_active
  - Acciones: Editar, Deshabilitar, Reset Password, Ver Actividad
  - Columnas: Email, Full Name, Roles, User Type, Last Login, Status

- **Formulario de Usuario** con todas las secciones
  - **Basic Info:** Email, First Name, Last Name, Username
  - **Personal Info:** Image, Language, Time Zone, Phone, Bio
  - **Security:** Simultaneous Sessions, IP Restriction, Time Restrictions
  - **Roles & Permissions:** Role Profile, Module Profile, Individual Roles
  - **Email Accounts:** Emails adicionales
  - **Social Logins:** Configuración social

##### **1.2 Gestión de Roles**
- **Listado de Roles** con capacidades
  - Filtros: disabled, desk_access, is_custom
  - Acciones: Editar, Ver Permisos, Clonar Rol
  - Columnas: Role Name, Disabled, Desk Access, Custom, Users Count

- **Formulario de Rol** con configuración completa
  - **Basic Info:** Name, Disabled, Desk Access, Custom
  - **UI Configuration:** Search Bar, Notifications, Sidebar, etc.
  - **Permissions Matrix:** Grid de permisos por doctype
  - **Blocked Modules:** Módulos no permitidos

##### **1.3 Perfiles de Rol (Role Profile)**
- **Listado de Role Profiles**
- **Formulario de Role Profile** con selección de roles

##### **1.4 Perfiles de Módulo (Module Profile)**
- **Listado de Module Profiles**
- **Formulario de Module Profile** con selección de módulos

##### **1.5 Tipos de Usuario (User Type)**
- **Listado de User Types**
- **Formulario de User Type** con rol por defecto

##### **1.6 Permisos Específicos (User Permission)**
- **Listado de User Permissions** por usuario
- **Formulario de User Permission** para permisos granulares

---

### **NUEVO - 6. MÓDULO DE GESTIÓN DE MENÚ Y NAVEGACIÓN**

> ⚠️ FUNCIONALIDAD CRÍTICA: Sin esto el sistema no puede controlar qué ve cada usuario en el menú.

#### **Concepto en ERPNext:**
El menú de un usuario está determinado por 3 capas:
1. **Módulos visibles:** `Module Def` + `Block Module` (bloquear módulos por usuario)
2. **Páginas accesibles:** `Page.roles[]` → qué páginas de herramientas puede ver
3. **Reportes accesibles:** `Report.roles[]` → qué reportes puede ejecutar

##### **6.1 Configuración de Módulos por Usuario**
- **Pantalla:** Vista de todos los módulos disponibles con toggle por usuario
- **Datos:** `GET /api/resource/Module Def` + `GET /api/resource/User/{email}` para ver `block_modules`
- **Acción:** Actualizar `User.block_modules` via `PUT /api/resource/User/{email}`
- **UI:** Grid de módulos con switches ON/OFF por usuario

##### **6.2 Control de Acceso a Páginas del Sistema**
- **Pantalla:** Lista de páginas con roles asignados por cada una
- **Datos:** `GET /api/resource/Page?fields=["name","title","module","roles"]`
- **Acción:** Editar `Page.roles[]` via `PUT /api/resource/Page/{name}`
- **UI:** Tabla con columnas: Página, Módulo, Roles Actuales, Acciones

##### **6.3 Control de Acceso a Reportes**
- **Pantalla:** Lista de reportes con roles asignados por cada uno
- **Datos:** `GET /api/resource/Report?fields=["name","report_name","module","roles"]`
- **Acción:** Editar `Report.roles[]` via `PUT /api/resource/Report/{name}`
- **UI:** Tabla con columnas: Reporte, Módulo, DocType, Roles Actuales, Acciones

##### **6.4 Vista de Menú Efectivo por Usuario**
- **Pantalla:** Preview de qué verá un usuario específico en su menú
- **Lógica:** Combinar módulos no bloqueados + páginas accesibles por sus roles + reportes accesibles
- **UI:** Árbol de navegación simulado con módulos → páginas/reportes

---

### **2. MÓDULO DE AUDITORÍA Y LOGS**

#### **Pantallas Requeridas:**

##### **2.1 Activity Log**
- **Listado de Activity Logs** con filtros avanzados
  - Filtros: User, Operation, Status, Doctype, Date Range
  - Acciones: Ver Detalles, Exportar
  - Columnas: User, Operation, Subject, Status, Doctype, Document, Timestamp

##### **2.2 Access Log**
- **Listado de Access Logs**
  - Filtros: User, Export Type, Doctype, Report, Page, Date Range
  - Columnas: User, Type, Resource, Method, Timestamp

##### **2.3 Documentos Compartidos (DocShare)**
- **Listado de Documentos Compartidos**
  - Filtros: User, Doctype, Shared With
  - Acciones: Editar Sharing, Revocar
  - Columnas: Document, Shared With, Permissions, Notify

---

### **3. MÓDULO DE GESTIÓN DE PERMISOS**

#### **Pantallas Requeridas:**

##### **3.1 Permission Manager**
- **Matrix de Permisos** por Rol y Doctype
  - Grid interactivo con checkboxes para cada permiso
  - Filtros por Rol, Doctype, Module
  - Acciones: Apply, Reset, Export

##### **3.2 Bulk Permission Editor**
- **Edición masiva de permisos**
- **Templates de permisos** predefinidos
- **Import/Export** de configuración de permisos

##### **3.3 Permission Reports**
- **Reporte de Permisos** por usuario
- **Reporte de Permisos** por rol
- **Reporte de Permisos** por doctype
- **Reporte de Usuarios** sin permisos

---

### **4. COMPONENTES REUTILIZABLES**

#### **4.1 UserPicker**
- Selector de usuarios con búsqueda
- Soporte para múltiples usuarios
- Filtros por rol, estado, etc.

#### **4.2 RolePicker**
- Selector de roles con búsqueda
- Indicadores de permisos
- Vista jerárquica

#### **4.3 PermissionMatrix**
- Componente de matriz de permisos
- Editable inline
- Validación de permisos

#### **4.4 ActivityTimeline**
- Timeline de actividades de usuario
- Filtros por tipo, fecha
- Detalles expandibles

#### **4.5 PermissionChecker**
- Componente para verificar permisos en tiempo real
- Indicadores visuales de acceso
- Validación de reglas

---

### **5. INTEGRACIONES REQUERIDAS**

#### **5.1 Backend Integration**
- **API Client** para endpoints de ERPNext
- **Caching** de datos de permisos
- **Real-time updates** via WebSocket/NATS
- **Offline support** básico

#### **5.2 Security Integration**
- **Token-based auth** con BFF
- **Permission checks** en cada operación
- **Audit logging** automático
- **Session management**

#### **5.3 UI/UX Integration**
- **Branding** ERP Frutos Secos
- **Responsive design** mobile-first
- **Accessibility** WCAG AA
- **Dark mode** support

---

## 🎯 ESPECIFICACIONES TÉCNICAS

### **6.1 Data Models (TypeScript)**

```typescript
// User Interface
interface User {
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
  last_active?: string;
  last_login?: string;
  last_ip?: string;
  roles: HasRole[];
  user_emails: UserEmail[];
  social_logins: UserSocialLogin[];
  user_permissions: UserPermission[];
  block_modules: BlockModule[];    // Módulos bloqueados para este usuario específico
  two_factor_auth: boolean;        // 2FA activado (campo real verificado en DB)
  creation: string;
  modified: string;
}

// BlockModule Interface (child table del User)
interface BlockModule {
  parent: string;     // email del usuario
  module: string;     // nombre del módulo (e.g. 'Stock', 'Accounts')
  parenttype: string; // siempre 'User'
}

// Role Interface
interface Role {
  name: string;
  disabled: boolean;
  desk_access: boolean;
  is_custom: boolean;
  restrict_to_domain?: string;
  search_bar: boolean;
  notifications: boolean;
  list_sidebar: boolean;
  bulk_actions: boolean;
  view_switcher: boolean;
  form_sidebar: boolean;
  two_factor_auth: boolean;
  permissions: DocPerm[];
  blocked_modules: BlockModule[];
}

// Permission Interface
interface DocPerm {
  parent: string;
  role: string;
  permlevel: number;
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
}

// Activity Log Interface
interface ActivityLog {
  name: string;
  user?: string;
  operation: string;
  subject: string;
  status?: string;
  reference_doctype?: string;
  reference_name?: string;
  creation: string;
}

// Access Log Interface
interface AccessLog {
  name: string;
  user?: string;
  export_type?: string;
  reference_doctype?: string;
  report_name?: string;
  page?: string;
  method?: string;
  creation: string;
}

// DocShare Interface
interface DocShare {
  name: string;
  user?: string;
  share_doctype: string;
  share_name: string;
  read: boolean;
  write: boolean;
  share: boolean;
  submit: boolean;
  everyone: boolean;
  notify_by_email: boolean;
}
```

### **6.2 API Service**

```typescript
// User Management Service
class UserManagementService {
  async getUsers(filters?: UserFilters): Promise<User[]>;
  async getUser(email: string): Promise<User>;
  async createUser(user: Partial<User>): Promise<User>;
  async updateUser(email: string, user: Partial<User>): Promise<User>;
  async deleteUser(email: string): Promise<void>;
  async enableUser(email: string): Promise<void>;
  async disableUser(email: string): Promise<void>;
  async resetPassword(email: string): Promise<void>;
  async getUserRoles(email: string): Promise<string[]>;
  async assignRole(email: string, role: string): Promise<void>;
  async removeRole(email: string, role: string): Promise<void>;
}

// Role Management Service
class RoleManagementService {
  async getRoles(filters?: RoleFilters): Promise<Role[]>;
  async getRole(name: string): Promise<Role>;
  async createRole(role: Partial<Role>): Promise<Role>;
  async updateRole(name: string, role: Partial<Role>): Promise<Role>;
  async deleteRole(name: string): Promise<void>;
  async getRolePermissions(role: string): Promise<DocPerm[]>;
  async updateRolePermissions(role: string, permissions: DocPerm[]): Promise<void>;
  async cloneRole(source: string, target: string): Promise<Role>;
}

// Permission Management Service
class PermissionManagementService {
  async hasPermission(user: string, doctype: string, permission: string): Promise<boolean>;
  async getUserPermissions(user: string): Promise<UserPermission[]>;
  async grantUserPermission(permission: Partial<UserPermission>): Promise<void>;
  async revokeUserPermission(name: string): Promise<void>;
  async getRolePermissions(role: string): Promise<DocPerm[]>;
  async updateRolePermissions(role: string, permissions: DocPerm[]): Promise<void>;
}

// Audit Service
class AuditService {
  async getActivityLogs(filters?: ActivityFilters): Promise<ActivityLog[]>;
  async getAccessLogs(filters?: AccessFilters): Promise<AccessLog[]>;
  async getSharedDocuments(filters?: ShareFilters): Promise<DocShare[]>;
  async shareDocument(share: Partial<DocShare>): Promise<DocShare>;
  async revokeShare(name: string): Promise<void>;
}

// Interfaces de Menú y Navegación
interface MenuPage {
  name: string;            // ID interno (e.g. 'permission-manager')
  title: string;           // Título visible (e.g. 'Role Permissions Manager')
  module: string;          // Módulo al que pertenece (e.g. 'Core')
  standard: 'Yes' | 'No'; // Si es página estándar del sistema
  system_page: boolean;
  icon?: string;
  roles: HasRole[];        // Roles que pueden acceder (vacío = todos)
}

interface MenuReport {
  name: string;            // ID del reporte
  report_name: string;     // Nombre visible
  ref_doctype: string;     // DocType base del reporte
  module: string;          // Módulo al que pertenece
  is_standard: 'Yes' | 'No';
  report_type: 'Report Builder' | 'Script Report' | 'Query Report';
  disabled: boolean;
  roles: HasRole[];        // Roles que pueden ejecutar (vacío = todos)
}

interface ModuleDef {
  name: string;       // Nombre del módulo (e.g. 'Stock')
  module_name: string;
  app_name: string;   // 'frappe' o 'erpnext'
  custom: boolean;
}

// Menu Management Service
class MenuManagementService {
  // Módulos
  async getModules(): Promise<ModuleDef[]>;
  async getUserBlockedModules(email: string): Promise<string[]>;
  async blockModuleForUser(email: string, module: string): Promise<void>;
  async unblockModuleForUser(email: string, module: string): Promise<void>;
  async setUserModules(email: string, blockedModules: string[]): Promise<void>;

  // Páginas
  async getPages(): Promise<MenuPage[]>;
  async getPage(name: string): Promise<MenuPage>;
  async addRoleToPage(pageName: string, role: string): Promise<void>;
  async removeRoleFromPage(pageName: string, role: string): Promise<void>;

  // Reportes
  async getReports(): Promise<MenuReport[]>;
  async getReport(name: string): Promise<MenuReport>;
  async addRoleToReport(reportName: string, role: string): Promise<void>;
  async removeRoleFromReport(reportName: string, role: string): Promise<void>;

  // Vista previa de menú efectivo
  async getEffectiveMenuForUser(email: string): Promise<{
    modules: string[];
    pages: MenuPage[];
    reports: MenuReport[];
  }>;
}

// Event Bus (NATS) - Sistema de Eventos Reactivos
interface UserEvent {
  type: 'user_created' | 'user_updated' | 'user_deleted' | 'user_enabled' | 'user_disabled';
  payload: {
    user: User;
    timestamp: string;
    triggered_by: string; // email del usuario que ejecutó la acción
  };
}

interface RoleEvent {
  type: 'role_created' | 'role_updated' | 'role_deleted' | 'role_assigned' | 'role_removed';
  payload: {
    role?: Role;
    user?: string; // email del usuario afectado (solo para assign/remove)
    timestamp: string;
    triggered_by: string;
  };
}

interface PermissionEvent {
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

// Event Bus Service
class EventBusService {
  // Publicación de eventos
  async publishUserEvent(event: UserEvent): Promise<void>;
  async publishRoleEvent(event: RoleEvent): Promise<void>;
  async publishPermissionEvent(event: PermissionEvent): Promise<void>;

  // Suscripción a eventos
  subscribeToUserEvents(callback: (event: UserEvent) => void): void;
  subscribeToRoleEvents(callback: (event: RoleEvent) => void): void;
  subscribeToPermissionEvents(callback: (event: PermissionEvent) => void): void;

  // Eventos de sincronización
  async publishSyncEvent(type: 'users_synced' | 'roles_synced' | 'permissions_synced'): Promise<void>;
  subscribeToSyncEvents(callback: (event: {type: string, timestamp: string}) => void): void;
}

// Reactive Agent Integration
interface ReactiveAgentConfig {
  // Eventos que activan automatizaciones
  user_created: {
    actions: ['send_welcome_email', 'assign_default_roles'];
    delay: 3000; // 3 segundos después del evento
  };
  role_assigned: {
    actions: ['update_user_permissions_cache', 'log_activity'];
    delay: 1000;
  };
  permission_updated: {
    actions: ['invalidate_user_sessions', 'notify_affected_users'];
    delay: 0;
  };
}
```

### **6.3 State Management (Zustand)**

```typescript
// User Management Store
interface UserManagementState {
  users: User[];
  roles: Role[];
  roleProfiles: RoleProfile[];
  moduleProfiles: ModuleProfile[];
  userTypes: UserType[];
  loading: boolean;
  error: string | null;
  
  // Actions
  fetchUsers: (filters?: UserFilters) => Promise<void>;
  fetchRoles: () => Promise<void>;
  createUser: (user: Partial<User>) => Promise<void>;
  updateUser: (email: string, user: Partial<User>) => Promise<void>;
  deleteUser: (email: string) => Promise<void>;
  assignRole: (email: string, role: string) => Promise<void>;
  removeRole: (email: string, role: string) => Promise<void>;
}

// Permission Store
interface PermissionState {
  permissions: DocPerm[];
  userPermissions: UserPermission[];
  activityLogs: ActivityLog[];
  accessLogs: AccessLog[];
  sharedDocs: DocShare[];
  
  // Actions
  fetchPermissions: (role?: string) => Promise<void>;
  updatePermissions: (role: string, permissions: DocPerm[]) => Promise<void>;
  grantPermission: (permission: Partial<UserPermission>) => Promise<void>;
  revokePermission: (name: string) => Promise<void>;
  fetchActivityLogs: (filters?: ActivityFilters) => Promise<void>;
  fetchAccessLogs: (filters?: AccessFilters) => Promise<void>;
}

// Menu Store
interface MenuManagementState {
  modules: ModuleDef[];
  pages: MenuPage[];
  reports: MenuReport[];
  selectedUserBlockedModules: string[];
  loading: boolean;
  error: string | null;
  
  // Actions
  fetchModules: () => Promise<void>;
  fetchPages: () => Promise<void>;
  fetchReports: () => Promise<void>;
  loadUserModuleAccess: (email: string) => Promise<void>;
  setUserModules: (email: string, blockedModules: string[]) => Promise<void>;
  updatePageRoles: (pageName: string, roles: string[]) => Promise<void>;
  updateReportRoles: (reportName: string, roles: string[]) => Promise<void>;
  getEffectiveMenu: (email: string) => Promise<void>;
}
```

---

## 🚀 IMPLEMENTACIÓN PRIORIZADA - TAREAS ATÓMICAS POR AGENTE

### **SPRINT 1: FUNDAMENTOS (2 semanas)**

#### **Backend Specialist (NestJS) - 8 tareas:**
1. **T1.1** (2h) - Crear interfaces TypeScript: User, Role, DocPerm, ActivityLog, AccessLog, DocShare, MenuPage, MenuReport, ModuleDef, BlockModule
2. **T1.2** (4h) - Implementar UserManagementService con endpoints `/users` (GET, POST, PUT, DELETE)
3. **T1.3** (3h) - Implementar RoleManagementService con endpoints `/roles` (GET, POST, PUT, DELETE)
4. **T1.4** (2h) - Implementar PermissionManagementService con endpoints `/permissions` (GET, PUT)
5. **T1.5** (3h) - Implementar AuditService con endpoints `/audit/logs` (GET, POST)
6. **T1.6** (2h) - Configurar EventBusService con NATS (publicar eventos user_created, role_assigned)
7. **T1.7** (4h) - Implementar MenuManagementService con endpoints `/menu/*` (módulos, páginas, reportes)
8. **T1.8** (2h) - Crear DTOs Zod para validación de todos los endpoints

#### **Frontend Specialist (Next.js) - 6 tareas:**
9. **T1.9** (3h) - Crear UserList component con filtros básicos (email, enabled, role)
10. **T1.10** (3h) - Crear UserForm component con campos: email, first_name, last_name, roles
11. **T1.11** (2h) - Crear RoleList component con filtros (disabled, desk_access)
12. **T1.12** (2h) - Crear RoleForm component básico (name, disabled, desk_access)
13. **T1.13** (4h) - Crear PermissionMatrix component (grid de permisos por rol)
14. **T1.14** (3h) - Configurar Zustand stores: UserManagementState, PermissionState

#### **Reactive Agent - 2 tareas:**
15. **T1.15** (2h) - Configurar listeners NATS para user_created → send_welcome_email
16. **T1.16** (2h) - Configurar listeners para role_assigned → update_permissions_cache

#### **Integration Agent - 2 tareas:**
17. **T1.17** (3h) - Verificar conexión a ERPNext API endpoints
18. **T1.18** (2h) - Test de integración BFF ↔ ERPNext

#### **Verifier Agent - 2 tareas:**
19. **T1.19** (2h) - Crear tests unitarios para UserManagementService
20. **T1.20** (2h) - Crear tests unitarios para RoleManagementService

---

### **SPRINT 2: GESTIÓN COMPLETA (3 semanas)**

#### **Backend Specialist - 6 tareas:**
21. **T2.1** (4h) - Implementar endpoints de UserPermission granular
22. **T2.2** (3h) - Implementar endpoints de RoleProfile y ModuleProfile
23. **T2.3** (4h) - Implementar DocShare endpoints para sharing de documentos
24. **T2.4** (3h) - Agregar soporte para `block_modules` y `two_factor_auth` en User
25. **T2.5** (4h) - Implementar permisos de menú (Page.roles[], Report.roles[])
26. **T2.6** (3h) - Optimizar caché de permisos con Redis

#### **Frontend Specialist - 8 tareas:**
27. **T2.7** (4h) - Completar UserForm con todas las secciones (personal, seguridad, emails)
28. **T2.8** (3h) - Completar RoleForm con UI configuration y permissions matrix
29. **T2.9** (4h) - Crear UserPicker y RolePicker components reutilizables
30. **T2.10** (3h) - Crear PermissionChecker component para validación en tiempo real
31. **T2.11** (4h) - Crear pantallas de RoleProfile y ModuleProfile
32. **T2.12** (3h) - Crear DocumentSharing component
33. **T2.13** (4h) - Implementar MenuManagement screens (módulos, páginas, reportes)
34. **T2.14** (3h) - Agregar real-time updates via WebSocket/NATS

#### **Reactive Agent - 3 tareas:**
35. **T2.15** (3h) - Automatización: user_updated → invalidate_sessions
36. **T2.16** (2h) - Automatización: permission_updated → notify_affected_users
37. **T2.17** (3h) - Automatización: role_removed → reassign_default_role

#### **Security Agent - 2 tareas:**
38. **T2.18** (3h) - Implementar validación de permisos en cada endpoint
39. **T2.19** (2h) - Configurar rate limiting y sanitización de inputs

---

### **DEPENDENCIAS ENTRE TAREAS:**

- **T1.1 → T1.2, T1.3, T1.4, T1.5, T1.7** (Interfaces primero)
- **T1.2 → T1.9** (Backend antes que Frontend)
- **T1.6 → T1.15, T1.16** (EventBus antes que listeners)
- **T1.17 → Todas las tareas de Backend** (Integración primero)
- **T1.19, T1.20 → T2.1, T2.2** (Tests antes de nuevas features)

---

### **CRITERIOS DE ACEPTACIÓN POR TAREA:**

Cada tarea debe cumplir:
1. **100% tipado TypeScript** sin `any`
2. **Tests unitarios** con >80% coverage
3. **Validación Zod** en todos los inputs
4. **Error handling** con códigos HTTP correctos
5. **Logging estructurado** para debugging
6. **Documentación JSDoc** en todos los métodos públicos

---

## �️ VERIFIER RULES - REGLAS DE VALIDACIÓN AUTOMATIZADAS

### **Reglas de Validación Automatizadas (Verifier Agent):**

#### **VR-001: Validación de Email Único**
```yaml
name: "user_email_unique"
description: "Verificar que el email no exista en ERPNext antes de crear usuario"
check: "POST /api/resource/User debe validar email único contra ERPNext"
auto_test: true
test_endpoint: "GET /api/resource/User?filters=[[\"email\",\"=\",\":email\"]]"
expected_result: "count === 0"
error_message: "Email ya existe en ERPNext"
severity: "BLOCKING"
```

#### **VR-002: Validación de Username Único**
```yaml
name: "username_unique"
description: "Validar disponibilidad de username en tiempo real"
check: "PUT /api/resource/User/:email debe validar username único"
auto_test: true
test_endpoint: "GET /api/resource/User?filters=[[\"username\",\"=\",\":username\"]]"
expected_result: "count === 0 OR username pertenece al mismo usuario"
error_message: "Username no disponible"
severity: "BLOCKING"
```

#### **VR-003: Prevención de Asignación Circular de Roles**
```yaml
name: "role_assignment_circular"
description: "Prevenir que un rol se asigne a sí mismo o cree ciclos"
check: "POST /api/resource/Has Role debe detectar asignación circular"
auto_test: true
logic: |
  if (role_to_assign === user_current_role) {
    throw Error("Circular assignment detected");
  }
error_message: "Asignación circular de roles detectada"
severity: "BLOCKING"
```

#### **VR-004: Validación de Permisos de Módulo**
```yaml
name: "module_permission_validation"
description: "Validar que usuario no bloquee todos sus módulos"
check: "PUT /api/resource/User/:email debe validar block_modules"
auto_test: true
logic: |
  const total_modules = await getModules();
  const blocked_modules = user.block_modules || [];
  if (blocked_modules.length === total_modules.length) {
    throw Error("Cannot block all modules");
  }
error_message: "No se pueden bloquear todos los módulos"
severity: "BLOCKING"
```

#### **VR-005: Integridad de Roles en Páginas/Reportes**
```yaml
name: "page_report_role_integrity"
description: "Verificar que roles asignados a páginas/reportes existan"
check: "PUT /api/resource/Page/:name y PUT /api/resource/Report/:name"
auto_test: true
test_endpoint: "GET /api/resource/Role?filters=[[\"name\",\"=\",\":role\"]]"
expected_result: "count > 0 para cada role en roles[]"
error_message: "Rol asignado no existe en ERPNext"
severity: "WARNING"
```

#### **VR-006: Validación de 2FA**
```yaml
name: "two_factor_auth_validation"
description: "Validar configuración de 2FA antes de activarla"
check: "PUT /api/resource/User/:email con two_factor_auth=true"
auto_test: true
logic: |
  if (two_factor_auth && !user.mobile_no && !user.email) {
    throw Error("2FA requiere email o teléfono");
  }
error_message: "2FA requiere email o teléfono configurado"
severity: "BLOCKING"
```

### **Reglas de Integridad de Datos:**

#### **VR-007: Consistencia de Permisos**
```yaml
name: "permission_consistency_check"
description: "Verificar que User, Role y DocPerm sean consistentes"
check: "POST/PUT de cualquier permiso"
auto_test: false
logic: |
  // Prioridad: User Permission > Role Permission > DocPerm
  // Most restrictive wins
  validatePermissionHierarchy(user_permissions, role_permissions, docperm);
error_message: "Conflicto de permisos detectado"
severity: "WARNING"
```

#### **VR-008: Validación de Cascada**
```yaml
name: "cascade_operation_validation"
description: "Validar operaciones en cascada al eliminar/deshabilitar"
check: "DELETE /api/resource/Role/:name y PUT /api/resource/User/:email (enabled=false)"
auto_test: true
logic: |
  if (deleting_role) {
    const affected_users = getUsersWithRole(role_name);
    if (affected_users.length > 0) {
      require_reassignment_to_default_role();
    }
  }
error_message: "Operación en cascada requiere reasignación"
severity: "BLOCKING"
```

### **Tests Automáticos del Verifier:**

#### **Test Suite de Seguridad:**
```typescript
describe('Verifier Rules - User Management', () => {
  test('VR-001: Email único', async () => {
    const existingEmail = 'admin@frutossecos.local';
    const response = await request(app)
      .post('/api/users')
      .send({ email: existingEmail });
    expect(response.status).toBe(400);
    expect(response.body.error).toContain('Email ya existe');
  });

  test('VR-002: Username único', async () => {
    const existingUsername = 'administrator';
    const response = await request(app)
      .put('/api/users/test@frutossecos.local')
      .send({ username: existingUsername });
    expect(response.status).toBe(400);
    expect(response.body.error).toContain('Username no disponible');
  });

  test('VR-004: Bloqueo de módulos', async () => {
    const allModules = await moduleService.getModules();
    const response = await request(app)
      .put('/api/users/test@frutossecos.local')
      .send({ block_modules: allModules.map(m => m.name) });
    expect(response.status).toBe(400);
    expect(response.body.error).toContain('No se pueden bloquear todos');
  });
});
```

### **Ejecución Automática:**
- **Pre-commit:** Todas las reglas BLOCKING
- **Pre-merge:** Todas las reglas (BLOCKING + WARNING)
- **CI/CD:** Suite completo de tests
- **Runtime:** Validaciones en tiempo real

---

## � VALIDACIONES Y REGLAS DE NEGOCIO

### **Validaciones de ERPNext (OBLIGATORIO):**
- **Email único:** Verificar duplicados en tiempo real (VR-001)
- **Username único:** Validar disponibilidad al escribir (VR-002)
- **Role assignments:** Prevenir asignación circular (VR-003)
- **Permission conflicts:** Resolver rol vs user permission vs docperm (VR-007)
- **Cascade rules:** Al eliminar rol, reasignar usuarios a rol por defecto (VR-008)

### **Reglas de Cascada:**
- **Eliminar rol:** Mover usuarios a "Desk User" o rol especificado
- **Deshabilitar usuario:** Invalidar todas las sesiones activas
- **Cambiar permisos:** Actualizar cache inmediatamente
- **Reset password:** Forzar logout de todos los dispositivos

### **Manejo de Conflictos de Permisos:**
- **Prioridad:** User Permission > Role Permission > DocPerm estándar
- **Resolución:** Most restrictive wins (deny > allow)
- **Logging:** Registrar todos los conflictos resueltos

---

## 🛡️ SEGURIDAD AVANZADA

### **2FA Integration:**
- **TOTP Support:** Google Authenticator, Authy
- **Backup Codes:** 10 códigos de recuperación
- **SMS/Email:** Opción secundaria
- **Enforcement:** Por rol o por usuario

### **Session Management:**
- **Timeout:** Configurable por rol (15min-8hrs)
- **Concurrent Sessions:** Limitar por usuario
- **Device Management:** Revocar sesiones por dispositivo
- **Refresh Tokens:** Rotación automática

### **Rate Limiting:**
- **Login attempts:** 5 intentos por 15min
- **API calls:** 1000 por minuto por usuario
- **Password reset:** 3 por hora por email
- **Permission changes:** 10 por hora por admin

### **Audit Trail Completo:**
- **Who, What, When, Where, How**
- **Before/After values** para cambios críticos
- **IP geolocation** para accesos
- **Device fingerprinting**

---

## ⚡ PERFORMANCE AVANZADO

### **Lazy Loading Strategy:**
- **Virtual scrolling:** Para listados > 1000 usuarios
- **Progressive loading:** 50 usuarios por batch
- **Intersection Observer:** Cargar al hacer scroll
- **Prefetching:** Próxima página en background

### **Caching Inteligente:**
- **Permission cache:** TTL 15min con invalidación por cambios
- **User data cache:** TTL 5min con refresh manual
- **Role hierarchy cache:** TTL 1hora
- **Search results cache:** TTL 2min

### **Optimization Techniques:**
- **Debounce searches:** 300ms delay
- **Throttle API calls:** 100ms max frequency
- **Web Workers:** Para procesamiento pesado
- **Service Worker:** Cache offline básico

---

## 🧪 TESTING STRATEGY

### **Unit Testing:**
- **Coverage mínimo:** 85%
- **Services:** Todos los métodos de API
- **Utils:** Validaciones y transformaciones
- **Components:** Renderizado básico

### **Integration Testing:**
- **API endpoints:** Todos con mock de ERPNext
- **Permission flows:** CRUD completo
- **Error scenarios:** Network failures, timeouts
- **Data consistency:** Estados compartidos

### **E2E Testing:**
- **User journeys:** Crear usuario, asignar rol, verificar permisos
- **Cross-browser:** Chrome, Firefox, Safari, Edge
- **Mobile:** iOS Safari, Android Chrome
- **Accessibility:** Screen readers, keyboard navigation

### **Test Data Management:**
- **Fixtures:** 50 usuarios de prueba con roles variados
- **Scenarios:** Edge cases y errores comunes
- **Cleanup:** Reset automático entre tests
- **Isolation:** Tests independientes

---

## 🎨 UX/UX DETALLADA

### **Micro-interacciones:**
- **Button states:** Hover, active, disabled, loading
- **Form validation:** Real-time con feedback visual
- **Success animations:** Confetti para acciones importantes
- **Error recovery:** Sugerencias automáticas

### **Loading States:**
- **Skeleton screens:** Para listados y formularios
- **Progressive disclosure:** Cargar secciones progresivamente
- **Spinners:** Contextuales (botón vs página)
- **Loading bars:** Para operaciones largas

### **Error Handling:**
- **Error boundaries:** Catch-all para React errors
- **Retry mechanisms:** 3 intentos con backoff
- **Graceful degradation:** Funcionalidad básica sin JS
- **User-friendly messages:** Explicaciones claras

### **Offline Support:**
- **Service Worker:** Cache de datos críticos
- **Sync queue:** Operaciones pendientes
- **Conflict resolution:** Manual para cambios offline
- **Status indicators:** Online/offline/syncing

---

## 🔧 BACKEND INTEGRATION COMPLETA

### **BFF Endpoints Específicos:**
```typescript
// User Management BFF Routes
POST   /api/v1/users                    // Crear usuario
GET    /api/v1/users                    // Listar con filtros
GET    /api/v1/users/:id                // Obtener usuario
PUT    /api/v1/users/:id                // Actualizar usuario
DELETE /api/v1/users/:id                // Eliminar usuario
POST   /api/v1/users/:id/enable         // Habilitar usuario
POST   /api/v1/users/:id/disable        // Deshabilitar
POST   /api/v1/users/:id/reset-password  // Reset password

// Role Management BFF Routes
GET    /api/v1/roles                    // Listar roles
POST   /api/v1/roles                    // Crear rol
GET    /api/v1/roles/:id                // Obtener rol
PUT    /api/v1/roles/:id                // Actualizar rol
DELETE /api/v1/roles/:id                // Eliminar rol
POST   /api/v1/roles/:id/clone          // Clonar rol
GET    /api/v1/roles/:id/permissions    // Permisos del rol
PUT    /api/v1/roles/:id/permissions    // Actualizar permisos

// Permission Management BFF Routes
GET    /api/v1/permissions/check        // Verificar permiso
GET    /api/v1/permissions/user/:id     // Permisos de usuario
POST   /api/v1/permissions/grant         // Conceder permiso
DELETE /api/v1/permissions/:id          // Revocar permiso
GET    /api/v1/permissions/matrix       // Matriz de permisos

// Audit BFF Routes
GET    /api/v1/audit/activity           // Activity logs
GET    /api/v1/audit/access             // Access logs
GET    /api/v1/audit/shares             // Document shares
POST   /api/v1/audit/share              // Compartir documento
```

### **Data Transformation:**
```typescript
// ERPNext → Frontend mapping
interface ERPNextUser {
  name: string;
  email: string;
  first_name: string;
  last_name?: string;
  // ... campos ERPNext
}

interface FrontendUser {
  id: string;           // name → id
  email: string;
  firstName: string;   // first_name → firstName
  lastName?: string;    // last_name → lastName
  isActive: boolean;    // enabled → isActive
  // ... campos frontend
}

// Transform utilities
export const transformUser = (erpUser: ERPNextUser): FrontendUser => ({
  id: erpUser.name,
  email: erpUser.email,
  firstName: erpUser.first_name,
  lastName: erpUser.last_name,
  isActive: !!erpUser.enabled,
  // ... mapeo de campos
});
```

### **Error Mapping:**
```typescript
// ERPNext errors → Frontend errors
const ERROR_MAP = {
  'Email Already Exists': {
    code: 'EMAIL_EXISTS',
    message: 'Este email ya está registrado',
    field: 'email'
  },
  'Username Already Exists': {
    code: 'USERNAME_EXISTS',
    message: 'Este username no está disponible',
    field: 'username'
  },
  'Permission Denied': {
    code: 'PERMISSION_DENIED',
    message: 'No tienes permisos para esta acción',
    action: 'CONTACT_ADMIN'
  }
  // ... mapeo completo
};
```

---

## 🏗️ STATE MANAGEMENT AVANZADO

### **Optimistic Updates:**
```typescript
interface UserManagementState {
  // Estado actual
  users: User[];
  loading: boolean;
  error: string | null;
  
  // Estado optimista
  pendingUpdates: Map<string, Partial<User>>;
  optimisticUsers: User[];
  
  // Actions
  updateUserOptimistic: (id: string, updates: Partial<User>) => void;
  confirmUpdate: (id: string) => void;
  rollbackUpdate: (id: string) => void;
}
```

### **Conflict Resolution:**
```typescript
interface ConflictResolution {
  detectConflicts: (local: User[], remote: User[]) => Conflict[];
  resolveConflicts: (conflicts: Conflict[], strategy: 'local' | 'remote' | 'merge') => User[];
  mergeUsers: (local: User, remote: User) => User;
}
```

### **Real-time Synchronization:**
```typescript
interface SyncManager {
  subscribeToUserChanges: (callback: (user: User) => void) => () => void;
  subscribeToPermissionChanges: (callback: (perms: DocPerm[]) => void) => () => void;
  syncWithServer: () => Promise<void>;
  handleConflict: (conflict: SyncConflict) => Promise<void>;
}
```

---

## 🌐 INTERNACIONALIZACIÓN

### **i18n Strategy:**
```typescript
// Estructura de traducciones
interface I18nMessages {
  'user_management': {
    'create_user': 'Crear Usuario',
    'edit_user': 'Editar Usuario',
    'delete_user': 'Eliminar Usuario',
    'reset_password': 'Resetear Contraseña',
    // ... más textos
  },
  'permissions': {
    'read': 'Leer',
    'write': 'Escribir',
    'create': 'Crear',
    'delete': 'Eliminar',
    // ... más textos
  },
  'errors': {
    'email_exists': 'Este email ya está registrado',
    'permission_denied': 'No tienes permisos',
    // ... más textos
  }
}
```

### **Timezone Handling:**
```typescript
interface TimezoneManager {
  getUserTimezone: () => string;
  convertToUserTime: (date: Date, timezone: string) => Date;
  formatLocalDate: (date: Date, format: string) => string;
  handleDaylightSaving: (date: Date, timezone: string) => Date;
}
```

---

## 📊 MONITORING Y ANALYTICS

### **Performance Monitoring:**
```typescript
interface PerformanceMetrics {
  trackPageLoad: (page: string, loadTime: number) => void;
  trackAPIResponse: (endpoint: string, responseTime: number) => void;
  trackUserInteraction: (action: string, duration: number) => void;
  trackError: (error: Error, context: any) => void;
}
```

### **User Analytics:**
```typescript
interface UserAnalytics {
  trackFeatureUsage: (feature: string, userId: string) => void;
  trackPermissionChanges: (userId: string, changes: PermissionChange[]) => void;
  trackLoginPatterns: (userId: string, loginData: LoginData) => void;
  generateUsageReport: (timeRange: DateRange) => UsageReport;
}
```

---

## 📋 REGLAS DE IMPLEMENTACIÓN

### **REGLA #0: BFF COMO ÚNICA PUERTA DE ENTRADA (PROJECT_CONTEXT.MD)**
- **OBLIGATORIO:** Frontend → NestJS BFF → ERPNext (NUNCA Frontend → ERPNext directo)
- **OBLIGATORIO:** Todos los servicios NestJS usan `ErpNextClientService` o `ERPNextClient` del BFF
- **OBLIGATORIO:** Los tests mockean el BFF, no ERPNext directamente
- **OBLIGATORIO:** Credenciales de ERPNext solo en variables de entorno del BFF (`.env`)

### **REGLA #1: CONSISTENCIA CON ERPNext**
- **OBLIGATORIO:** Usar exactamente los mismos nombres de campos
- **OBLIGATORIO:** Respetar las validaciones de ERPNext
- **OBLIGATORIO:** Mantener compatibilidad con API estándar

### **REGLA #2: SEGURIDAD PRIMERO**
- **OBLIGATORIO:** Validar permisos en cada operación
- **OBLIGATORIO:** Audit logging automático
- **OBLIGATORIO:** Sanitización de datos
- **OBLIGATORIO:** Rate limiting en APIs críticas

### **REGLA #3: PERFORMANCE**
- **OBLIGATORIO:** Caching inteligente de permisos
- **OBLIGATORIO:** Lazy loading de datos grandes
- **OBLIGATORIO:** Optimización de consultas
- **OBLIGATORIO:** Indicadores de carga

### **REGLA #4: UX/UX EXCELENTE**
- **OBLIGATORIO:** Interfaz intuitiva y consistente
- **OBLIGATORIO:** Feedback visual inmediato
- **OBLIGATORIO:** Manejo de errores elegante
- **OBLIGATORIO:** Accesibilidad WCAG AA

### **REGLA #5: TESTING COMPLETO**
- **OBLIGATORIO:** 85% coverage mínimo
- **OBLIGATORIO:** Tests de integración para APIs
- **OBLIGATORIO:** E2E para user journeys críticos
- **OBLIGATORIO:** Tests de accesibilidad

### **REGLA #6: MONITORING ACTIVO**
- **OBLIGATORIO:** Performance monitoring
- **OBLIGATORIO:** Error tracking
- **OBLIGATORIO:** User analytics
- **OBLIGATORIO:** Health checks automáticos

---

## 📊 MÉTRICAS DE ÉXITO

### **Métricas Funcionales:**
- ✅ 100% de doctypes de ERPNext cubiertos
- ✅ Todos los campos mapeados correctamente
- ✅ API endpoints funcionando
- ✅ Permisos validados correctamente

### **Métricas de Performance:**
- ✅ < 2s tiempo de carga para listados
- ✅ < 500ms tiempo de respuesta para CRUD
- ✅ < 100ms validación de permisos
- ✅ 99.9% uptime del módulo

### **Métricas de UX:**
- ✅ < 3 clicks para cualquier operación común
- ✅ 100% accesibilidad WCAG AA
- ✅ Mobile-first responsive design
- ✅ Dark mode disponible

---

## 🧪 PRUEBAS DE FUNCIONAMIENTO - END-TO-END

### **Suite de Pruebas de Integración Completa:**

#### **E2E-001: Flujo Completo de Creación de Usuario**
```typescript
describe('E2E-001: Usuario Creation Flow', () => {
  test('Crear usuario con rol asignado', async () => {
    // 1. Backend: Crear usuario vía BFF
    const newUser = {
      email: 'test.user@frutossecos.local',
      first_name: 'Test',
      last_name: 'User',
      roles: ['Sales User']
    };
    
    const response = await request(app)
      .post('/api/users')
      .send(newUser)
      .expect(201);
    
    expect(response.data.email).toBe(newUser.email);
    expect(response.data.roles).toContain('Sales User');
    
    // 2. Verificar en ERPNext
    const erpUser = await erpClient.get('User', newUser.email);
    expect(erpUser.email).toBe(newUser.email);
    
    // 3. Frontend: Listar usuarios debe mostrar nuevo usuario
    await page.goto('/admin/users');
    await expect(page.locator(`text=${newUser.email}`)).toBeVisible();
    
    // 4. Verificar evento NATS publicado
    expect(natsEvents).toContainEqual({
      type: 'user_created',
      payload: expect.objectContaining({
        user: expect.objectContaining({ email: newUser.email })
      })
    });
  });
});
```

#### **E2E-002: Gestión de Permisos de Menú**
```typescript
describe('E2E-002: Menu Permission Management', () => {
  test('Asignar rol a página y verificar acceso', async () => {
    // 1. Backend: Asignar 'Sales Manager' a página 'permission-manager'
    const pageResponse = await request(app)
      .put('/api/menu/pages/permission-manager')
      .send({
        roles: [...existingRoles, { role: 'Sales Manager', parent: 'permission-manager' }]
      })
      .expect(200);
    
    // 2. Crear usuario con rol 'Sales Manager'
    const testUser = await createTestUser('manager@frutossecos.local', ['Sales Manager']);
    
    // 3. Login como test user
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({ email: 'manager@frutossecos.local', password: 'test123' })
      .expect(201);
    
    // 4. Verificar que puede acceder a la página
    const menuResponse = await request(app)
      .get('/api/menu/effective/manager@frutossecos.local')
      .set('Authorization', `Bearer ${loginResponse.token}`)
      .expect(200);
    
    expect(menuResponse.data.pages).toContainEqual(
      expect.objectContaining({ name: 'permission-manager' })
    );
    
    // 5. Frontend: Verificar que página aparece en menú
    await page.goto('/login');
    await page.fill('[data-testid=email]', 'manager@frutossecos.local');
    await page.fill('[data-testid=password]', 'test123');
    await page.click('[data-testid=login-button]');
    
    await expect(page.locator('text=Role Permissions Manager')).toBeVisible();
  });
});
```

#### **E2E-003: Bloqueo de Módulos por Usuario**
```typescript
describe('E2E-003: Module Blocking', () => {
  test('Bloquear módulo Stock para usuario', async () => {
    // 1. Backend: Bloquear módulo Stock para usuario
    const blockResponse = await request(app)
      .put('/api/users/test@frutossecos.local')
      .send({
        block_modules: [{ module: 'Stock', parent: 'test@frutossecos.local', parenttype: 'User' }]
      })
      .expect(200);
    
    // 2. Verificar menú efectivo no incluye Stock
    const menuResponse = await request(app)
      .get('/api/menu/effective/test@frutossecos.local')
      .expect(200);
    
    expect(menuResponse.data.modules).not.toContain('Stock');
    
    // 3. Frontend: Verificar que módulo Stock no aparece
    await page.goto('/dashboard');
    await expect(page.locator('text=Stock')).not.toBeVisible();
    
    // 4. Intentar acceder directamente a Stock (debe ser bloqueado)
    const stockResponse = await request(app)
      .get('/api/stock/items')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
    
    expect(stockResponse.body.error).toContain('Module blocked for user');
  });
});
```

#### **E2E-004: Eventos Reactivos en Tiempo Real**
```typescript
describe('E2E-004: Reactive Events', () => {
  test('User assignment triggers cache update', async () => {
    // 1. Mock de listener NATS
    const cacheUpdateSpy = jest.fn();
    natsClient.subscribe('role_assigned', cacheUpdateSpy);
    
    // 2. Backend: Asignar rol a usuario
    await request(app)
      .post('/api/users/test@frutossecos.local/roles')
      .send({ role: 'Accounts Manager' })
      .expect(201);
    
    // 3. Verificar que evento fue publicado
    await waitFor(() => {
      expect(cacheUpdateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'role_assigned',
          payload: expect.objectContaining({
            user: 'test@frutossecos.local',
            role: expect.objectContaining({ name: 'Accounts Manager' })
          })
        })
      );
    }, 5000);
    
    // 4. Verificar que cache fue actualizado
    const cachedUser = await cache.get(`user_permissions:test@frutossecos.local`);
    expect(cachedUser.roles).toContain('Accounts Manager');
  });
});
```

#### **E2E-005: Validaciones de Seguridad Automáticas**
```typescript
describe('E2E-005: Security Validations', () => {
  test('VR-001: Email único bloquea duplicados', async () => {
    const response = await request(app)
      .post('/api/users')
      .send({
        email: 'admin@frutossecos.local', // ya existe
        first_name: 'Duplicate',
        last_name: 'Admin'
      })
      .expect(400);
    
    expect(response.body.error).toContain('VR-001: Email ya existe en ERPNext');
  });
  
  test('VR-004: No se pueden bloquear todos los módulos', async () => {
    const allModules = await moduleService.getModules();
    
    const response = await request(app)
      .put('/api/users/test@frutossecos.local')
      .send({
        block_modules: allModules.map(m => ({ 
          module: m.name, 
          parent: 'test@frutossecos.local', 
          parenttype: 'User' 
        }))
      })
      .expect(400);
    
    expect(response.body.error).toContain('VR-004: No se pueden bloquear todos');
  });
});
```

### **Pruebas de Performance:**

#### **PERF-001: Carga de Listados**
```typescript
describe('PERF-001: List Loading Performance', () => {
  test('User list carga en < 2s con 1000 usuarios', async () => {
    const startTime = Date.now();
    
    const response = await request(app)
      .get('/api/users?limit=1000')
      .expect(200);
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    expect(duration).toBeLessThan(2000);
    expect(response.data.length).toBe(1000);
  });
});
```

#### **PERF-002: Validación de Permisos**
```typescript
describe('PERF-002: Permission Validation Performance', () => {
  test('hasPermission responde en < 100ms', async () => {
    const startTime = Date.now();
    
    const response = await request(app)
      .post('/api/permissions/check')
      .send({
        user: 'test@frutossecos.local',
        doctype: 'User',
        permission: 'read'
      })
      .expect(200);
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    expect(duration).toBeLessThan(100);
    expect(response.data.has_permission).toBe(true);
  });
});
```

### **Pruebas de Carga (Stress Testing):**

#### **STRESS-001: Concurrencia de Usuarios**
```typescript
describe('STRESS-001: Concurrent User Operations', () => {
  test('100 usuarios creados simultáneamente sin errores', async () => {
    const promises = Array.from({ length: 100 }, (_, i) => 
      request(app)
        .post('/api/users')
        .send({
          email: `stress.test.${i}@frutossecos.local`,
          first_name: `Stress`,
          last_name: `Test ${i}`
        })
    );
    
    const results = await Promise.allSettled(promises);
    const successful = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.filter(r => r.status === 'rejected').length;
    
    expect(successful).toBeGreaterThan(95); // 95% success rate
    expect(failed).toBeLessThan(5);
  });
});
```

### **Pruebas de UI/UX:**

#### **UI-001: Responsive Design**
```typescript
describe('UI-001: Responsive Design', () => {
  const viewports = ['iPhone X', 'iPad', 'Desktop'];
  
  viewports.forEach(viewport => {
    test(`User management funciona en ${viewport}`, async () => {
      await page.setViewportSize({ width: viewport === 'iPhone X' ? 375 : 1024, height: 667 });
      await page.goto('/admin/users');
      
      // Verificar elementos clave son visibles y usables
      await expect(page.locator('[data-testid=user-list]')).toBeVisible();
      await expect(page.locator('[data-testid=create-user-button]')).toBeVisible();
      
      // Probar interacción
      await page.click('[data-testid=create-user-button]');
      await expect(page.locator('[data-testid=user-form]')).toBeVisible();
    });
  });
});
```

### **Comando de Ejecución de Todas las Pruebas:**
```bash
# Backend Tests
npm run test:unit          # Tests unitarios de servicios
npm run test:integration   # Tests de integración con ERPNext
npm run test:e2e          # Tests end-to-end completos
npm run test:performance  # Tests de performance
npm run test:stress       # Tests de carga

# Frontend Tests
npm run test:components   # Tests de componentes React
npm run test:ui          # Tests de UI/UX con Playwright

# Full Suite
npm run test:all          # Todas las pruebas con coverage report
```

### **Métricas de Calidad Exigidas:**
- **Coverage:** >90% lines, >85% branches, >95% functions
- **Performance:** <2s listados, <100ms validaciones, <500ms CRUD
- **Confiabilidad:** >99.9% uptime, <0.1% error rate
- **Usabilidad:** WCAG AA compliance, mobile-first responsive

---

## 🏆 ESTADO FINAL - ACTUALIZADO 2026-04-06

### **Investigación y Specs:**
**Investigación:** ✅ COMPLETADA  
**Análisis:** ✅ EXHAUSTIVO CON LUPA (23 doctypes, 47 roles)  
**Documentación:** ✅ COMPLETA  
**Especificaciones:** ✅ DETALLADAS  
**Pruebas:** ✅ COMPLETAS (E2E, Performance, Stress, UI/UX)  

### **Implementación Backend (BFF):**
**NestJS BFF - Módulo Users:** ✅ IMPLEMENTADO (43 servicios)
- ✅ `user-management.service.ts` - CRUD completo de usuarios
- ✅ `role-management.service.ts` - Gestión de 47 roles estándar
- ✅ `permission-management.service.ts` - Permisos granulares
- ✅ `module-profile.service.ts` - Perfiles de módulo
- ✅ `role-profile.service.ts` - Perfiles de rol
- ✅ `activity-log.service.ts` - Tracking y auditoría
- ✅ `access-log.service.ts` - Logs de acceso
- ✅ `cache.service.ts` - Caching con Redis
- ✅ `advanced-validation.service.ts` - Validaciones VR-001 a VR-008
- ✅ `bulk-operations.service.ts` - Operaciones masivas
- ✅ `import-export.service.ts` - Import/Export CSV/Excel
- ✅ `workflow-automation.service.ts` - Automatización de workflows
- ✅ `notification-service.service.ts` - Sistema de notificaciones
- ✅ `audit-trail.service.ts` - Audit trail completo

### **Implementación Frontend (Next.js):**
**Sprint 4 Components:** ✅ IMPLEMENTADOS
- ✅ `AdvancedBulkEditor.tsx` - Editor masivo de usuarios
- ✅ `WorkflowDesigner.tsx` - Diseñador de workflows
- ✅ `NotificationCenter.tsx` - Centro de notificaciones
- ✅ `AdvancedImportExport.tsx` - Import/Export avanzado
- ✅ `UserList.tsx`, `UserForm.tsx`, `RoleList.tsx` - Componentes base
- ✅ `ActivityTimeline.tsx`, `ModuleProfileManager.tsx` - Componentes soporte

### **Testing Sprint 4:**
**Estado actual:** 🔄 EN PROGRESO
- ✅ Tests creados para todos los componentes
- ✅ Hooks creados: `useBulkOperations`, `useWorkflows`, `useNotifications`, `useImportExport`
- ✅ Dependencias instaladas: vitest, @testing-library/react, jsdom
- 🔄 Path resolution en Vitest pendiente de configurar

### **Infraestructura:**
- ✅ NestJS BFF corriendo en puerto 3000
- ✅ ERPNext API funcional en puerto 8000
- ✅ PostgreSQL conectado en puerto 5432
- ✅ NATS Event Bus en puerto 4222
- ✅ Redis caching en puerto 6379
- ✅ Frontend Next.js en puerto 3001

---

**Próximo Paso:** Completar configuración de Vitest para resolver path aliases `@/*` y ejecutar suite completo de tests de Sprint 4.

**Agente Asignado:** Verifier (Chaos Monkey) + Frontend Specialist  
**Priority:** ALTA - Tests de Sprint 4 pendientes de ejecución

---

*Actualizado por Memory Agent - 2026-04-06. Investigación completada con análisis exhaustivo de 23 doctypes, 47 roles estándar y suite completo de pruebas. Backend y Frontend implementados. Pendiente: ejecución de tests.*
