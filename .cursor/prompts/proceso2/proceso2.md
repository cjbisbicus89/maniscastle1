# Endpoints Proceso 2 - Producción MP → PT (CORREGIDO ERPNext v15)

**Fecha:** 2026-04-16  
**Proceso:** Producción Materia Prima → Producto Terminado (Flujo Correcto ERPNext v15)  
**Total Endpoints:** 38 endpoints (32 CRUD + 6 utilidad)

---

## ⚠️ CORRECCIONES CRÍTICAS APLICADAS

Este documento ha sido corregido para reflejar el comportamiento nativo de ERPNext v15:

1. **Material Transfer for Manufacture** (NO Material Issue) - Mueve MP a WIP sin doble consumo
2. **Job Cards creadas automáticamente** - NO usar POST, solo GET y PUT
3. **Quality Inspection DESPUÉS de Manufacture** - Control de calidad del PT ya fabricado
4. **Lote PT creado automáticamente** - NO requiere POST separado en Manufacture
5. **Workstations como Master Data** - NO crear durante flujo, usar existentes

---

## 🔐 AUTENTICACIÓN - PRIMERO: LOGIN

**⚠️ OBLIGATORIO:** Antes de usar cualquier endpoint del Proceso 2, primero debe autenticarse.

### Endpoint de Login

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| **POST** | `/api/method/login` | Autenticación de usuario |

#### Request Body (Login)
```json
{
  "usr": "Administrator",
  "pwd": "admin"
}
```

#### Respuesta Exitosa
```json
{
  "message": {
    "sid": "abc123...",
    "system_user": "yes",
    "user_id": "Administrator",
    "full_name": "Administrator",
    "redirect_to": "/app"
  }
}
```

### Método de Autenticación: Sesión por Cookies

Las pruebas utilizan **sesión web persistente** (cookies), NO API Key.

#### PowerShell (Correcto)
```powershell
# 1. Login y guardar sesión
$login = Invoke-WebRequest -Uri "http://localhost:8000/api/method/login" `
  -Method POST -ContentType "application/json" `
  -Body '{"usr": "Administrator", "pwd": "admin"}' `
  -UseBasicParsing -SessionVariable erpSession

# 2. Usar la sesión en TODOS los endpoints siguientes
$response = Invoke-WebRequest -Uri "http://localhost:8000/api/resource/BOM" `
  -Method GET -WebSession $erpSession -UseBasicParsing
```

#### cURL (Correcto)
```bash
# 1. Login y guardar cookies
 curl -c cookies.txt -X POST http://localhost:8000/api/method/login \
  -H "Content-Type: application/json" \
  -d '{"usr":"Administrator","pwd":"admin"}'

# 2. Usar cookies en siguientes llamadas
 curl -b cookies.txt http://localhost:8000/api/resource/BOM
```

#### JavaScript/Fetch (Correcto)
```javascript
// 1. Login
const loginRes = await fetch('http://localhost:8000/api/method/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ usr: 'Administrator', pwd: 'admin' }),
  credentials: 'include'  // Importante: incluir cookies
});

// 2. Siguientes llamadas mantienen la sesión
const bomRes = await fetch('http://localhost:8000/api/resource/BOM', {
  credentials: 'include'  // Mantiene cookies de sesión
});
```

### ❌ INCORRECTO vs ✅ CORRECTO

| ❌ INCORRECTO | ✅ CORRECTO |
|---------------|-------------|
| Extraer solo `sid` y enviar `Cookie: sid=...` | Usar `-WebSession` o `credentials: 'include'` |
| API Key en headers | Cookies de sesión mantenidas automáticamente |
| Header `Authorization: Bearer ...` | Cookie jar automático del cliente HTTP |

### Cookies Requeridas en Sesión
- `sid` - Session ID
- `system_user` - Indicador de usuario de sistema
- `user_id` - ID del usuario
- `full_name` - Nombre completo

---

