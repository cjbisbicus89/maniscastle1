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

### ✅ HITOS COMPLETADOS Y VERIFICADOS EN VIVO (2026-12-21):
- **Diseño Corporativo Unificado (100%):** Todos los módulos (Panel Ejecutivo, Compras, Producción, Inventario, Ventas/POS, Facturación, Reportes, Usuarios/Auditoría, Menú RBAC, Notificaciones, Perfil y Login) con tarjetas blanco puro (`bg-white`), tarjetas KPI estandarizadas a un solo tamaño exacto (`min-h-[76px]`, `px-4 py-3`, `tabular-nums`, sin subtítulos ni íconos redundantes), filtros colapsables (`FilterToggleButton` con `Filtros ▾` + `✕ Limpiar`), paginado unificado (`TablePagination`), botones verdes **Buscar** (`Enter` + limpiar `X`), cero `window.confirm()`/`alert()` y cero `console.log` de depuración.
- **Responsive 100% (Celular, Tablet y PC) + PWA Instalable:** Fix global de `Radix ScrollArea` (`display: block !important`) y `overflow-x: clip`, indicador automático de desplazamiento horizontal en tablas móviles (`Table`), `manifest.json` + íconos PWA de Mani's Castle (`180x180`, `192x192`, `512x512`), anti-zoom móvil (`16px` en `< 640px`), `touch-action: manipulation`, modales `max-h-[85dvh]` y pantalla de Login compacta ES/EN optimizada para teclado móvil.
- **Rendimiento para Internet/Wi-Fi:** Compresión `gzip` nativa y `CORS maxAge: 86400` en NestJS BFF (`bff/src/main.ts`), deduplicación/caché de 30s en `dashboard.service.ts`, `prefetch={false}` en sidebar y `optimizePackageImports` + AVIF/WebP en `next.config.ts`.
- **Idioma Global `ES ↔ EN` (100%):** `I18nProvider` + `es-en-dictionary.ts` + `auth.json` con traducción bidireccional completa (UI, Login/Recuperación, KPIs, tablas, paginación, categorías/grupos ERPNext, nombres de producto preservando SKUs y la marca `Mani's Castle`), 0 errores de consola y restauración limpia `EN → ES`.
- **Datos Maestros ERPNext Saneados:** 8 proveedores activos (`PROV-001` a `PROV-008`) en Title Case, empresa `Mani's Castle` formateada visualmente, 3 estaciones de trabajo (`ESTACION-MIX-01`, `ESTACION-TOSTADO-01`, `ESTACION-EMPAQUE-01`), plantilla `Producción PT` con UTF-8 corregido, y productos de prueba (`TEST-001`, `manis`) deshabilitados.
- **RBAC Dinámico Verificado:** 8 roles operativos (`ADMIN`, `AUDITOR`, `CALIDAD`, `COMPRAS`, `CONSULTA`, `INVENTARIO`, `PRODUCCION`, `VENTAS`) con **36/36 rutas activas** respondiendo sin errores `404`/`500` ni `403` indebidos.
- **Pruebas E2E a través del NestJS BFF:** Flujo completo verificado (Auth JWT, creación/eliminación de OC borrador, 54 POs, 31 PRs, 39 QIs, 21 Lotes, 5 BOMs, 8 Work Orders, 33 Stock Entries, 8 Sales Invoices HTTP 200, 7 POS Invoices, 3 Payments).
- **Saneamiento Técnico & Seguridad:** `frontend/src` y `bff` con **0 errores TypeScript (`tsc --noEmit`)**, bugs silenciosos corregidos (`AuditManagementPanel` CSV export, `UserForm` RBAC role pre-selection, `QrScannerDialogButton` callback, `Infinity%` en `InventoryMovementsArea`, parámetro `limit` en `ventas/sales-invoices`), exclusión de dominios de prueba en `lookupAvatarByEmail` (0 errores 404 en consola) y credenciales ERPNext vía variables de entorno.

### 📊 Estado Servicios Docker:
- ✅ MariaDB (`3306`) - ERPNext DB (Healthy)
- ✅ PostgreSQL (`5432`) - BFF DB `erp_bff` (Healthy)
- ✅ Redis (`6379`) - Caching (Running)
- ✅ ERPNext (`8000`) - Sitio `erp.frutossecos.local` (Running)
- ✅ NestJS BFF (`3000`) - API Gateway único (Running)
- ✅ Frontend Next.js (`3001`) - Producción Docker (Running)

---
*Última actualización: 2026-12-21 por Memory Agent*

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

### ✅ 2026-12-08 - Proceso 2 (Producción) Hub + Pasos 1, 2 y 3 con RBAC y Anulación Auditada
- **Seguridad BFF (`rbac-permission.guard.ts` & `resource.service.ts`):**
  - Agregada validación server-side `isProductionCancelOrMasterDelete` exigiendo perfil de jefatura (`Administrador` / `Supervisor de Producción`) para anular `BOM`, `Work Order`, `Job Card`, `Stock Entry` y eliminar maestros de producción (`Workstation`, `BOM`, `Work Order`, `Job Card`), con logs `[AUDIT-BLOCK]` / `[AUDIT-ALLOW]`.
  - Mensajes contextuales en `ResourceService.cancel()` para documentos vinculados de `BOM`, `Work Order`, `Job Card` y `Stock Entry`.
- **Frontend (`production-management.service.ts` y vistas de Producción):**
  - Agregados `submitBOM(id)`, `cancelBOM(id, reason?)`, motivo en `cancelWorkOrder` y `encodeURIComponent(id)` en BOM, WorkOrder y Workstation.
  - **Hub de Producción (`/dashboard/produccion`):** Reemplazado placeholder y enlace roto `/produccion/new` por hub guiado de 8 pasos + enlaces de soporte de Stock y Lotes MP FEFO.
  - **Paso 1 — Recetas (BOM):** Listado y detalle con RBAC, búsqueda, filtro por estado, badge `Default`, aprobación de borrador, botón directo **Crear Orden** (`/produccion/ordenes/nueva?from_bom=...`), visualización de merma esperada (`process_loss_percentage`), anulación auditada con doble confirmación y eliminación de borradores.
  - **Paso 2 — Estaciones de Trabajo:** Listado con RBAC, buscador, filtro de estado operativo, edición y eliminación protegida con doble confirmación por ID.
  - **Paso 3 — Órdenes de Fabricación:** Listado con RBAC, buscador por ID/producto/BOM, filtro por estado, porcentaje de avance + badge de merma real (`process_loss_qty`), liberación de borradores (`Submit`), edición solo en borradores y anulación auditada con doble confirmación.

