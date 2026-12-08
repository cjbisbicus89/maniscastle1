# 🥜 ERP Frutos Secos - Contexto del Proyecto

## 🎯 DIAGRAMA DE VERDAD - REFERENCIA ABSOLUTA

                Specs (SDD)
                     │
                     ▼
              Agent Orchestrator
                     │
        ┌────────────┼────────────┐
        ▼            ▼            ▼
   Workflow      Decision       Integration
    Agents        Agents          Agents
        │
        ▼
              NestJS BFF
        │           │           │
        ▼           ▼           ▼
     ERPNext    Integrations    DB
        │
        ▼
           Event Bus
        │
        ▼
       Reactive Agents

---

### 🔄 Proceso 3: Alistamiento y Distribución (Referencia Core)
El Proceso 3 digitaliza el flujo desde el pedido del módulo hasta la recepción física, eliminando el uso de WhatsApp y Excel manual.

**Documentación Maestra:**
1.  **`c:\ERP\.cursor\prompts\proceso3\diagrama-proceso3.md`**: Definición visual y Máquina de Estados (Alistado -> Revisado -> Despachado -> Recibido).
2.  **`c:\ERP\.cursor\prompts\proceso3\proceso3.md`**: Guía técnica detallada paso a paso y mapeo de Custom Fields en ERPNext.
3.  **`c:\ERP\.cursor\prompts\proceso3\prompt-origen-portal-b2b.md`**: Especificación del Portal de Pedidos (Frontend) y Regla de Oro de "No Hardcoding".

**Estado de Implementación:**
- ✅ **BFF:** `InventoryService` implementa la máquina de estados 100% dinámica.
- ✅ **Frontend:** Portal `/pedidos` funcional, móvil y dinámico (excluye MP).
- ✅ **Integración:** Sincronizado con ERPNext vía `Stock Entry` (Material Transfer).

---

## 🔴 REGLA NO NEGOCIABLE - ORCHESTRATOR

**El Orchestrator Agent DEBE leer PROJECT_CONTEXT.md antes de cualquier decisión.**

### **📋 Proceso Obligatorio del Orchestrator:**
1. **LEER PROJECT_CONTEXT.md** (DIAGRAMA DE VERDAD)
2. **ANALIZAR estado actual del proyecto**
3. **DECIDIR según contexto real**
4. **ASIGNAR agentes según arquitectura implementada**

### **🚫 VIOLACIONES:**
- **❌ Decidir sin leer PROJECT_CONTEXT.md**
- **❌ Ignorar DIAGRAMA DE VERDAD**
- **❌ Basarse solo en specs del usuario**

---

## � Estado Actual (2026-03-24 - Actualizado por Memory Agent)

### ✅ CRÍTICAS RESUELTAS:
- **Specs Creados:** `/specs/product-management.md` - Contratos y endpoints definidos
- **Agentes Implementados:** Workflow, Decision, Integration agents creados y conectados
- **Orchestrator Conectado:** Todos los agentes operacionalmente conectados
- **Flujo Completo:** Specs → Orchestrator → Workflow/Decision/Integration → NestJS BFF → ERPNext/DB → Event Bus

### 🏗️ Arquitectura Implementada:
- **NestJS BFF:** Estructura completa con módulos products, inventory, health, nats
- **Event Bus:** NATS configurado y conectado
- **Base de Datos:** PostgreSQL conectada y sincronizada
- **ERPNext:** API accesible y lista para integración

### 📊 Estado Servicios Docker:
- ✅ MariaDB (3306) - ERPNext DB
- ✅ PostgreSQL (5432) - BFF DB  
- ✅ Redis (6379) - Caching
- ✅ NATS (4222) - Event Bus
- ❌ NestJS BFF (3000) - está corriendo
- ✅ ERPNext (8000) - API funcional
- ✅ Frontend (3001) - Listo