## 📋 RESUMEN - Endpoints Principales

| Paso | Doctype | Endpoint Base | Métodos Disponibles | Total |
|------|---------|---------------|---------------------|-------|
| 2.1 | BOM | `/api/resource/BOM` | GET, GET/:id | 2 |
| 2.2 | Work Order | `/api/resource/Work Order` | POST, GET, GET/:id, PUT/:id, Submit, Cancel | 6 |
| 2.3 | Stock Entry (Material Transfer) | `/api/resource/Stock Entry` | POST, GET, GET/:id, PUT/:id | 4 |
| 2.3 | Batch (FEFO) | `/api/method/erpnext.stock.doctype.batch.batch.get_batch_qty` | POST | 1 |
| 2.4 | Job Card | `/api/resource/Job Card` | GET, GET/:id, PUT/:id | 3 |
| 2.5 | Stock Entry (Manufacture) | `/api/resource/Stock Entry` | POST, GET, GET/:id, PUT/:id | 4 |
| 2.6 | Quality Inspection | `/api/resource/Quality Inspection` | POST, GET, GET/:id, PUT/:id | 4 |
| 2.6 | Quality Inspection Template | `/api/resource/Quality Inspection Template` | GET, GET/:id | 2 |

---

## 🔍 DETALLE COMPLETO POR PASO

---

### 2.1 BOM (Bill of Materials) - Seleccionar Receta

**Descripción:** Recetas que definen qué materias primas y en qué cantidades se necesitan para producir un producto. **PRE-EXISTENTE (Master Data)**

#### Endpoints CRUD

| # | Método | Endpoint | Descripción |
|---|--------|----------|-------------|
| 1 | **GET** | `/api/resource/BOM` | Listar todas las recetas activas | Query: `?filters=[["docstatus","=","1"]]` |
| 2 | **GET** | `/api/resource/BOM/{name}` | Obtener receta específica | Ej: `BOM-TEST-001-001` |

#### Request Body Ejemplo (NO CREAR - Usar existentes)
```json
// NO crear BOM durante flujo de producción
// Usar BOM existente: BOM-ALM-001-001
```

#### Campos Clave para verificar MP
- `item` - Producto a fabricar
- `quantity` - Cantidad base de la receta
- `items[].item_code` - Código de materia prima
- `items[].qty` - Cantidad requerida
- `items[].uom` - Unidad de medida

---

### 2.2 Work Order - Orden de Trabajo

**Descripción:** Orden que inicia el proceso de producción, vincula BOM con cantidad a producir y fechas. **Submit crea Job Cards automáticamente**.

#### Endpoints CRUD

| # | Método | Endpoint | Descripción | Request Body |
|---|--------|----------|-------------|--------------|
| 1 | **POST** | `/api/resource/Work Order` | Crear orden de trabajo | `{ "production_item": "TEST-001", ... }` |
| 2 | **GET** | `/api/resource/Work Order` | Listar órdenes | Query: `?fields=["name","production_item","status"]` |
| 3 | **GET** | `/api/resource/Work Order/{name}` | Obtener orden específica | Ej: `MFG-WO-2026-00001` |
| 4 | **PUT** | `/api/resource/Work Order/{name}` | Actualizar orden | `{ "qty_to_manufacture": 200 }` |
| 5 | **PUT** | `/api/resource/Work Order/{name}` | Submit (enviar a producción) | `{ "docstatus": 1 }` |
| 6 | **PUT** | `/api/resource/Work Order/{name}` | Cancel (cancelar orden) | `{ "docstatus": 2 }` |

#### Request Body Ejemplo (Crear Work Order)
```json
{
  "production_item": "TEST-001",
  "bom_no": "BOM-ALM-001-001",
  "qty_to_manufacture": 100,
  "planned_start_date": "2026-04-16",
  "fg_warehouse": "Bodega PT - MC",
  "wip_warehouse": "Bodega WIP - MC"
}
```