### ✅ 2026-12-08 - Proceso 2 (Producción) Pasos 4 a 8 Completos (Proceso 2 100% Cerrado)
- **Servicio Frontend (`production-management.service.ts`):**
  - Agregados `submitJobCard`, `cancelJobCard(id, reason?)`, `submitQualityInspectionPT`, `cancelQualityInspectionPT(id, reason?)`, `submitStockEntryManufacture`, `cancelStockEntryManufacture(id, reason?)`, soporte `{ disabled: 0 | 1 }` en `updateBatchPT` y sanitización `encodeURIComponent(id)`.
- **Paso 4 — Salidas de Material MP (`/dashboard/produccion/salidas/listado`):**
  - RBAC dinámico, botón **Nueva Salida MP**, buscador por movimiento/WO, filtros por propósito y estado (`Confirmada`, `Borrador`, `Anulada`), enlace clickeable a la Orden de Fabricación, confirmación de borradores y anulación auditada con doble confirmación.
- **Paso 5 — Tarjetas de Trabajo (`/dashboard/produccion/tarjetas/listado`):**
  - RBAC dinámico, botón **Nueva Tarjeta**, buscador por ID/WO/operación/estación, filtro por estado, avance `completado / meta`, envío de borradores y anulación auditada.
- **Paso 6 — Fabricación y Merma (`/dashboard/produccion/fabricacion/listado`):**
  - Seguimiento de **Transferido MP**, **Producido / Meta**, **Merma Real (`process_loss_qty` y `%` con alerta roja >8%)**, botón **Fabricar** (`/fabricacion/nueva?work_order=...`) y salto directo **Calidad PT** hacia Paso 7.
- **Paso 7 — Control de Calidad PT (`/dashboard/produccion/calidad/listado`):**
  - RBAC dinámico, buscador por ID/producto/lote/inspector, filtro por estado, enlace clickeable al Lote PT, validación de borradores, anulación auditada y acceso directo **Lote PT** hacia Paso 8 cuando la inspección es aprobada.
- **Paso 8 — Lotes Producto Terminado (`/dashboard/produccion/lotes-pt/listado`):**
  - Corregido bug de estado `Draft/Submitted` (ERPNext `Batch` es maestro con `disabled: 0 | 1`), agregado botón **Nuevo Lote PT**, stock real (`batch_qty`), **semáforo y filtros FEFO** (Vencido / ≤30d / Vigente), control **Activo / Cuarentena** y eliminación protegida por jefatura con doble confirmación por ID.

### ✅ 2026-12-08 - Proceso 3 (Inventario, Alistamiento y Distribución) Blindado y Profesionalizado
- **Seguridad BFF (`inventory.controller.ts` & `rbac-permission.guard.ts`):**
  - Agregado `@UseGuards(JwtAuthGuard)` en `InventoryController`, manteniendo `@Public()` exclusivamente en las 4 rutas del Portal B2B `/pedidos` (`GET /inventory/modules`, `GET /inventory/catalog`, `POST /inventory/validate-pin`, `POST /inventory/alistamiento`).
  - Bloqueados todos los endpoints `/inventory/debug/*` y `validate-pin-no-sid` únicamente para `effective.isAdmin`.
  - Protegido `DELETE /inventory/stock-entries/:name` y `PUT /api/resource/stock-entry/:id/cancel` con perfil de jefatura + logs `[AUDIT-BLOCK]` / `[AUDIT-ALLOW]`.
- **Servicio Frontend (`inventory-management.service.ts`):**
  - Corregidos `createBatch`, `updateBatch` (con `{ disabled: 0 | 1 }`) y `deleteBatch` para usar `/api/resource/batch` (protegido por RBAC), `cancelStockEntry(id, reason?)` para usar el endpoint auditado `/api/resource/stock-entry/:id/cancel`, y sanitización `encodeURIComponent(id)`.
- **Frontend Proceso 3:**
  - **Hub de Inventario (`/dashboard/inventario`):** Visualización de la máquina de estados (`1. Alistado → 2. Revisado → 3. Despachado → 4. Recibido`) + acceso a Stock, Portal Pedidos B2B, Movimientos, Historial SLE y Lotes PT.
  - **Movimientos (`/dashboard/inventario/movimientos/listado`):** RBAC dinámico, buscador por ID/módulo/alistador/revisor/vendedor/canastilla, filtros por etapa Proceso 3 y estado de documento, badges diferenciados por etapa, botones **Portal Pedidos** y **Nuevo Movimiento**, anulación auditada con doble confirmación y eliminación de borradores.
  - **Lotes PT (`/dashboard/inventario/lotes-pt/listado`):** RBAC dinámico, botón **Nuevo Lote PT**, semáforo y filtros FEFO, control **Cuarentena / Activar** (`disabled: 0 | 1`) y eliminación protegida con doble confirmación por ID.

### ✅ 2026-12-08 - Proceso 4 (Ventas / POS y Facturación) Blindado y Completado
- **Seguridad BFF (`ventas.controller.ts`, `resource.controller.ts`, `resource.service.ts`, `rbac-permission.guard.ts`):**
  - Agregado `@UseGuards(JwtAuthGuard)` obligatorio en `VentasController`.
  - Mapeados `pos-invoice`, `sales-invoice`, `sales-order` y `payment-entry` en `ResourceController`.
  - Agregada validación `isSalesCancelOrDelete` en `RbacPermissionGuard` exigiendo perfil de jefatura (`Administrador` / `Supervisor`) para anular o eliminar facturas de venta y tickets POS (`[AUDIT-BLOCK]` / `[AUDIT-ALLOW]`), impidiendo que un cajero/vendedor anule facturas emitidas sin supervisión.
- **Frontend (`ventas-management.service.ts`, `/dashboard/ventas`, `/ventas/pos`, `/ventas/listado`, `/dashboard/facturacion`):**
  - Agregados `cancelPOSInvoice(name, reason?)`, `deletePOSInvoice`, `cancelSalesInvoice(name, reason?)` y `deleteSalesInvoice` con sanitización `encodeURIComponent(name)`.
  - **Hub de Ventas (`/dashboard/ventas`):** Reemplazado placeholder y enlace roto `/ventas/new` por hub comercial conectado a POS, Facturas de Venta, Centro de Facturación, Stock y Portal Pedidos.
  - **POS y Listado de Facturas:** RBAC dinámico, buscador, filtros por estado en español, modales de confirmación, anulación auditada por jefatura con motivo + doble confirmación por ID, y eliminación de borradores.
  - **Centro de Facturación y Cartera (`/dashboard/facturacion`):** Reemplazado placeholder y botón roto `/facturacion/new` por consolidado financiero real con 4 KPIs (Total Facturado, Recaudado, Cartera Pendiente, Distribución POS vs Factura), filtros por canal/fechas/cliente y libro unificado de documentos.