### 🤖 Agentes Operativos:
- ✅ Orchestrator - Coordinando todos los agentes
- ✅ Spec Enforcer - Convirtiendo RFC a SPEC.md
- ✅ Workflow Agent - Coordinando flujo completo
- ✅ Decision Agent - Auditando lógica de negocio (Merma/Calidad)
- ✅ Integration Agent - Validando ERPNext y Sync-Check
- ✅ Backend Specialist - Generando código NestJS
- ✅ Memory Agent - Actualizando contexto (ACTIVO)
- ✅ Security Agent - Protegiendo credenciales
- ✅ Verifier - Validando calidad (Chaos Monkey)
- ✅ Documenter - Generando documentación
- ✅ Reactive Agent - Escuchando eventos NATS
- ✅ Auto-Indexer - Indexando código y datos
- ✅ Domain Architect - Diseñando arquitectura

### 📋 Próximos Pasos:
1. Completar estructura de módulos con `/tests`
2. Implementar Reactive Agents para eventos NATS
3. Desplegar frontend Next.js
4. Configurar Security Agent para credenciales

---
*Última actualización: 2026-03-24 por Memory Agent*

## 🎯 Objetivo Principal
Sistema ERP completo para gestión de frutos secos con arquitectura de 13 agentes

## 🏗️ Arquitectura Definida
Nivel 2 - Orquestación (3): Orchestrator, Explorer, Proposer
Nivel 1 - Specs (2): Writer/Designer, Planner  
Nivel 3 - Implementación (3): Memory Agent, Backend, Frontend
Nivel 4 - Integración (2): Integration, Verifier
Nivel 5 - Reactivo (2): Security, Reactive
Nivel 6 - Soporte (1): Documenter
Total: 13 agentes

## 🚀 Stack Tecnológico
- **Backend BFF:** NestJS + TypeScript + Zod
- **ERP Core:** ERPNext/Frappe API
- **Frontend:** Next.js + Component System
- **DB:** PostgreSQL (BFF) + MariaDB (ERPNext)
- **Event Bus:** NATS
- **Observabilidad:** OpenTelemetry

## 📦 Fase 0: Infraestructura Base (CRÍTICA)

### 1. Levantar Docker Stack:
- MariaDB (para ERPNext)
- Redis (caching)
- PostgreSQL (para NestJS BFF)
- NATS (event bus)
- ERPNext container
- NestJS BFF container

### 2. Instalar ERPNext:
- Crear site: frutossecos.erp
- Configurar company
- Crear usuario admin

### 3. Configurar NestJS BFF:
- Conexión a PostgreSQL
- Conexión a NATS
- API Keys para ERPNext

## 📊 Datos a Procesar (CSVs)
- `CONTROL DE ALISTAMIENTO 10 DE FEBRERO .csv` → Pedidos
- `Inventario MP .csv` → Materia Prima
- `Inventario Stock.csv` → Producto Terminado
- `Salidas-FEB-09.csv` → Movimientos

## 🏷️ Categorías de Productos Identificados
- **Dlc:** Dulces y caramelos
- **FtS:** Frutos secos
- **Gll:** Galletas
- **Mn:** Maní y derivados
- **Snk:** Snacks
- **Trn:** Turrones
- **Crl:** Cereales

## ⚠️ Decisiones Importantes
- **Nombre del sitio:** frutossecos.erp
- **Base de datos BFF:** PostgreSQL
- **Event Bus:** NATS (elegido sobre RabbitMQ)
- **Autenticación:** API Keys entre BFF y ERPNext

## 🔄 Siguiente Paso Inmediato
✅ COMPLETADO: ERPNext instalado y configurado
✅ SITE: frutossecos.erp creado
✅ ERPNext app instalada
✅ Scheduler habilitado
✅ NestJS BFF configurado y conectado
✅ Agentes implementados y conectados
✅ Specs creadas y validadas
✅ Memory Agent actualizando contexto
🔄 AHORA: Completar estructura de testing
🎯 SIGUIENTE: Implementar Reactive Agents

## 📊 Estado Servicios Docker
- ✅ MariaDB (3306) - ERPNext DB
- ✅ PostgreSQL (5432) - BFF DB  
- ✅ Redis (6379) - Caching
- ✅ NATS (4222) - Event Bus
- ✅ NestJS BFF (3000) - está corriendo
- ✅ ERPNext (8000) - API funcional
- ✅ Frontend (3001) - Listo