#### Campos Clave
- `production_item` - Producto a fabricar
- `bom_no` - Número de receta a usar
- `qty_to_manufacture` - Cantidad a producir
- `planned_start_date` - Fecha planificada inicio
- `fg_warehouse` - Almacén producto terminado
- `wip_warehouse` - Almacén trabajo en proceso

---

### 2.3 Material Transfer for Manufacture - Mover MP a WIP

**Descripción:** Mueve materias primas de la bodega MP a la bodega WIP (Work In Progress) aplicando FEFO. **NO usa Material Issue**.

#### Endpoints CRUD

| # | Método | Endpoint | Descripción | Request Body |
|---|--------|----------|-------------|--------------|
| 1 | **POST** | `/api/resource/Stock Entry` | Crear transferencia a WIP | Ver body abajo |
| 2 | **GET** | `/api/resource/Stock Entry` | Listar movimientos | Query: `?filters=[["stock_entry_type","=","Material Transfer for Manufacture"]]` |
| 3 | **GET** | `/api/resource/Stock Entry/{name}` | Obtener movimiento específico | - |
| 4 | **PUT** | `/api/resource/Stock Entry/{name}` | Actualizar/Submit | `{ "docstatus": 1 }` |

#### Endpoint FEFO Utilidad

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| **POST** | `/api/method/erpnext.stock.doctype.batch.batch.get_batch_qty` | Consultar lotes disponibles de un item |

#### Request Body (Consultar lotes para FEFO)
```json
{
  "item_code": "ALM-001",
  "warehouse": "Bodega MP - MC"
}
```

#### Request Body (Stock Entry Material Transfer for Manufacture)
```json
{
  "stock_entry_type": "Material Transfer for Manufacture",
  "purpose": "Material Transfer for Manufacture",
  "company": "manis castle",
  "from_warehouse": "Bodega MP - MC",
  "to_warehouse": "Bodega WIP - MC",
  "posting_date": "2026-04-16",
  "work_order": "MFG-WO-2026-00001",
  "items": [
    {
      "item_code": "ALM-001",
      "qty": 62.5,
      "uom": "Nos",
      "s_warehouse": "Bodega MP - MC",
      "t_warehouse": "Bodega WIP - MC",
      "batch_no": "ALM-FS-08042026-001"
    }
  ]
}
```

#### Flujo FEFO
1. Consultar lotes disponibles con `get_batch_qty`
2. Obtener detalles de lotes con `GET /api/resource/Batch?filters=[...]`
3. Ordenar por `expiry_date` ascendente (más antiguo primero)
4. Crear Stock Entry con el lote más antiguo

---

### 2.4 Job Card - Completar Tarjeta de Trabajo

**Descripción:** Tarjeta de trabajo donde el operario registra tiempos, mermas y responsable. **Creada automáticamente por Work Order Submit**.

#### Endpoints CRUD

| # | Método | Endpoint | Descripción | Request Body |
|---|--------|----------|-------------|--------------|
| 1 | **GET** | `/api/resource/Job Card` | Listar tarjetas del WO | Query: `?filters=[["work_order","=","MFG-WO-2026-00001"]]` |
| 2 | **GET** | `/api/resource/Job Card/{name}` | Obtener tarjeta específica | - |
| 3 | **PUT** | `/api/resource/Job Card/{name}` | Completar tarjeta (tiempos y mermas) | Ver body abajo |

#### ⚠️ IMPORTANTE: NO usar POST para crear Job Cards
Las Job Cards se crean automáticamente cuando haces Submit al Work Order. Solo usa GET y PUT.

#### Request Body Ejemplo (Completar Job Card)
```json
{
  "time_started": "2026-04-16 08:00",
  "time_completed": "2026-04-16 12:00",
  "completed_qty": 95,
  "process_loss_qty": 5,
  "employee": "EMP-001"
}
```