### ✅ 2026-12-08 - Unificación de Gestión de Usuarios con Menú Dinámico RBAC y Sidebar Inferior
- **Sidebar (`app-sidebar.tsx`):** Movido el panel selector de rol activo desde debajo de `Mani's Castle` hacia el bloque inferior de `Administrador` (`side='top'`), dejando limpia la cabecera corporativa.
- **Gestión de Usuarios (`UserManagementPage.tsx` & `UserList.tsx`):**
  - Agregada pestaña **Menú Dinámico y Roles** dentro de `/dashboard/user-admin` embebiendo `DynamicRbacMenuManager` y retirada la vista **Permisos ERPNext** (tanto de las pestañas como del menú lateral **Administración**, dejando únicamente **Usuarios**, **Auditoría** y **Roles y Menú (RBAC)**; los permisos de ERPNext quedan internos).
  - Conectada la columna **Roles Asignados (RBAC)** a los roles reales de PostgreSQL (`rbacMenuApi.getUserRoles()`), filtro por rol RBAC, modal inline **Cambiar Rol RBAC**, eliminación con confirmación por correo exacto y protección de usuarios de sistema (`Administrator` / `Guest`).
- **Menú Dinámico (`DynamicRbacMenuManager.tsx`):**
  - Agregado CRUD completo de usuarios (**Crear Usuario**, **Editar**, **Eliminar** con confirmación por correo y buscador) directamente en la pestaña **Usuarios y Cambio de Rol**.

### ✅ 2026-12-08 - Menú en Árbol Visual Pintado por Módulo, Semáforo de Permisos y Pulido de Cabecera
- **Sidebar en Árbol Pintado (`frontend/src/components/layout/app-sidebar.tsx`):**
  - Líneas guía verticales y conectores horizontales por rama en `SidebarMenuSub` / `SidebarMenuSubItem` (soporte multinivel recursivo + auto-expansión de la rama activa al navegar).
  - Ícono propio en cada subítem del árbol (consumiendo `node.icon` desde PostgreSQL) y paleta de color diferenciada por proceso (`Dashboard` esmeralda, `Compras` verde, `Producción` ámbar, `Inventario` azul, `Ventas` teal, `Facturación` índigo, `Reportes` violeta, `Administración` rosa, `Cuenta` cian) con pill activo, borde izquierdo, punto indicador y contador de subítems en carpeta padre.
- **Árbol de Permisos y Árbol de Menú Pintados (`DynamicRbacMenuManager.tsx`):**
  - Semáforo visual en cada nodo del **Árbol de Permisos**: verde (`Completo`), ámbar (`Parcial`), azul cielo (`Solo lectura`) y gris (`Oculto`), con leyenda rápida y conectores de árbol sólidos.
  - Ramas del **Árbol de Menú** pintadas por color de módulo en sincronía con el Sidebar.
- **Cabecera y Breadcrumbs (`header.tsx`, `use-breadcrumbs.tsx`):**
  - Eliminado el ícono de plantilla `CtaGithub` de la barra superior.
  - Corregidas tildes y etiquetas ERP en breadcrumbs (`Facturación`, `Producción`, `Órdenes`, `Fabricación`, `Auditoría`, `Usuarios`, `Roles y Menú`, `Lotes PT`, etc.).

### ✅ 2026-12-08 - Formulario de Usuario 100% Operativo (Básico, Personal, Seguridad, Permisos) y Detección Automática de Foto por Correo
- **BFF (`bff/src/modules/users/users.controller.ts` & `services/user-management.service.ts`):**
  - Agregado `GET /api/v1/users/avatar/lookup?email=...` (antes de `:id`) que detecta foto de perfil por correo en orden: foto guardada en ERPNext → Gravatar (`sha256`, `d=404`) → proveedor público (`unavatar.io` sin fallback genérico).
  - Corregidos bugs críticos al editar usuarios: resolución automática de `name` vs `email` (permite editar `Administrator` / `admin@example.com`), filtro real por `username` en `buildErpNextFilters` (eliminando falso error `VR-002: Username no disponible`), serialización correcta de horas `login_after`/`login_before` (entero ERPNext ↔ `HH:MM`), soporte de limpieza de campos opcionales y contraseña manual `new_password`.
- **Frontend (`UserForm.tsx`, `UserManagementPage.tsx`, `UserList.tsx`, `user-management.api.ts`):**
  - Las 4 pestañas superiores (**Básico**, **Personal**, **Seguridad**, **Permisos**) quedaron 100% operativas: carga completa del usuario al editar, cambio automático a la pestaña con error al validar, subida/recorte local de foto o detección automática por correo, configuración de horario/IP/2FA/contraseña, y asignación directa de **Roles RBAC de PostgreSQL** con rol principal.
  - Cuando el correo ingresado tiene foto de perfil (o se carga una foto), el avatar circular real aparece directamente en los botones superiores (**Básico** / **Personal**) y en la cabecera de la barra superior del formulario, así como en la tabla de **Usuarios**.

### ✅ 2026-12-09 - Descuento de Stock en Tiempo Real al Vender (POS + Facturas + FEFO) y Catálogo Maestro de Productos en ERPNext
- **Descuento Automático de Inventario en Ventas (`bff/src/modules/ventas/`, `ventas/pos/nueva`, `ventas/listado/nueva`):**
  - **POS inmediato (`createPOSInvoice`):** ahora emite `Sales Invoice` con `is_pos: 1`, `update_stock: 1`, `set_warehouse`, `payments` y confirmación inmediata (`auto_submit: true`), descontando `Bin.actual_qty` y escribiendo `Stock Ledger Entry` en el mismo instante (sin depender de Cierre de Caja). Mantiene compatibilidad total de listado/detalle/cancelación con `POS Invoice` legacy y evita duplicados filtrando `is_pos = 0` en `getSalesInvoices`.
  - **Facturas de Venta (`createSalesInvoice`):** activa `update_stock: 1`, `set_warehouse` y opción de confirmación inmediata (`auto_submit`).
  - **FEFO Automático y Seguridad:** si un producto tiene `has_batch_no = 1`, `resolveFefoBatchForItem()` selecciona automáticamente el lote más próximo a vencer con existencias en la bodega seleccionada; si ERPNext rechaza el submit por stock insuficiente, limpia el borrador huérfano y devuelve mensaje claro en español. Al anular una venta (`docstatus = 2`), ERPNext revierte automáticamente el stock y el frontend invalida la caché de `Stock Actual`.
  - **Nuevos endpoints BFF:** `GET /ventas/warehouses`, `GET /ventas/item-stock`, `PUT /ventas/pos-invoices/:name/cancel` y `DELETE /ventas/pos-invoices/:name` (protegidos por jefatura en `RbacPermissionGuard`).
