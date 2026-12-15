# PROCESO 1: CRUD ENDPOINTS COMPRAS - BFF → ERPNext

## OBJETIVO
Implementar operaciones CRUD para 5 doctypes de ERPNext a través del NestJS BFF.

---

## ⚠️ ARQUITECTURA OBLIGATORIA

**REGLA DE ORO:** Ningún agente puede escribir código que se salte el NestJS BFF. El BFF es la única puerta de entrada hacia ERPNext.

**Flujo correcto:**
```
Frontend (3001) → BFF (3000) → ERPNext (8000)
```

**Prohibido:**
```
Frontend → ERPNext (directo) ❌
```

---

## ⚠️ PRE-REQUISITOS CRÍTICOS (ANTES DE PROBAR ENDPOINTS)

### 1. Autenticación a través del BFF

**Paso 1: Login (obtener JWT)**
```json
POST http://localhost:3000/auth/login
{
  "email": "Administrator",
  "password": "admin"
}
```

**Respuesta:**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": 900,
    "user": {
      "email": "Administrator",
      "fullName": "Administrator",
      "erpnextSid": "a1b2c3d4e5f6..."
    }
  }
}
```

**Paso 2: Usar JWT en llamadas subsiguientes**
```json
GET http://localhost:3000/api/resource/Purchase Order
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 2. Crear Items Válidos en ERPNext
**CRÍTICO:** El sistema debe tener Items configurados antes de probar POST endpoints. Sin Items válidos, todos los endpoints POST fallarán con error 417 EXPECTATION FAILED.

```json
POST http://localhost:3000/api/resource/Item
Authorization: Bearer <JWT>
{
  "item_code": "ALM-001",
  "item_name": "Almendra",
  "item_group": "Productos",
  "stock_uom": "Nos",
  "has_batch_no": 1,
  "valuation_rate": 5000
}
```

**Campos obligatorios para Item:**
- `item_code` - Código único del producto
- `item_name` - Nombre del producto
- `item_group` - Debe ser uno de los existentes: "Productos", "Materia prima", "Servicios", "Sub-Ensamblajes", "Consumible", "Todos los grupos de artículos"

**Para productos que requieren trazabilidad (lotes):**
- `has_batch_no`: 1 (habilita creación de Batch)

### 3. Datos Reales del Sistema (Usar estos valores)
- **Proveedores existentes:** PROVEEDOR FRUTOS SECOS 1, PROVEEDOR TEST
- **Almacenes existentes:** Todos los almacenes - MC, Sucursales - MC, Bodega MP - MC, Rack A1 - MC, Bodega MP Principal - MC
- **Compañía:** manis castle
- **Item Groups existentes:** Todos los grupos de artículos, Productos, Materia prima, Servicios, Sub-Ensamblajes, Consumible

### 4. Secuencia Real de Ejecución (Flujo Implementado)
1.  **Login** al BFF → obtener JWT.
2.  **Crear Items** válidos (has_batch_no=1, inspection_required_before_purchase=1).
3.  **Crear Purchase Order (PO)** y hacer Submit (docstatus=1).
4.  **Crear Purchase Receipt (PR)** en **Borrador (docstatus=0)**.
5.  **Crear Quality Inspection (QI)** referenciando el PR y hacer Submit (Aprobar).
6.  **Crear Lote** desde el botón de la QI aprobada (Paso 3.5).
7.  **Asignar Lote** al ítem en el PR (Borrador).
8.  **Hacer Submit (Confirmar Inventario)** al PR original. Esto ingresa el stock.

---

## RECURSOS (4)

| Recurso | Doctype ERPNext | Endpoint BFF |
|---------|-----------------|--------------|
| Purchase Order | `Purchase Order` | `/api/resource/purchase-order` |
| Purchase Receipt | `Purchase Receipt` | `/api/resource/purchase-receipt` |
| Quality Inspection | `Quality Inspection` | `/api/resource/quality-inspection` |
| Batch | `Batch` | `/api/resource/batch` |

---

## ENDPOINTS BFF (28 totales)

### 1️⃣ Purchase Order

