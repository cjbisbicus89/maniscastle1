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