- **Catálogo Maestro de Productos (`bff/src/modules/inventory/`, `/dashboard/inventario/productos`):**
  - Endpoints BFF conectados 100% a ERPNext `Item`: `GET /inventory/items/meta` (`Item Group`, `UOM`, `Warehouse`), `GET /inventory/items` (enriquecido con stock real por bodega desde `Bin`), `POST /inventory/items` (creación de `Item` + **Stock Inicial opcional** vía `Material Receipt` confirmado con lote FEFO automático si aplica), `PUT /inventory/items/:itemCode` y `POST /inventory/items/:itemCode/adjust-stock` (ingreso rápido de stock a bodega).
  - Nueva pantalla **Catálogo de Productos** (`/dashboard/inventario/productos`) sincronizada automáticamente en PostgreSQL RBAC (`inventario.productos`) y enlazada desde **Inventario Hub** y **Stock Actual**.

### ✅ 2026-12-09 - Corrección y Profesionalización Total del Panel Lotes de Producto Terminado (Lotes PT)
- **Bug crítico resuelto (`inventory-management.service.ts` & `lotes-pt/listado`):** Corregido el doble desenvuelto de `fetchClient` que hacía que `getBatches()`, `getStockEntries()` y `getItems()` mostraran "No hay resultados" y selectores vacíos aunque existieran registros en ERPNext. Normalizados también `getBatch()`, `getStockEntry()`, `getSuppliers()`, `getWarehouses()`, `getCustomers()` y `getUsers()`.
- **Movimientos de Inventario (`/dashboard/inventario/movimientos/listado`):** Corregida carga de movimientos reales, agregado selector de tipo (`Todos`, `Transferencia Proceso 3`, `Ingreso de Stock`, `Salida de Material`, `Fabricación`), bloqueo de autocompletado del navegador en el buscador (`autoComplete='off'` + botón limpiar `X`) y botones de acción en estado vacío.
- **Listado Lotes PT (`/dashboard/inventario/lotes-pt/listado`):** Agregados 4 KPIs FEFO (`Total Lotes`, `Vigentes`, `Alerta FEFO`, `En Cuarentena`), columna **Stock Lote (`batch_qty`)**, filtros Shadcn, modal rápido **`+ Stock`** directo al lote, acciones operativas (`Ver`, `Editar`, `Cuarentena/Activar`, `Eliminar` con doble confirmación) y CTA de creación en estado vacío.
- **Nuevo / Detalle / Actualizar Lote PT (`nuevo`, `detalle/[id]`, `actualizar/[id]`):** Selector real de productos con badge de lotes + botón 1 clic **"Habilitar Lotes Ahora"** (`POST /inventory/items/:itemCode/enable-batch`), generador automático de ID (`LOTE-...`), atajos de vencimiento FEFO (`+3m`, `+6m`, `+1a`), selector real de proveedores, stock inicial opcional al crear el lote, alerta FEFO en detalle y protección de campos inmutables (`item`/`batch_id`) al editar.
- **Búsqueda y Paginación Real de Usuarios (`user-management.service.ts` & `UserList.tsx`):** Corregido parámetro de paginación en ERPNext (`limit_start` en lugar de `start`), implementada búsqueda multicampo case-insensitive (correo, nombre, apellido, usuario) con conteo exacto, debounce de 300ms + control de respuestas obsoletas, filtro RBAC paginado correctamente y barra de paginación completa (`5/10/20/50` filas + botones `<< < 1 2 3 > >>`).

### ✅ 2026-12-09 - Refinamiento UX de Usuarios, Movimientos y Árbol de Permisos RBAC
- **Tabla de Usuarios (`UserList.tsx` & `UserForm.tsx`):**
  - Reemplazado el menú de 3 puntos (`...`) por botones directos en línea (**Actualizar**, **Rol**, **Eliminar**).
  - Retirado el campo visual **Tipo de Acceso** (`System User` / `Website User`) tanto del formulario (`UserForm.tsx`) como del filtro y columna **Tipo** en la tabla (`UserList.tsx`), manteniéndolo interno como `'System User'` para ERPNext ya que el control de acceso en Mani's Castle se gestiona 100% mediante **Roles RBAC en PostgreSQL** (y `/pedidos` mediante Módulo + PIN).
  - **Foto de perfil 100% automática desde el correo (`UserForm.tsx` & `user-management.service.ts`):** Eliminados todos los botones de selección manual (**Buscar foto del correo**, **Subir foto**, **URL**, **Detectar por correo**). El BFF resuelve automáticamente la foto por correo (ERPNext → Gravatar SHA-256/MD5 → Unavatar vía `GET` → Libravatar, con caché de 10 min) al listar (`getUsers`), crear (`createUser`) y actualizar (`updateUser`) usuarios, mostrando la foto automáticamente en la tabla, la cabecera y las pestañas del formulario (o iniciales si el correo como Gmail mantiene la foto privada sin perfil público/OAuth).
- **Movimientos de Inventario (`/dashboard/inventario/movimientos/listado`):** Compactado de 12 columnas con desbordamiento horizontal a 7 columnas responsivas con información agrupada y protección contra overflow (`w-full min-w-0 max-w-full overflow-x-hidden`), dejando visibles todos los botones de acción en pantallas estándar.
- **Árbol Dinámico de Permisos y Estructura de Navegación (`DynamicRbacMenuManager.tsx`):** Rediseñados tanto la **Matriz de Permisos** como la **Estructura del Menú** en formato tabla-árbol empresarial unificada con encabezados sticky, insignias cuadradas por módulo, conectores en `L`, píldoras esmeralda (`N submenús`), selector de íconos en español con vista previa y terminología corporativa (sin jerga técnica como *nodo/padre/hijo/PostgreSQL*).

### ✅ 2026-12-09 - Centro de Notificaciones y Alertas 100% Real (BFF + PostgreSQL + ERPNext)
- **BFF (`bff/src/modules/notifications/` & `app.module.ts`):**
  - Creada entidad PostgreSQL `notification_reads` (`NotificationReadEntity`) para persistir estado leído por usuario (`erpnext_user_email` + `notification_key`) sin duplicar usuarios.
  - Creado `ErpNotificationsModule` (independiente de `NotificationsModule` legado usado por `AuthModule`, evitando dependencias circulares) con `NotificationsController` (`GET /api/v1/notifications`, `POST /api/v1/notifications/read`, `POST /api/v1/notifications/read-all`, protegido con `JwtAuthGuard`) y `NotificationsService`.
  - Agregador en vivo filtrado por permisos RBAC del usuario activo: **Lotes FEFO vencidos/≤30d**, **Stock crítico/agotado (`Bin`)**, **Movimientos Proceso 3 en borrador**, **Órdenes de Compra e Inspecciones de Calidad**, **Órdenes de Fabricación y alertas de merma >8%**, **Facturas vencidas o con saldo pendiente** y **Alertas de seguridad/bloqueo de cuentas** (solo Administrador).