| Operación | Endpoint BFF | Descripción | Campos Obligatorios POST |
|-----------|--------------|-------------|--------------------------|
| **Listar** | `GET /api/resource/purchase-order` | Obtiene lista de órdenes | Ninguno |
| **Obtener** | `GET /api/resource/purchase-order/{id}` | Obtiene orden por ID | `{id}` en URL |
| **Crear** | `POST /api/resource/purchase-order` | Crea nueva orden | `supplier`, `items` |
| **Actualizar** | `PUT /api/resource/purchase-order/{id}` | Modifica campos | `{id}` en URL |
| **Submit** | `PUT /api/resource/purchase-order/{id}/submit` | Envía a aprobación | `{id}` en URL |
| **Cancelar** | `PUT /api/resource/purchase-order/{id}/cancel` | Cancela enviada | `{id}` en URL |
| **Eliminar** | `DELETE /api/resource/purchase-order/{id}` | Borra (solo docstatus=0) | `{id}` en URL |

---

### 2️⃣ Purchase Receipt

| Operación | Endpoint BFF | Descripción | Campos Obligatorios POST |
|-----------|--------------|-------------|--------------------------|
| **Listar** | `GET /api/resource/purchase-receipt` | Obtiene lista | Ninguno |
| **Obtener** | `GET /api/resource/purchase-receipt/{id}` | Obtiene por ID | `{id}` en URL |
| **Crear** | `POST /api/resource/purchase-receipt` | Crea recepción | `supplier`, `items` |
| **Actualizar** | `PUT /api/resource/purchase-receipt/{id}` | Modifica campos | `{id}` en URL |
| **Submit** | `PUT /api/resource/purchase-receipt/{id}/submit` | **CONFIRMAR INVENTARIO** | `{id}` en URL |
| **Cancelar** | `PUT /api/resource/purchase-receipt/{id}/cancel` | Cancela enviada | `{id}` en URL |
| **Eliminar** | `DELETE /api/resource/purchase-receipt/{id}` | Borra (solo docstatus=0) | `{id}` en URL |

---

### 3️⃣ Quality Inspection

| Operación | Endpoint BFF | Descripción | Campos Obligatorios POST |
|-----------|--------------|-------------|--------------------------|
| **Listar** | `GET /api/resource/quality-inspection` | Obtiene lista | Ninguno |
| **Obtener** | `GET /api/resource/quality-inspection/{id}` | Obtiene por ID | `{id}` en URL |
| **Crear** | `POST /api/resource/quality-inspection` | Crea inspección | `reference_name`, `item_code` |
| **Actualizar** | `PUT /api/resource/quality-inspection/{id}` | Modifica campos | `{id}` en URL |
| **Submit** | `PUT /api/resource/quality-inspection/{id}/submit` | Aprobar inspección | `{id}` en URL |
| **Cancelar** | `PUT /api/resource/quality-inspection/{id}/cancel` | Cancela enviada | `{id}` en URL |
| **Eliminar** | `DELETE /api/resource/quality-inspection/{id}` | Borra (solo docstatus=0) | `{id}` en URL |

---

### 4️⃣ Batch

| Operación | Endpoint BFF | Descripción | Campos Obligatorios POST |
|-----------|--------------|-------------|--------------------------|
| **Listar** | `GET /api/resource/batch` | Obtiene lista | Ninguno |
| **Obtener** | `GET /api/resource/batch/{id}` | Obtiene lote por ID | `{id}` en URL |
| **Crear** | `POST /api/resource/batch` | Crea nuevo lote | `batch_id`, `item` |
| **Actualizar** | `PUT /api/resource/batch/{id}` | Modifica campos | `{id}` en URL |
| **Submit** | `PUT /api/resource/batch/{id}/submit` | Activa lote | `{id}` en URL |
| **Cancelar** | `PUT /api/resource/batch/{id}/cancel` | Inactiva lote | `{id}` en URL |
| **Eliminar** | `DELETE /api/resource/batch/{id}` | Borra (solo docstatus=0) | `{id}` en URL |

---

---

**Meta: 28 endpoints CRUD funcionales a través del BFF (Frontend → BFF → ERPNext)**

**NOTA:** Todos los endpoints requieren el header `Authorization: Bearer <JWT>` obtenido del login al BFF.

---

## REGLAS DE NEGOCIO

| Operación | Regla |
|-----------|-------|
| **submit** | Enviar `docstatus = 1` (solo desde estado 0) |
| **cancel** | Enviar `docstatus = 2` (solo documentos enviados) |
| **delete** | Solo permitido en borradores (`docstatus = 0`) |

---

## TESTING CON CURL

### Autenticación (PowerShell)

```powershell
# 1. Login al BFF y obtener JWT
$login = Invoke-WebRequest -Uri "http://localhost:3000/auth/login" `
  -Method POST -ContentType "application/json" `
  -Body '{"email": "Administrator", "password": "admin"}' `
  -UseBasicParsing