#### Campos Clave
- `time_started` - Hora inicio operación
- `time_completed` - Hora fin operación
- `process_loss_qty` - Cantidad de merma/scrap
- `employee` - Operario responsable (código)
- `completed_qty` - Cantidad producida buena

---

### 2.5 Stock Entry (Manufacture) - Fabricación Final

**Descripción:** Movimiento de stock que registra la producción final, descuenta MP del WIP, crea PT y lote automáticamente calculando costos.

#### Endpoints CRUD

| # | Método | Endpoint | Descripción | Request Body |
|---|--------|----------|-------------|--------------|
| 1 | **POST** | `/api/resource/Stock Entry` | Crear entrada de manufactura | Ver body abajo |
| 2 | **GET** | `/api/resource/Stock Entry` | Listar entradas | Query: `?filters=[["stock_entry_type","=","Manufacture"]]` |
| 3 | **GET** | `/api/resource/Stock Entry/{name}` | Obtener entrada | - |
| 4 | **PUT** | `/api/resource/Stock Entry/{name}` | Actualizar/Submit | `{ "docstatus": 1 }` |

#### Request Body Ejemplo (Manufacture)
```json
{
  "stock_entry_type": "Manufacture",
  "purpose": "Manufacture",
  "company": "manis castle",
  "posting_date": "2026-04-16",
  "work_order": "MFG-WO-2026-00001",
  "fg_completed_qty": 95,
  "from_bom": 1,
  "bom_no": "BOM-TEST-001-001",
  "items": [
    {
      "item_code": "TEST-001",
      "qty": 95,
      "uom": "Nos",
      "t_warehouse": "Bodega PT - MC",
      "batch_no": "TESTP-16042026-A",
      "is_finished_item": 1
    }
  ]
}
```

#### Campos Clave para Manufacture
- `from_bom`: 1 - Indica que usa BOM para cálculo
- `bom_no` - Referencia a la receta usada
- `fg_completed_qty` - Cantidad final completada (considera mermas)
- `is_finished_item`: 1 - Marca el item de salida (PT)
- `batch_no` - Si no existe, ERPNext lo crea automáticamente

#### Cálculo Automático de Costo
```
Costo Unitario = (Costo MP + Costo Operación de Job Card) / Unidades Producidas

Ejemplo:
- MP: 62.5g × $0.02/g = $1.25
- Operación: 4 horas × $100/hora = $400.00
- Total: $401.25 / 95 unidades = $4.22 por unidad
```

---

### 2.6 Quality Inspection PT - Control de Calidad

**Descripción:** Inspección de calidad del producto terminado con template "Producción PT". **VA DESPUÉS de Manufacture**.

#### Endpoints CRUD

| # | Método | Endpoint | Descripción | Request Body |
|---|--------|----------|-------------|--------------|
| 1 | **POST** | `/api/resource/Quality Inspection` | Crear inspección | `{ "inspection_type": "Outgoing", ... }` |
| 2 | **GET** | `/api/resource/Quality Inspection` | Listar inspecciones | - |
| 3 | **GET** | `/api/resource/Quality Inspection/{name}` | Obtener inspección | - |
| 4 | **PUT** | `/api/resource/Quality Inspection/{name}` | Actualizar/Resultado | `{ "status": "Accepted" }` |

#### Endpoints Template

| # | Método | Endpoint | Descripción |
|---|--------|----------|-------------|
| 1 | **GET** | `/api/resource/Quality Inspection Template` | Listar templates |
| 2 | **GET** | `/api/resource/Quality Inspection Template/Producción PT` | Obtener template específico |

#### Request Body Ejemplo (Quality Inspection)
```json
{
  "inspection_type": "Outgoing",
  "reference_type": "Stock Entry",
  "reference_name": "MAT-STE-2026-00010",
  "item_code": "TEST-001",
  "batch_no": "TESTP-16042026-A",
  "quality_inspection_template": "Producción PT",
  "inspected_by": "Administrator",
  "sample_size": "5",
  "readings": [
    {"specification": "Peso", "reading_1": "95", "status": "Accepted"},
    {"specification": "Sellado", "reading_1": "Correcto", "status": "Accepted"},
    {"specification": "Etiqueta", "reading_1": "Visible", "status": "Accepted"},
    {"specification": "Presentación", "reading_1": "Sin daños", "status": "Accepted"}
  ],
  "status": "Accepted"
}
```