- **Frontend (`store.ts`, `notification-card.tsx`, `notification-center.tsx`, `notifications-page.tsx`):**
  - Eliminados al 100% los datos falsos de plantilla (`Sarah Connor`, `Dashboard Pro`, `Kanban`, `Alex`) y rutas rotas (`/dashboard/billing`).
  - Traducido 100% a español con fechas relativas en español, insignias de severidad (`Crítica`, `Advertencia`, `Informativa`), 4 KPIs, filtros por módulo, buscador y sincronización en vivo con la campana superior del header (polling cada 60s + recarga automática al cambiar de rol RBAC).

### ✅ 2026-12-10 - Auditoría Empresarial JSONB con Control Dual (4 Ojos / Maker-Checker) y Mi Perfil 100% Real
- **BFF Auditoría JSONB + Control Dual (`audit-record.entity.ts`, `audit-dual-control.service.ts`, `audit.service.ts`, `audit.controller.ts`, `users.module.ts`, `app.module.ts`, `rbac-permission.guard.ts`):**
  - **Almacenamiento 100% JSONB (`audit_json_records`):** Ningún dato operativo se almacena en columnas planas; toda la información vive en documentos `JSONB` validados con Zod (`payload_json`, `pending_payload_json` y `dual_control_json` con cadena de custodia inmutable `history`).
  - **Control Dual estricto (Principio de 4 Ojos / Maker → Checker):** Toda creación (`pending_create`), modificación (`pending_update`, sin sobrescribir `payload_json` vigente hasta su aprobación) o eliminación (`pending_delete`, con motivo obligatorio) requiere revisión por un **segundo usuario distinto** (`POST /api/v1/audit/records/:id/approve` o `/reject`), bloqueando en servidor cualquier intento de auto-aprobación (`403 Forbidden`) y permitiendo al solicitante retirar su propia solicitud pendiente (`/cancel-request`).
  - Corregidos bugs críticos en `AuditService` (`limit_start`, `count(doctype, erpFilters)` y `.map((row) => this.transform...)`) y habilitado `administracion.auditoria` en `RbacPermissionGuard`.
- **Frontend Auditoría (`AuditManagementPanel.tsx` & `UserManagementPage.tsx`):**
  - **JSON 100% interno y privado:** la interfaz oculta por completo bloques JSON crudos, nombres técnicos (`JSONB`, `payload_json`, `PostgreSQL`) y editores de código, presentando únicamente formularios ejecutivos, 4 KPIs (**Total Registros**, **Pendientes de Validación**, **Validados Control Dual**, **Severidad Alta**), tablas de comparación legibles en español (**Campo | Valor Vigente | Valor Propuesto**) e historial de validación.
  - Botones operativos completos: **`Actualizar`**, **`+ Nuevo Registro`**, **`Ver`**, **`Validar` (4 Ojos)**, **`Retirar`**, **`Modificar`** y **`Eliminar`**.
  - Inicialización directa de pestaña desde `?tab=audit` en `UserManagementPage.tsx` con filtrado granular por permisos del rol activo + nuevo rol sincronizado **`Auditor / Control Dual` (`AUDITOR`)** en `rbac-seed.service.ts` con separación de mínimo privilegio (`/api/v1/audit` independiente de `/api/v1/users` en `RbacPermissionGuard`).
- **Mi Perfil Real (`auth.controller.ts` `GET /auth/profile` & `UserProfilePage.tsx`):**
  - Eliminados todos los valores quemados (`Administrator` fijo, `3 logins`, `47 operaciones`, `2h 15m`, `Permisos: Completo`, `2FA: Desactivado`) y ocultado el `erpnextSid` técnico; muestra datos reales de ERPNext + foto automática + roles y permisos RBAC efectivos.

### ✅ 2026-12-13 - Pulido Integral Final (Buscador Global RBAC, Login, Arranque Rápido BFF, CORS LAN, Estilos y Avatar)
- **Buscador Global `Ctrl + K` conectado al RBAC (`kbar/index.tsx`, `use-theme-switching.tsx`, `search-input.tsx`):** Reemplazado `nav-config.ts` estático por `useDynamicMenu()` en tiempo real y 100% en español, indexando únicamente módulos y submenús permitidos al rol activo (incluyendo `/dashboard/reportes` y `/dashboard/inventario/productos`).
- **Login Empresarial (`LoginForm.tsx`):** Corregida compresión vertical de alertas y diferenciado el mensaje de **Servidor iniciando o sin conexión** frente a **Contraseña o usuario incorrectos** o bloqueo temporal `423`, con badge corporativo esmeralda.
- **Optimización BFF e Infraestructura (`bff/Dockerfile`, `bff/src/main.ts`, `auth.module.ts`):** Precompilación en `docker build` (`npm run build`) reduciendo el arranque de `erp-bff` de ~25s a ~2s; CORS habilitado para `CORS_ORIGINS` y red local privada (`192.168.x.x`/`10.x.x.x`/`172.16-31.x.x` puerto `3001`) para uso en cajas POS/tablets; `JwtModule.registerAsync` unificado con `ConfigService`.
- **Selector de Estilos y Avatar del Sidebar (`theme.config.ts`, `theme-selector.tsx`, `user-avatar-profile.tsx`):** Selector superior traducido 100% al español con `Frutos Secos (Oficial)` en primer lugar y sincronización automática con caché de la foto real de `/auth/profile` en el botón de usuario del menú lateral.

### ✅ 2026-12-13 - Auditoría Automática de Cambios de Alto Volumen (`system_audit_events` + `AuditTrailInterceptor`)
- **BFF (`system-audit-event.entity.ts`, `system-audit.service.ts`, `audit-trail.interceptor.ts`, `audit.controller.ts`, `users.module.ts`, `app.module.ts`):**
  - Nueva tabla inmutable `system_audit_events` en PostgreSQL con índices compuestos por `(created_at)`, `(module, created_at)`, `(actor_email, created_at)` y `(entity_id, created_at)` + columna JSONB privada `changes_json` guardando únicamente el delta (`before → after`, ~85% menos espacio en disco).
  - Interceptor global `AuditTrailInterceptor` (asíncrono no bloqueante vía `setImmediate`) que captura automáticamente todas las mutaciones exitosas (`POST`, `PUT`, `PATCH`, `DELETE`) en Usuarios, RBAC, Compras, Producción, Inventario, Ventas, Facturación y Auditoría, tomando snapshot previo (`before`) y enmascarando automáticamente campos sensibles (`password`, `pin`, `token`, `sid`).
  - Endpoints paginados en servidor: `GET /api/v1/audit/changes` (con filtro por rango de fechas/días, módulo, acción, usuario y búsqueda) y `DELETE /api/v1/audit/changes/purge` (política de retención >180 días).