$response = $login.Content | ConvertFrom-Json
$token = $response.data.accessToken

# 2. Usar JWT en siguientes llamadas al BFF
$headers = @{
  "Authorization" = "Bearer $token"
  "Content-Type" = "application/json"
}

$response = Invoke-WebRequest -Uri "http://localhost:3000/api/resource/Purchase Order" `
  -Method GET -Headers $headers -UseBasicParsing
```

### Endpoints por Recurso (BFF)

| Recurso | Listar | Obtener | Crear | Actualizar | Eliminar |
|---------|--------|---------|-------|------------|----------|
| Purchase Order | `GET http://localhost:3000/api/resource/Purchase Order` | `GET http://localhost:3000/api/resource/Purchase Order/{id}` | `POST http://localhost:3000/api/resource/Purchase Order` | `PUT http://localhost:3000/api/resource/Purchase Order/{id}` | `DELETE http://localhost:3000/api/resource/Purchase Order/{id}` |
| Purchase Receipt | `GET http://localhost:3000/api/resource/Purchase Receipt` | `GET http://localhost:3000/api/resource/Purchase Receipt/{id}` | `POST http://localhost:3000/api/resource/Purchase Receipt` | `PUT http://localhost:3000/api/resource/Purchase Receipt/{id}` | `DELETE http://localhost:3000/api/resource/Purchase Receipt/{id}` |
| Quality Inspection | `GET http://localhost:3000/api/resource/Quality Inspection` | `GET http://localhost:3000/api/resource/Quality Inspection/{id}` | `POST http://localhost:3000/api/resource/Quality Inspection` | `PUT http://localhost:3000/api/resource/Quality Inspection/{id}` | `DELETE http://localhost:3000/api/resource/Quality Inspection/{id}` |
| Batch | `GET http://localhost:3000/api/resource/Batch` | `GET http://localhost:3000/api/resource/Batch/{id}` | `POST http://localhost:3000/api/resource/Batch` | `PUT http://localhost:3000/api/resource/Batch/{id}` | `DELETE http://localhost:3000/api/resource/Batch/{id}` |

### Bodies para Testing

**⚠️ IMPORTANTE:** Antes de usar estos ejemplos, asegúrese de:
1. Login al BFF para obtener JWT
2. Crear el Item ALM-001 con has_batch_no=1 (ver PRE-REQUISITOS)

**Crear Purchase Order:**
```json
POST http://localhost:3000/api/resource/Purchase Order
Authorization: Bearer <JWT>
{
  "supplier": "PROVEEDOR TEST",
  "transaction_date": "2026-04-09",
  "schedule_date": "2026-04-16",
  "items": [{"item_code": "ALM-001", "qty": 100, "rate": 5000, "warehouse": "Rack A1 - MC"}]
}
```

**Crear Purchase Receipt:**
```json
POST http://localhost:3000/api/resource/Purchase Receipt
Authorization: Bearer <JWT>
{
  "supplier": "PROVEEDOR TEST",
  "posting_date": "2026-04-09",
  "items": [{"item_code": "ALM-001", "qty": 100, "warehouse": "Rack A1 - MC"}]
}
```

**Crear Quality Inspection:**
```json
POST http://localhost:3000/api/resource/Quality Inspection
Authorization: Bearer <JWT>
{
  "inspection_type": "Incoming",
  "reference_type": "Purchase Receipt",
  "reference_name": "MAT-PRE-2026-00005",
  "item_code": "ALM-001",
  "report_date": "2026-04-09",
  "sample_size": 1,
  "inspected_by": "Administrator"
}
```

**Crear Batch:**
```json
POST http://localhost:3000/api/resource/Batch
Authorization: Bearer <JWT>
{
  "batch_id": "BATCH-ALM-001",
  "item": "ALM-001"
}
```
**⚠️ CRÍTICO:** El Item ALM-001 debe tener has_batch_no=1 configurado, de lo contrario fallará con error 500 "El producto seleccionado no puede contener lotes".

**Submit (cualquier documento):**
```json
PUT http://localhost:3000/api/resource/{Doctype}/{id}
Authorization: Bearer <JWT>
{"docstatus": 1}
```

**Cancelar:**
```json
PUT http://localhost:3000/api/resource/{Doctype}/{id}
Authorization: Bearer <JWT>
{"docstatus": 2}
```

---

---

**Meta: 28 endpoints CRUD funcionales a través del BFF (Frontend → BFF → ERPNext)**

---