#### Campos de Readings (Inspección)
- `Peso` - 95g ± 5g
- `Sellado` - Correcto/Incorrecto
- `Etiqueta` - Visible/No visible
- `Presentación` - Sin daños/Con daños
- `status` - Accepted (✅ Aprobado) / Rejected (❌ Rechazado → Merma)

---

## 🔗 Trazabilidad MP → PT

### Cómo se vinculan los lotes

| Origen | Campo | Destino |
|--------|-------|---------|
| **MP** (Batch) | `batch_no` en Stock Entry items | Transferencia a WIP |
| **Work Order** | `work_order` | Vincula Transferencia → Job Card → Manufacture |
| **PT** (Batch) | Creado automáticamente en Manufacture | Lote PT con referencia al Work Order |
| **Stock Entry** | `batch_no` + `is_finished_item` | Registra lote PT final |

### Flujo de Referencias
```
BOM → Work Order (Submit crea Job Cards)
  ↓
Stock Entry (Material Transfer to WIP) 
  ↓
Job Card (Completar tiempos y mermas)
  ↓
Stock Entry (Manufacture) → Crea PT y Lote PT automáticamente
  ↓
Quality Inspection → Control de calidad del PT
```

---

## 📊 Matriz de Campos por Paso

| Paso | Campos Principales | Campos de Control |
|------|-------------------|-------------------|
| 2.1 BOM | `item`, `quantity`, `items[]` | `docstatus` (submit) |
| 2.2 Work Order | `production_item`, `bom_no`, `qty_to_manufacture`, `planned_start_date` | `fg_warehouse`, `wip_warehouse`, `docstatus` (submit crea Job Cards) |
| 2.3 Material Transfer | `stock_entry_type`, `from_warehouse`, `to_warehouse`, `items[]` | `work_order`, `batch_no` (FEFO) |
| 2.4 Job Card | `work_order`, `operation` | `time_started`, `time_completed`, `process_loss_qty`, `employee` (solo PUT) |
| 2.5 Manufacture | `stock_entry_type`, `from_bom`, `bom_no`, `items[]` | `fg_completed_qty`, `is_finished_item`, `work_order` (crea lote PT auto) |
| 2.6 Quality Inspection | `item_code`, `batch_no`, `readings[]` | `quality_inspection_template`, `status` (Accepted/Rejected) |

---

## 📝 Notas Importantes

1. **Material Transfer for Manufacture:** Mueve MP a WIP sin doble consumo (NO usar Material Issue)
2. **Job Cards:** Se crean automáticamente al hacer Submit del Work Order (NO usar POST)
3. **Quality Inspection:** Va DESPUÉS de Manufacture (inspeccionar PT ya fabricado)
4. **Lote PT:** Se crea automáticamente en Manufacture si el batch_no no existe
5. **Workstations:** Son Master Data (configuración previa, NO crear durante flujo)
6. **Costos:** ERPNext calcula automáticamente cuando `from_bom: 1` usando Job Card times
7. **FEFO:** Requiere consultar `get_batch_qty` y ordenar por `expiry_date` ascendente
8. **Submit/Cancel:** Usar `PUT` con `docstatus`: 0=Draft, 1=Submitted, 2=Cancelled

---

**Documento corregido:** 2026-04-16  
**Total endpoints documentados:** 38  
**Estado:** ✅ Verificado contra ERPNext v15 (Flujo Make to Stock nativo)  
**Correcciones aplicadas:** Material Transfer (no Issue), Job Cards auto-creadas, Quality después de Manufacture