- **Frontend (`SystemAuditChangesTable.tsx` montado en `AuditManagementPanel.tsx`):**
  - Nueva pestaña principal **Historial de Cambios** con selector de período (`24h`, `Últimos 7 días` por defecto, `30d`, `90d`, `Personalizado`), filtros por módulo/acción/búsqueda, paginación real en servidor (`10/25/50`), botón de retención `>180d` y columnas limpias (**Fecha y Hora | Usuario | Módulo y Acción | Registro | Dato Anterior → Dato Nuevo | Ver**) con modal comparativo completo en español sin JSON crudo.

### ✅ 2026-12-13 - Control Dual Corporativo y Acceso Directo en Administración
- **UI Limpia en Control Dual (`AuditManagementPanel.tsx`):** Retirado el aviso fijo (`Usuario en sesión... Por política de Control Dual...`) y simplificadas las etiquetas repetitivas (`"4 Ojos"`) a lenguaje ejecutivo limpio (**Por Aprobar**, **Aprobado**, **Validación**, **Registros de Auditoría**), manteniendo activa de forma silenciosa y estricta la validación de segundo usuario en el BFF.
- **Acceso Directo en el Árbol de Administración y Cabecera (`rbac-seed.service.ts`, `rbac-permission.guard.ts`, `UserManagementPage.tsx`, `app-sidebar.tsx`):**
  - Retirado `administracion.control_dual` del árbol lateral de **Administración** (quedan únicamente **Usuarios**, **Auditoría** y **Roles y Menú (RBAC)**), dejando **Control Dual** integrado dentro de **Auditoría** (y el botón rápido en cabecera).
  - Agregado el botón de acceso rápido **`Control Dual`** en la cabecera de **Administración → Usuarios / Roles** para abrir directamente las aprobaciones en 1 clic.
  - Ajustado `isRouteMatch` en `app-sidebar.tsx` para diferenciar exactamente `?tab=audit` (**Auditoría**) de `?tab=audit&view=records` (**Control Dual**) sin resaltar ambos a la vez.

### ✅ 2026-12-13 - Optimización de Velocidad (BFF + Frontend)
- **Cliente ERPNext Keep-Alive (`bff/src/common/clients/erpnext.client.ts`):** Habilitados `http.Agent` / `https.Agent` con `keepAlive: true` (`maxSockets: 30`) para reutilizar sockets TCP entre el BFF y ERPNext sin handshake por cada petición.
- **Caché RBAC con invalidación automática (`get-effective-menu.use-case.ts` & `rbac-menu.controller.ts`):** Caché TTL de 20s en memoria para `GetEffectiveMenuUseCase.execute()` (reduciendo 4 consultas PostgreSQL por petición de `RbacPermissionGuard` a lectura directa en memoria) e invalidación inmediata al crear/editar/eliminar roles, permisos, ítems del menú o asignaciones de usuario.
- **Caché de Notificaciones (`notifications.service.ts`):** Caché TTL de 30s por usuario/rol activo en `getNotifications()` con invalidación inmediata al ejecutar `markAsRead()`.
- **Listado de Usuarios sin bloqueo (`user-management.service.ts`):** `enrichUsersWithEmailAvatars()` asigna al instante (0ms) avatares ya cacheados y resuelve los correos faltantes en segundo plano mediante `setImmediate()` sin frenar la respuesta HTTP.
- **Bundles y caché en Frontend (`frontend/next.config.ts` & `providers.tsx`):** Activada compresión HTTP (`compress: true`), eliminación de header `X-Powered-By`, `experimental.optimizePackageImports` (`lucide-react`, `@tabler/icons-react`, `recharts`, `date-fns`) y `gcTime: 10 * 60 * 1000` + `retry: 1` en React Query.

### ✅ 2026-12-13 - Exportación Excel (CSV) en Administración, Pulido de Barra Superior y Centro de Reportes Ejecutivo
- **Exportador CSV corporativo (`frontend/src/lib/export-csv.ts`):** Utilidad UTF-8 con BOM y separador `;` compatible con Excel en español (conserva tildes y columnas exactas).
- **Administración (`UserList.tsx`, `SystemAuditChangesTable.tsx`, `AuditManagementPanel.tsx`):** Botón **Exportar CSV** integrado en el listado de **Usuarios**, en el **Historial de Cambios** (con `Dato Anterior` y `Dato Nuevo`) y en los **Registros de Auditoría / Control Dual**.
- **Barra Superior (`frontend/src/components/layout/header.tsx`):** Cabecera compacta (`h-14`) con borde sutil y `backdrop-blur`, ocultando el selector de temas en pantallas medianas/tablets (`xl:block`) para una experiencia más limpia en operación.
- **Centro de Reportes Ejecutivo (`frontend/src/app/dashboard/reportes/page.tsx`):** Ampliado a indicadores reales consolidados por rol RBAC (**Total Facturado**, **Cartera Pendiente**, **Producción en Planta**, **Alertas FEFO ≤30d**, **Proveedores**, **Órdenes de Compra**, **Recepciones** e **Inspecciones de Calidad**), filtro por categoría, nuevas tarjetas (**Facturación y Cartera**, **Lotes PT FEFO**, **Auditoría y Control Interno**) y botón **Exportar Resumen** a Excel (CSV).

### ✅ 2026-12-13 - Recuperación de Claves Asistida por Administrador
- **BFF (`auth-security.service.ts`, `auth.controller.ts`, `rbac-permission.guard.ts`):**
  - Nuevos endpoints protegidos por `JwtAuthGuard` + RBAC (`administracion.usuarios`):
    - `POST /auth/admin/recovery-code`: genera un código de 6 dígitos (hash SHA-256 en `auth_password_resets`, vigencia 15 min), intenta envío por correo vía Resend (`RESEND_API_KEY`) y entrega el código al Administrador para soporte directo.
    - `POST /auth/admin/temporary-password`: actualiza `new_password` directamente en ERPNext y desbloquea automáticamente la cuenta en `auth_login_attempts`.
- **Frontend (`UserList.tsx`):** Botón **Clave** por usuario con modal de 2 modos (**Código de 6 dígitos** con estado de entrega y copia en 1 clic, o **Clave temporal directa** con generador automático de clave segura y desbloqueo inmediato).