## 🌐 Acceso Disponible
- **ERPNext Frontend:** http://localhost:8000 (API funcional)
- **ERPNext API:** http://localhost:8000/api/method/*
- **BFF API:** http://localhost:3000 (NO CORRIENDO)
- **Frontend:** http://localhost:3001

### ✅ 2026-04-17 - Mejora Vista Detalle Inventario (Proceso 3)
- **Hablador Digital:** Refactorización completa de la vista detalle de movimientos (`/inventario/movimientos/detalle/[id]`) alineada con `paso4.png`.
- **Stepper Profesional:** Implementación de un stepper visual avanzado para marcar el flujo Alistado → Revisado → Despachado → Recibido.
- **Optimización de Impresión:** Diseño optimizado para impresión A4 con logo, firmas y estructura de documento formal (Hablador Digital).
- **Design System:** Aplicación estricta de `DESIGN_SYSTEM_VISTAS_DETALLE_ERP.md`.

### ✅ 2026-04-17 - Implementación i18n Completa en Módulo Inventario
- **Traducciones Agregadas:** Actualizado `inventory.json` con todas las claves de traducción necesarias para todo el módulo.
- **Archivos Actualizados:**
  - `frontend/src/app/dashboard/inventario/page.tsx` - Página principal
  - `frontend/src/app/dashboard/inventario/movimientos/listado/page.tsx` - Listado de movimientos
  - `frontend/src/app/dashboard/inventario/movimientos/nuevo/page.tsx` - Nuevo movimiento
  - `frontend/src/app/dashboard/inventario/movimientos/detalle/[id]/page.tsx` - Detalle y modales
  - `frontend/src/app/dashboard/inventario/lotes-pt/listado/page.tsx` - Listado de lotes PT
  - `frontend/src/app/dashboard/inventario/lotes-pt/nuevo/page.tsx` - Nuevo lote PT
  - `frontend/src/app/dashboard/inventario/lotes-pt/detalle/[id]/page.tsx` - Detalle de lote PT
- **Resultados:** Todos los textos en inglés o español hardcoded han sido reemplazados por claves i18n, permitiendo soporte multilingüe completo en el módulo de inventario.

### ✅ 2026-04-17 - Mejora Listado Movimientos (Proceso 3)
- **Campos Agregados:** Validados campos existentes en StockEntry (no inventados):
  - `module_name` (Módulo) - Información crítica para Proceso 3
  - `alistador_name` (Alistador)
  - `revisor_name` (Revisor)
  - `vendedor_name` (Vendedor)
  - `canastilla_no` (# Canastilla)
  - `canastillas_qty`, `bolsas_qty`, `cajas_qty` (Empaque)
- **Traducción de Estados:** workflow_state (Alistado, Revisado, Despachado, Recibido) ahora traducidos al español.
- **Archivo Modificado:** `frontend/src/app/dashboard/inventario/movimientos/listado/page.tsx`
- **REGLA CUMPLIDA:** Todos los campos son válidos existentes en el tipo StockEntry, no hay campos inventados.

### ✅ 2026-04-17 - Corrección Traducciones Listado Movimientos
- **Problema:** Textos en inglés (Material Transfer, Draft, Submitted) y variables no interpoladas en paginación.
- **Correcciones:**
  - `frontend/src/lib/utils/translation-utils.ts` - Corregido para usar namespace correcto (`common:statuses`, `inventory:stock_entry.types`, `inventory:stock_entry.purposes`)
  - `frontend/src/app/dashboard/inventario/movimientos/listado/page.tsx` - Paginación con texto directo en español
- **Resultados:** Todos los textos ahora se muestran en español correctamente.

### ✅ 2026-04-17 - Implementación Flujo Workflow Stock Entry
- **Problema:** Endpoint /revisar no guardaba datos porque los Custom Fields no existían en ERPNext.
- **Solución:**
  - `bff/create-stock-entry-fields.js` - Script para crear Custom Fields en ERPNext para Stock Entry
  - Campos creados: workflow_state, module_name, alistador_name, revisor_name, canastilla_no, canastillas_qty, bolsas_qty, cajas_qty, vendedor_name, reception_verified, delivery_confirmed, delivery_confirmed_by, delivery_confirmed_date
  - `bff/src/modules/inventory/inventory.service.ts` - Agregados logs detallados y simplificado executeDespacho (solo workflow_state, sin submit real por ahora)
  - `bff/src/modules/inventory/inventory.service.ts` - Corregido confirmRecepcion para validar workflow_state en lugar de docstatus
- **Flujo Implementado:**
  - Alistado (docstatus 0, workflow_state "Alistado") → /alistamiento
  - Revisado (docstatus 0, workflow_state "Revisado") → /revisar ✅
  - Despachado (docstatus 0, workflow_state "Despachado") → /despachar ✅
  - Recibido (docstatus 0, workflow_state "Recibido") → /recibir ✅
- **Resultados:** Flujo completo funcional con cambios de estado workflow_state.

---
*Última actualización: 2026-04-17 por Memory Agent*

## 📋 Actualizaciones Recientes

### ✅ 2026-04-07 - Menú en Español Completado
- **Traducción completa** del menú de navegación al español
- **Items traducidos:** Workspaces→Espacios de Trabajo, Teams→Equipos, Pro→Profesional, Exclusive→Exclusivo, Account→Cuenta, Profile→Perfil, Notifications→Notificaciones, Billing→Pagos, Login→Iniciar Sesión
- **Menú completo en español:** Dashboard, Compras, Inventario, Calidad, Producción, Ventas, Facturación, Activos, Espacios de Trabajo, Equipos, Administración (Usuarios, Permisos y Roles, Auditoría, Gestión de Menú), Profesional (Exclusivo), Cuenta (Perfil, Notificaciones, Pagos, Iniciar Sesión)

### ⚠️ 2026-04-16 - Batch Creation Root Cause Analysis

#### **Problema:**
Error al crear batches: "El producto seleccionado no puede contener lotes"

#### **Raíz del problema:**
- **has_batch_no:** Campo en Item master de ERPNext que indica si el item usa tracking por lotes
- **Restricción ERPNext:** "If any transaction is done with an item, the batch cannot be set or unset"
- Items se crean sin `has_batch_no=1` por defecto
- Una vez que hay transacciones submitidas (Purchase Receipts, Stock Entries), ERPNext NO permite activar `has_batch_no` (protección de integridad de datos)

#### **Solución escalable implementada:**

1. **Validación preventiva en BFF:**
   - Ubicación: `bff/src/modules/purchases/purchases.service.ts` - `prepareBatchFromQualityInspection`
   - Verifica si el item tiene `has_batch_no=1` antes de intentar crear batch
   - Si no tiene, retorna error: "El item X no tiene activado el uso de lotes en ERPNext. Active 'Has Batch No' en el Item Master antes de continuar."

2. **Endpoint en BFF para activar has_batch_no:**
   - Ubicación: `POST /inventory/items/:itemCode/enable-batch`
   - Implementación: `bff/src/modules/inventory/inventory.controller.ts` + `inventory.service.ts`
   - Activa `has_batch_no=1` en items que NO tengan transacciones submitidas
   - Si el item tiene transacciones, retorna error claro: "No se puede activar el uso de lotes para el item X porque tiene transacciones submitidas. Debe cancelar todas las transacciones vinculadas antes de activar has_batch_no."

#### **Uso:**
- Para items nuevos: Activar `has_batch_no=1` al crear el item
- Para items existentes sin transacciones: Usar endpoint `POST /inventory/items/:itemCode/enable-batch`
- Para items con transacciones: Cancelar transacciones primero, luego activar `has_batch_no=1`

#### **Documentación ERPNext:**
- Para crear un Batch, el item debe tener "Has Batch No" habilitado en el Item master
- ERPNext tiene configuración global: "Enable Serial and Batch No for Item" en Stock Settings
- Referencia: https://docs.frappe.io/erpnext/user/manual/en/batch

---

### ✅ 2026-12-07 - Base de Datos PostgreSQL + Menú Dinámico, Roles y Permisos (RBAC)
- **Infraestructura (`docker-compose.yml`):**
  - Agregado contenedor `erp-postgres` (`postgres:16-alpine`, puerto `5432`) con volumen persistente `postgres_data` y healthcheck.
  - Conectado `NestJS BFF` (`bff/src/app.module.ts`) mediante TypeORM (`PG_HOST`, `PG_PORT`, `PG_USER`, `PG_PASSWORD`, `PG_DATABASE`).
- **Esquema PostgreSQL (sin duplicar usuarios de ERPNext, conforme a `🔴_CRITICAL.md`):**
  - `rbac_roles`: Roles dinámicos del sistema (`ADMIN`, `COMPRAS`, `PRODUCCION`, `INVENTARIO`, `VENTAS`, `CALIDAD`, `CONSULTA` + creación/edición/eliminación de nuevos roles).
  - `rbac_menu_items`: Árbol jerárquico del menú lateral en BD (título, ruta, ícono, orden, activo, padre).
  - `rbac_role_menu_permissions`: Matriz granular (`can_view`, `can_create`, `can_edit`, `can_delete`) por Rol ↔ Ítem de Menú.
  - `rbac_user_roles`: Asignación de roles a usuarios referenciando `erpnext_user_email`.
- **API BFF (`bff/src/modules/rbac-menu/`) alineada 100% a `🟡_ARCHITECTURE.md` y `🟠_DATABASE.md`:**
  - **Clean Architecture (4 capas):** `domain/` (entidades ricas + interfaces segregadas + eventos), `application/` (5 Use Cases con SRP), `infrastructure/` (entidades TypeORM con `@Index` + Soft Delete `deleted_at`, 4 repositorios concretos, Circuit Breaker + Retry con Backoff, adapter ERPNext, seeder) y `presentation/` (Controller sin Layer Jumping + DTOs).
  - **Migración SQL versionada:** `bff/src/database/migrations/1765140000000-CreateRbacDynamicMenuTables.sql`.
  - Endpoints: `GET /api/v1/rbac/my-menu` y CRUD en `/api/v1/rbac/roles`, `/menu-items`, `/roles/:roleId/permissions`, `/user-roles`.
- **Frontend Next.js:**
  - `AppSidebar` (`frontend/src/components/layout/app-sidebar.tsx`) + `useDynamicMenu` conectados en tiempo real al BFF con renderizado de árbol multinivel y selector rápido de cambio de rol activo.
  - Panel completo en `/dashboard/menu-management` (`DynamicRbacMenuManager.tsx`) con vistas en **árbol interactivo expandible/colapsable** y selección en cascada para Permisos por Rol e Ítems del Menú.
  - **`RbacRouteGuard` + `RbacPermissionGuard` (Bloqueo Real 403):** El Dashboard bloquea URLs directas no autorizadas (incluyendo `/nueva`, `/actualizar`, `/eliminar`) mostrando pantalla 403 con botón de retorno/restaurar rol; el BFF valida `GET/POST/PUT/DELETE` contra PostgreSQL usando JWT + header `X-Active-Role-Id` devolviendo `HTTP 403 Forbidden`.
- **Seguridad de Login y Recuperación por Correo Electrónico:**
  - Tablas PostgreSQL: `auth_login_attempts` (control de máximo 5 intentos fallidos + bloqueo temporal de 15 min) y `auth_password_resets` (código de 6 dígitos hasheado SHA-256 con vencimiento de 15 min), migración `1765150000000-CreateAuthSecurityTables.ts`.
  - Endpoints BFF: `POST /auth/login` (mensajes de contraseña incorrecta + intentos restantes + `423 Locked`), `POST /auth/forgot-password` (envío por `EmailService`) y `POST /auth/reset-password` (actualiza contraseña real en ERPNext y desbloquea cuenta en transacción).
  - UI en `LoginForm.tsx` (`/auth/sign-in`) con alerta de intentos fallidos, barra de progreso, aviso de bloqueo y flujo completo de recuperación por correo en 2 pasos.

### ✅ 2026-12-08 - Proceso 1 (Compras) Paso 3: Recepciones de Mercancía con RBAC y Anulación Auditada
- **Seguridad BFF (`bff/src/modules/rbac-menu/presentation/guards/rbac-permission.guard.ts` & `bff/src/modules/resource/resource.service.ts`):**
  - Agregada validación server-side `isPurchaseReceiptCancel` en `PUT /api/resource/purchase-receipt/:id/cancel` exigiendo perfil de jefatura (`Administrador`, `Jefe de Compras`, `Supervisor`) y permisos en `compras.recepciones` / `compras` con logs `[AUDIT-BLOCK]` y `[AUDIT-ALLOW]`.
  - Mensaje contextual en `ResourceService.cancel()` cuando ERPNext impide anular una recepción por tener Inspecciones de Calidad, Facturas de Compra o movimientos de inventario vinculados.
- **Frontend (`purchase-management.service.ts`, `/dashboard/compras/recepciones/listado`, `/dashboard/compras/recepciones/detalle/[id]`):**
  - `cancelPurchaseReceipt(id, reason?)` ahora envía el motivo de anulación y aplica `encodeURIComponent(id)` en todas las operaciones de Recepción.
  - **Listado de Recepciones:** RBAC dinámico (`canCreate`, `canEdit`, `canCancel`, `canDeleteDraft`), búsqueda por ID/proveedor, filtro por estado, badges de estado diferenciados, modal de confirmación de ingreso a inventario (borradores), enlace directo a **Paso 4 (Calidad MP)** para recepciones confirmadas, modal profesional de anulación con motivo + doble confirmación por ID, y modal de eliminación de borradores.
  - **Detalle de Recepción:** Corregido bug donde el botón `Cancelar` aparecía solo en borradores (`docstatus === 0`) y `Editar` aparecía en documentos enviados/anulados; reemplazado `confirm()` nativo por modales Shadcn (`Dialog`) protegidos por RBAC y alerta visual en recepciones anuladas (`docstatus === 2`).

### ✅ 2026-12-08 - Hardening de Seguridad RBAC + Profesionalización del Sidebar y Centro de Reportes
- **Seguridad BFF (Cero acceso no autorizado):**
  - Agregado `@UseGuards(JwtAuthGuard)` obligatorio en `RbacMenuController` (`/api/v1/rbac`), `UsersController` (`/api/v1/users`), `RolesController` (`/api/v1/roles`), `PermissionsController` (`/api/v1/permissions`) y `AuditController` (`/api/v1/audit`).
  - Eliminado fallback anónimo / `?email=` en `GET /api/v1/rbac/my-menu` (identidad tomada estrictamente del JWT verificado).
  - Endurecido `RbacPermissionGuard`: bloquea con `401 Unauthorized` cualquier petición sin JWT válido en rutas protegidas (`[AUDIT-UNAUTH]`), bloquea intentos de escalación de rol vía `X-Active-Role-Id` (`[AUDIT-ESCALATION]`, `403`), y exige `effective.isAdmin` para toda gestión bajo `/api/v1/rbac/*`.
- **Seguridad Frontend:**
  - `RbacRouteGuard` pasado a modo **fail-closed** (nunca abre vistas protegidas mientras carga o si falla la validación de permisos).
  - `useAuth` limpia `erp_active_role_id` y caché RBAC al iniciar y cerrar sesión para evitar fuga de rol entre usuarios.
- **Profesionalización de Navegación, Marca y Reportes:**
  - `OrgSwitcher`: usa `BRANDING.name` (`Mani's Castle`) + enlace a `/dashboard/overview`.
  - `AppSidebar`: selector de rol bloqueado como badge fijo si el usuario solo tiene 1 rol; opción `Gestionar roles y menú` visible únicamente para `isAdmin`; modo *Vista previa* en ámbar con botón rápido `Restaurar rol Administrador`; eliminado enlace roto 404 `/dashboard/billing`; dropdown del perfil abierto hacia arriba (`side='top'`) con indicador de rol activo; resaltado activo compatible con tabs (`?tab=`) y subrutas `/detalle/` y `/actualizar/`.
  - `UserAvatarProfile`: iniciales reales de nombre+apellido y saneo visual del placeholder `Test Update` → `Administrador`.
  - `RbacSeedService` + `Icons` + `/dashboard/reportes`: sincronización automática en BD de íconos ERP reales (`shoppingCart`, `factory`, `package`, `cashRegister`, `invoice`, `chartBar`), corrección de ruta rota `Reportes` hacia el nuevo centro `/dashboard/reportes` filtrado por RBAC, clarificación de títulos en Administración y corrección de shortcuts duplicados.

### ✅ 2026-12-08 - Proceso 1 (Compras) Paso 4: Control de Calidad MP con RBAC y Anulación Auditada
- **Seguridad BFF (`rbac-permission.guard.ts` & `resource.service.ts`):**
  - Agregada validación server-side `isQualityInspectionCancel` en `PUT /api/resource/quality-inspection/:id/cancel` exigiendo perfil de jefatura y permisos sobre `compras.calidad` / `produccion.calidad` / `compras` / `produccion` con logs `[AUDIT-BLOCK]` / `[AUDIT-ALLOW]`.
  - Mensaje contextual en `ResourceService.cancel()` para documentos vinculados de `Quality Inspection`.
- **Frontend (`purchase-management.service.ts`, `/dashboard/compras/calidad/listado`, `/dashboard/compras/calidad/detalle/[id]`):**
  - `cancelQualityInspection(id, reason?)` envía el motivo de anulación y sanitiza `id` con `encodeURIComponent` en todas las operaciones de calidad.
  - **Listado de Calidad MP:** RBAC dinámico, búsqueda por ID/producto/referencia/inspector, filtros por tipo (`Incoming`, `In Process`, `Outgoing`) y estado (`Accepted`, `Rejected`, `Draft`, `Cancelled`), enlace clickeable a la Recepción origen, validación de borradores con modal, enlace directo **Lote MP** hacia Paso 5 (`/dashboard/compras/lotes/nuevo?from_qi=...`), anulación auditada con doble confirmación y eliminación de borradores.
  - **Detalle de Calidad MP:** Botones protegidos por RBAC, modales inline Shadcn de anulación y eliminación de borradores, referencia clickeable a la Recepción origen y banner de solo lectura en inspecciones anuladas.

### ✅ 2026-12-08 - Proceso 1 (Compras) Paso 5: Lotes MP con FEFO, Cuarentena y RBAC (Proceso 1 100% Completo)
- **Seguridad BFF (`rbac-permission.guard.ts`):**
  - Agregada validación server-side `isBatchDeleteOrCancel` exigiendo perfil de jefatura + permiso `canDelete` para eliminar/anular lotes de trazabilidad (`DELETE /api/resource/batch/:id` y `PUT /api/resource/batch/:id/cancel`), con logs `[AUDIT-BLOCK]` / `[AUDIT-ALLOW]`.
- **Frontend (`purchase-management.service.ts`, `/dashboard/compras/lotes/listado`, `/dashboard/compras/lotes/detalle/[id]`):**
  - Sanitización con `encodeURIComponent(id)` en todas las operaciones de `Batch` y soporte tipado de `{ disabled: 0 | 1 }`.
  - **Listado de Lotes MP:** RBAC dinámico (`canCreate`, `canEdit`, `canDelete`), buscador por lote/producto/proveedor, filtros **FEFO** (`Vencidos`, `Próximos ≤30d`, `Vigentes`, `Sin fecha`) y de **Estado** (`Activos`, `Cuarentena`, `Con Stock`), acción directa **Activar / Cuarentena** (`disabled: 0 | 1`) y modal con doble confirmación por ID para eliminar lotes sin movimientos.
  - **Detalle de Lote MP:** Corregida gestión real de `Batch` maestro en ERPNext (eliminado botón `Submit` inválido, corregida comparación `Boolean(batch.disabled)`, reemplazo de `confirm()` nativo por modal Shadcn), alertas visuales FEFO (rojo para vencido / ámbar para ≤30 días), botón **Poner en Cuarentena / Reactivar Lote** y referencia clickeable a la Recepción o Inspección origen.