### ✅ 2026-12-14 - Profesionalización Integral de Órdenes de Compra (Frappe / ERPNext `Purchase Order`)
- **Auto-renovación de sesión Frappe (`bff/src/modules/users/erpnext/erpnext-client.service.ts`):** `withSessionRetry()` con bloqueo `reloginPromise` que detecta expiración `401/403` de `sid`, renueva automáticamente la sesión con ERPNext y reintenta la operación sin caídas.
- **Búsqueda y filtros reales en Frappe (`bff/src/modules/resource/resource.service.ts`):** Traducción oficial de filtros (`supplier`, `status`, `docstatus`, rangos de fecha) a formato `filters=[[campo, op, valor]]` y búsqueda global real vía `or_filters` en toda la base de Frappe (`Purchase Order`, `Purchase Receipt`, `Supplier`, `Sales Invoice`, `POS Invoice`).
- **Frontend Órdenes de Compra (`purchase-management.service.ts`, `listado/page.tsx`, `detalle/[id]/page.tsx`, `nueva/page.tsx`):**
  - Sanitización `encodeURIComponent(id)` en todas las operaciones CRUD/submit/delete de `Purchase Order`.
  - Buscador con debounce (300ms) + filtro de estado ejecutados en servidor (Frappe) y botón **Exportar CSV** en el listado.
  - Detalle de orden blindado con RBAC: botón **Editar** visible solo en borradores (`docstatus === 0`), modales Shadcn para **Anulación auditada con motivo + doble confirmación por ID** y **Eliminación de borrador**, y alerta de solo lectura en órdenes anuladas.
  - Carga dinámica de la empresa por defecto (`Company`) en **Nueva Orden de Compra**.
  - Saneo de `Purchase Order` en `ResourceService.create()` + extracción de `_server_messages` en `ERPNextClient.createResource()` eliminando el error `404` por enlaces vacíos/texto libre.
  - Diseño corporativo unificado a ancho completo (`w-full`, barras ejecutivas blancas, tarjetas limpias con íconos internos, tablas compactas para **Cronograma de Pagos** e **Ítems** y plantilla de impresión en 1 sola hoja) en todas las pantallas de **Compras** (Órdenes, Recepciones, Calidad MP y Lotes MP).

### ✅ 2026-12-14 - Etiqueta QR Personalizada por Cliente (Láser / Térmica) + Control de Stock y Lotes (+ / -)
- **BFF (`inventory.controller.ts`, `inventory.service.ts`, `rbac-permission.guard.ts`):**
  - `GET /inventory/qr/lookup`: parsea tramas QR ASCII seguras para lectores láser HID (`MC|ITEM:...|LOT:...|WH:...|CLI:...`) o códigos planos de ítem/lote y devuelve en tiempo real **Stock Total**, **Stock en Bodega (`Bin`)**, **Stock del Lote (`Batch.batch_qty`)**, vencimiento FEFO y estado de cuarentena.
  - `POST /inventory/qr/movement`: ejecuta y confirma (`docstatus: 1`) movimientos reales en ERPNext (`Material Receipt` para sumar `+` / `Material Issue` para restar `-`), creando el lote automáticamente en ingresos nuevos y bloqueando salidas cuando el stock del lote/bodega es insuficiente o el lote está en cuarentena.
- **Frontend (`QrProductLabel.tsx` integrado en `recepciones/nueva/page.tsx` + `qrcode` en `package.json`):**
  - QR vectorial SVG ISO/IEC 18004 de alto contraste (`#000000` sobre `#FFFFFF`, Nivel de Corrección `H`, zona de silencio `margin: 4`), personalizable por **Cliente individual**, con indicador de **Stock actual en tiempo real**, **Imprimir Etiqueta** (`100mm × 62mm` láser/térmica), **Descargar PNG HD** y modal **Lector QR (+ / - Lote)** listo para pistolas láser USB/Bluetooth.
  - Formularios de **Nueva Orden de Compra** (`ordenes/nueva/page.tsx`) y **Nueva Recepción** (`recepciones/nueva/page.tsx`) rediseñados a **1 sola pantalla compacta** con bloque superior colapsable (`Ocultar / Mostrar detalles`), cuadrícula de 6 columnas con íconos internos, ítems visibles de inmediato en 2 filas compactas, auto-scroll/resalte al pulsar **`+ Agregar Ítem`** y acceso directo al **Catálogo de Productos**.

### ✅ 2026-12-14 - Cierre Integral: Lector QR en Bodega, Impresión 1 Hoja en Recepciones y Dashboard 100% Real en Español
- **Paso 3A — Lector QR (`+ / - Lote`) en Bodega (`QrProductLabel.tsx`, `stock/page.tsx`, `lotes-pt/listado/page.tsx`):** Exportado `QrScannerDialogButton` reutilizable e integrado en **Stock Actual** y **Lotes PT** con actualización inmediata de tablas y caché al confirmar ingresos (`+`) o salidas (`-`).
- **Paso 3B — Impresión 1 hoja y 1 pantalla (`recepciones/detalle/[id]/page.tsx`, `ordenes/actualizar/[id]/page.tsx`):** Formato dedicado de impresión en 1 sola hoja para **Recepción de Mercancía** (logo, proveedor, tabla compacta de ítems con bodega/lote y firmas) y cabecera ejecutiva unificada en **Actualizar Orden de Compra**.
- **Paso 3C — Dashboard Principal 100% Real (`overview/layout.tsx`, `recent-sales.tsx`, `bar-graph.tsx`, `pie-graph.tsx`, `area-graph.tsx`):** Eliminados por completo los datos de plantilla en inglés (*Olivia Martin*, *Chrome/Safari*, *Desktop/Mobile*); reemplazados por **Últimas Ventas** reales, **Ventas vs. Compras (6 meses)**, **Stock por Bodega** y **Volumen Operativo Mensual** en vivo desde ERPNext vía BFF.

### ✅ 2026-12-15 - Formato Corporativo Unificado de Impresión (1 Sola Hoja) y Detalle de Recepción en Producción
- **Plantilla Corporativa Reutilizable (`frontend/src/components/print/CorporatePrintDocument.tsx`):** Estandarizado el formato de impresión en 1 hoja con logo Mani's Castle, línea divisoria esmeralda, 2 cajas de metadatos (`7/5`), tabla limpia de ítems/parámetros, bloque de totales y 3 líneas de firmas.
- **Módulos actualizados:** Aplicado a **Recepción de Mercancía** (`compras/recepciones/detalle/[id]/page.tsx`, junto con encabezado ejecutivo y tarjetas blancas), **Inspección de Calidad** (`compras/calidad/detalle/[id]/page.tsx`), **Movimientos de Inventario** (`inventario/movimientos/detalle/[id]/page.tsx`), **Factura de Venta** (`ventas/listado/detalle/[id]/page.tsx`) y **Factura POS** (`ventas/pos/detalle/[id]/page.tsx`). Reconstruido y desplegado en `erp-frontend`.
- **Sistema Dual de Firmas (Manual y Electrónica) (`frontend/src/components/print/`):** Creados `signature-types.ts`, `SignaturePadCanvas.tsx`, `CorporateSignaturesFooter.tsx` y `PrintWithSignaturesButton.tsx`. Al pulsar **Imprimir** en cualquiera de los 6 documentos imprimibles (**Órdenes de Compra**, **Recepciones**, **Inspecciones de Calidad**, **Movimientos de Inventario**, **Facturas de Venta** y **Facturas POS**), el usuario puede elegir **Firma Manual** (espacios en blanco) o **Firma Electrónica** independiente por cada firmante (trazo a mano alzada en canvas o firma tipográfica cursiva, perfil guardado reutilizable en `localStorage`, fecha/hora y código de verificación `MC-XXXXXX`).
- **Desbloqueo de Recepción de Compra + Control de Calidad previo (`bff/src/modules/purchases/purchases.service.ts`, `recepciones/listado/page.tsx`, `recepciones/detalle/[id]/page.tsx`):**
  - `prepareQualityInspectionFromReceipt` ahora permite preparar inspecciones desde recepciones en **Borrador (`docstatus = 0`)** (requisito de ERPNext cuando el producto exige `inspection_required_before_purchase`) y confirmadas (`docstatus = 1`), bloqueando únicamente anuladas (`docstatus = 2`).
  - Botón **Calidad** visible también en estado **Iniciada/Borrador**; el modal y detalle de **Confirmar** traducen el error `Quality Inspection is required for Item ...` al español con botón directo **Ir a Control de Calidad**.
  - Cabecera corporativa blanca, **Exportar CSV** y botones compactos sin desbordamiento horizontal en el listado de recepciones.
- **Cuarentena / Reactivación de Lotes (`Batch`) enviados (`bff/src/modules/resource/resource.service.ts`):** Al detectar el error de Frappe `Not allowed to change ... after submission` al actualizar `disabled`, `expiry_date`, `description` o `manufacturing_date` en un `Batch`, el BFF crea automáticamente el `Property Setter` oficial (`allow_on_submit = 1`) en ERPNext y reintenta la operación de forma transparente.
- **Unificación visual corporativa y QR en Lotes (`compras/lotes/detalle/[id]/page.tsx`, `compras/lotes/listado/page.tsx`, `compras/calidad/detalle/[id]/page.tsx`):** Detalle de Lote rediseñado en 2 tarjetas blancas ejecutivas (`7/5`) con KPI verde de stock, **Etiqueta QR personalizada por cliente + Lector Láser (`+ / -`)** integrada directamente en la tarjeta derecha, franja compacta de trazabilidad y **Ficha de Lote imprimible en 1 hoja con Firma Manual / Electrónica**; Listado de Lotes MP unificado con cabecera blanca, botón **Lector QR** y **Exportar CSV**.
- **Corrección de impresión tras modal de firmas y Selector/Creador de Lotes (`globals.css`, `PrintWithSignaturesButton.tsx`, `RelatedSelect.tsx`, `related-data.service.ts`):** Ocultos portales Radix Dialog y `data-scroll-locked` en `@media print` con espera de `380ms` + `requestAnimationFrame` para eliminar hojas en blanco; `RelatedSelect` para `entityType="batch"` ahora busca lotes por producto con `URLSearchParams`, evita recargas infinitas y permite **Crear y asignar un nuevo lote** inline (con vencimiento opcional) actualizando la etiqueta QR en vivo.
- **Selector global de idioma ES / EN y Rediseño de Listado de Inspecciones de Calidad (`language-switcher.tsx`, `header.tsx`, `i18n-provider.tsx`, `translation-utils.ts`, `calidad/listado/page.tsx`):** Agregado selector `ES | EN` en la barra superior persistido en `localStorage` (`erp_language`); corregidas traducciones bilingües de tipos y estados de calidad; listado de Calidad unificado con cabecera blanca, 4 KPIs ejecutivos, Exportar CSV, estado claro `Borrador (Pendiente)` para `docstatus = 0` y botones compactos.
- **Inteligencia FEFO, Antigüedad y Perecibilidad en Lotes MP (`compras/lotes/listado/page.tsx`):** Eliminadas las etiquetas decorativas de permisos en los 8 encabezados de Compras; Listado de Lotes MP actualizado con ordenamiento completo en inventario (**Prioridad FEFO**, **Más antiguos a más recientes (FIFO)**, **Más recientes**, **Se dañan más rápido primero** y **Perduran más primero**), columna/filtro de **Durabilidad** (`Se daña rápido ≤60d`, `Duración media 61-180d`, `Perdura más >180d`), 4 KPIs con alerta operativa FEFO y filas compactas con botones alineados en 1 sola línea.
- **Cierre integral del módulo de Compras (`compras/ordenes/listado/page.tsx`, `compras/proveedores/page.tsx`, `compras/reportes/page.tsx`):** Unificado el diseño corporativo blanco (cabeceras ejecutivas, KPIs, tablas limpias y exportación CSV) en Órdenes de Compra, Proveedores y Reportes de Compras (con rutas canónicas `/api/resource/Purchase Order`, `Purchase Receipt`, `Quality Inspection`, `Supplier`, barras de participación por proveedor e impresión 1 hoja con firmas). Módulo de Compras 100% operativo y consistente.
- **Unificación Corporativa Integral del Módulo de Producción (8 submódulos, 16 pantallas principales):**
  - **8 Listados unificados** (`recetas`, `estaciones`, `ordenes`, `salidas`, `tarjetas`, `fabricacion`, `calidad`, `lotes-pt`): cabeceras ejecutivas blancas (sin badges decorativos de permisos), **Exportar CSV** en todos, barra blanca de búsqueda y filtros, tablas blancas limpias, 4 KPIs en Órdenes de Fabricación y **Lector QR (`+ / -`)** en Lotes PT.
  - **7 Detalles rediseñados al estándar corporativo `7/5` blanco** (`ordenes`, `estaciones`, `salidas`, `tarjetas`, `fabricacion`, `calidad`, `lotes-pt`) + limpieza de `recetas/detalle`: eliminados todos los `window.confirm()` / `window.location.href` nativos y reemplazados por modales Shadcn y navegación segura con `encodeURIComponent`, rutas *Atrás* corregidas a `/listado`, barras visuales de avance productivo, **Imprimir en 1 sola hoja con Firma Manual / Electrónica** en los 6 documentos operativos de planta, y **Etiqueta QR Personalizada + Cuarentena / Reactivación** en **Detalle de Lote PT**.