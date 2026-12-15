# INVENTARIO: STOCK EN TIEMPO REAL + TRAZABILIDAD COMPLETA
## BFF (NestJS) + Frontend (Next.js) — Implementación Completa

**Fecha:** 2026-04-23  
**Validado contra:** ERPNext `http://localhost:8000` (pruebas reales HTTP 200 OK)  
**Arquitectura obligatoria:** `Frontend (3001) → BFF NestJS (3000) → ERPNext (8000)`

---

## ⚠️ REGLA DE ORO

```
Frontend NUNCA llama directo a ERPNext.
BFF es la ÚNICA puerta de entrada.
```

---

## 📋 CONTEXTO Y OBJETIVO

Implementar un módulo completo de inventario que permita:

1. **Stock en tiempo real** — ver qué hay en cada bodega ahora mismo
2. **Trazabilidad completa** — cada movimiento con fecha, origen, destino, documento causante
3. **Historial de entradas y salidas** — con cantidades, valores, lotes y bodegas
4. **Detalle de lotes** — fecha vencimiento, cantidades, origen (Purchase Receipt / Manufacture)
5. **CRUD de movimientos** — crear, actualizar, confirmar (submit) y borrar borradores

---

## 🔌 ENDPOINTS ERPNEXT VALIDADOS (Probados — HTTP 200 OK)

### Autenticación (sesión por cookies — OBLIGATORIO)
```powershell
POST http://localhost:8000/api/method/login
Body: {"usr": "Administrator", "pwd": "admin"}
Método correcto: -SessionVariable / -WebSession (cookies completas)
```

---

### 1. STOCK ACTUAL — `GET /api/resource/Bin`
**El doctype más importante.** Tiene el stock real en tiempo real por item + bodega.

```
GET http://localhost:8000/api/resource/Bin
  ?fields=["item_code","warehouse","actual_qty","reserved_qty","ordered_qty","projected_qty","stock_value","valuation_rate","stock_uom"]
  &filters=[["actual_qty",">","0"]]
  &limit=100
  &order_by=item_code asc
```

**Respuesta real validada:**
```json
{
  "data": [
    {
      "name": "a4n63laemm",
      "item_code": "ALM-001",
      "warehouse": "Rack A1 - MC",
      "actual_qty": 150.0,
      "reserved_qty": 0.0,
      "ordered_qty": 120.0,
      "projected_qty": 270.0,
      "stock_value": 1250000.0,
      "valuation_rate": 5000.0,
      "stock_uom": "Kg"
    },
    {
      "name": "856ruhd7jr",
      "item_code": "ARA-002",
      "warehouse": "Bodega PT Principal - MC",
      "actual_qty": 7.0,
      "reserved_qty": 0.0,
      "ordered_qty": 1.0,
      "projected_qty": 8.0,
      "stock_value": 35000.0,
      "valuation_rate": 5000.0,
      "stock_uom": "Kg"
    }
  ]
}
```

**Campos clave:**
| Campo | Descripción |
|-------|-------------|
| `actual_qty` | Stock físico disponible AHORA |
| `reserved_qty` | Reservado (en órdenes pendientes) |
| `ordered_qty` | En tránsito / por recibir |
| `projected_qty` | Proyectado = actual + ordered - reserved |
| `stock_value` | Valor total en COP |
| `valuation_rate` | Costo unitario |
| `stock_uom` | Unidad de medida |

**Filtros útiles:**
```
Solo positivos:   ?filters=[["actual_qty",">","0"]]
Por bodega:       ?filters=[["warehouse","=","Rack A1 - MC"]]
Por item:         ?filters=[["item_code","=","ALM-001"]]
Por item+bodega:  ?filters=[["item_code","=","ALM-001"],["warehouse","=","Rack A1 - MC"]]
```

---

### 2. BALANCE EXACTO — `POST /api/method/erpnext.stock.utils.get_stock_balance`
Retorna el número exacto de unidades de un item en una bodega específica.

```
POST http://localhost:8000/api/method/erpnext.stock.utils.get_stock_balance
Body: { "item_code": "ALM-001", "warehouse": "Rack A1 - MC" }
```

**Respuesta real validada:**
```json
{ "message": 150.0 }
```

**Parámetros opcionales:**
```json
{
  "item_code": "ALM-001",
  "warehouse": "Rack A1 - MC",
  "posting_date": "2026-04-23",
  "posting_time": "13:00:00",
  "with_valuation_rate": 1
}
```

---

### 3. HISTORIAL DE MOVIMIENTOS — `GET /api/resource/Stock Ledger Entry`
**La traza real COMPLETA de cada movimiento.** Positivo = entrada, negativo = salida.

**⚠️ CAMPOS COMPLETOS VALIDADOS (doctype real ERPNext v15):**

```
GET http://localhost:8000/api/resource/Stock%20Ledger%20Entry
  ?fields=[
    "name","owner","creation","modified","modified_by",
    "item_code","warehouse","company","stock_uom",
    "posting_date","posting_time","posting_datetime",
    "actual_qty","qty_after_transaction",
    "incoming_rate","outgoing_rate","valuation_rate",
    "stock_value","stock_value_difference",
    "voucher_type","voucher_no","voucher_detail_no",
    "batch_no","serial_and_batch_bundle",
    "is_cancelled","is_adjustment_entry",
    "has_batch_no","has_serial_no","fiscal_year"
  ]
  &filters=[["item_code","=","ALM-001"],["is_cancelled","=",0]]
  &order_by=posting_datetime desc
  &limit=50
```

**⚠️ IMPORTANTE: SLE NO tiene campo `description`/`remarks` directo.**  
La descripción del movimiento vive en el **voucher padre** (Stock Entry, Purchase Receipt, etc.).  
**El BFF DEBE hacer JOIN** para enriquecer cada SLE con la descripción del voucher padre.

**Respuesta real validada (SLE completo):**
```json
{
  "data": {
    "name": "10b165d1e8",
    "owner": "Administrator",
    "creation": "2026-04-08 19:13:17.534683",
    "modified": "2026-04-08 19:13:17.626835",
    "modified_by": "Administrator",
    "docstatus": 1,
    "item_code": "ALM-001",
    "warehouse": "Rack A1 - MC",
    "company": "manis castle",
    "stock_uom": "Kg",
    "posting_date": "2026-04-08",
    "posting_time": "19:13:17.399741",
    "posting_datetime": "2026-04-08 19:13:17",
    "actual_qty": 25.0,
    "qty_after_transaction": 150.0,
    "incoming_rate": 5000.0,
    "outgoing_rate": 0.0,
    "valuation_rate": 5000.0,
    "stock_value": 1250000.0,
    "stock_value_difference": 125000.0,
    "voucher_type": "Purchase Receipt",
    "voucher_no": "MAT-PRE-2026-00004",
    "voucher_detail_no": "akrqijhqvn",
    "serial_and_batch_bundle": "SABB-00000004",
    "is_adjustment_entry": 0,
    "is_cancelled": 0,
    "fiscal_year": "2026"
  }
}
```

**Lista resumida (ejemplo):**
```json
{
  "data": [
    {
      "item_code": "ALM-001",
      "warehouse": "Rack A1 - MC",
      "actual_qty": 10.0,
      "qty_after_transaction": 160.0,
      "voucher_type": "Stock Entry",
      "voucher_no": "MAT-STE-2026-00006",
      "posting_date": "2026-04-09",
      "posting_time": "14:30:00",
      "batch_no": null,
      "stock_uom": "Kg"
    },
    {
      "item_code": "ALM-001",
      "warehouse": "Rack A1 - MC",
      "actual_qty": -10.0,
      "qty_after_transaction": 0.0,
      "voucher_type": "Stock Entry",
      "voucher_no": "MAT-STE-2026-00003",
      "posting_date": "2026-04-09",
      "batch_no": null
    },
    {
      "item_code": "ALM-001",
      "warehouse": "Rack A1 - MC",
      "actual_qty": 25.0,
      "qty_after_transaction": 150.0,
      "voucher_type": "Purchase Receipt",
      "voucher_no": "MAT-PRE-2026-00004",
      "posting_date": "2026-04-08",
      "batch_no": "3BB7676"
    }
  ]
}
```

**Lógica de lectura (traza completa):**
- `actual_qty > 0` → **ENTRADA** ➕ (ingreso de stock)
- `actual_qty < 0` → **SALIDA** ➖ (descuento de stock)
- `qty_after_transaction` → saldo acumulado después del movimiento
- `stock_value_difference` → impacto monetario del movimiento (+/- COP)
- `incoming_rate` → costo unitario cuando es entrada
- `outgoing_rate` → costo unitario cuando es salida
- `owner` → usuario que ejecutó el movimiento
- `creation` → timestamp exacto ISO
- `posting_datetime` → fecha+hora combinada del posting
- `is_adjustment_entry=1` → ajuste manual (no movimiento operativo)
- `is_cancelled=1` → movimiento cancelado (filtrar por defecto `is_cancelled=0`)
- `voucher_type` + `voucher_no` → documento que causó el movimiento
  - `Purchase Receipt` = compra recibida
  - `Stock Entry` = movimiento manual / transferencia / manufactura
  - `Sales Invoice` / `POS Invoice` = venta
  - `Delivery Note` = nota de entrega
  - `Stock Reconciliation` = ajuste de inventario

---

### 3.1 TRANSFERENCIAS — Par Origen/Destino (validado)

**⚠️ HALLAZGO CRÍTICO:** Una transferencia (`Material Transfer`) genera **DOS registros SLE** con el **mismo `voucher_no`**:

```json
[
  { "warehouse": "Rack A1 - MC", "actual_qty": -10.0, "voucher_no": "MAT-STE-2026-00006" },  // SALIDA en origen
  { "warehouse": "Bodega PT - MC", "actual_qty": +10.0, "voucher_no": "MAT-STE-2026-00006" }  // ENTRADA en destino
]
```

**BFF debe agrupar por `voucher_no`** cuando ambos existen para mostrar:
```
MAT-STE-2026-00006: Rack A1 - MC → Bodega PT - MC (10 Kg)
```

---

### 3.2 DESCRIPCIÓN DEL MOVIMIENTO — JOIN al Voucher Padre

**El SLE NO contiene descripción.** El BFF debe hacer JOIN con el voucher padre:

```typescript
// Para cada SLE, obtener voucher padre según voucher_type
if (sle.voucher_type === "Stock Entry") {
  GET /api/resource/Stock Entry/{voucher_no}
  // Extraer: stock_entry_type, purpose, remarks, workflow_state
}
if (sle.voucher_type === "Purchase Receipt") {
  GET /api/resource/Purchase Receipt/{voucher_no}
  // Extraer: supplier, supplier_name, remarks
}
if (sle.voucher_type === "Delivery Note") {
  GET /api/resource/Delivery Note/{voucher_no}
  // Extraer: customer, customer_name, remarks
}
```

**Campos de descripción disponibles en Stock Entry:**
- `stock_entry_type` → "Material Receipt" / "Material Issue" / "Material Transfer" / "Manufacture"
- `purpose` → propósito del movimiento
- `remarks` → observaciones manuales del operador
- `workflow_state` → "Recibido", "Despachado", "Alistado", etc.
- Custom Fields del sistema: `alistador_name`, `revisor_name`, `vendedor_name`, `module_name`, `canastillas_qty`, `bolsas_qty`, `cajas_qty`

**Filtros útiles:**
```
Por item:         ?filters=[["item_code","=","ALM-001"]]
Por bodega:       ?filters=[["warehouse","=","Rack A1 - MC"]]
Por fecha:        ?filters=[["posting_date",">=","2026-04-01"],["posting_date","<=","2026-04-30"]]
Por lote:         ?filters=[["batch_no","=","3BB7676"]]
Por documento:    ?filters=[["voucher_no","=","MAT-STE-2026-00006"]]
Solo entradas:    ?filters=[["actual_qty",">","0"]]
Solo salidas:     ?filters=[["actual_qty","<","0"]]
```

---

### 4. DETALLE DE LOTE — `GET /api/resource/Batch/{batch_id}`
Información completa de un lote específico.

```
GET http://localhost:8000/api/resource/Batch/3BB7676
```

**Respuesta real validada:**
```json
{
  "data": {
    "name": "3BB7676",
    "batch_id": "3BB7676",
    "item": "ALM-001",
    "item_name": "Almendra Dulce x 3 kilos",
    "batch_qty": 75.0,
    "stock_uom": "Kg",
    "manufacturing_date": "2026-04-08",
    "expiry_date": "2026-10-07",
    "reference_doctype": "Purchase Receipt",
    "reference_name": "MAT-PRE-2026-00003",
    "creation": "2026-04-08 19:09:47",
    "use_batchwise_valuation": 1
  }
}
```

**Listar lotes por item:**
```
GET http://localhost:8000/api/resource/Batch
  ?filters=[["item","=","ALM-001"]]
  &fields=["name","item","batch_qty","expiry_date","manufacturing_date","reference_name"]
  &order_by=expiry_date asc
```

**Lotes reales en sistema:**
```
name              item      batch_qty   expiry_date   reference
0F21656           ALM-001   25.0        2027-04-08    MAT-PRE-2026-00001
3BB7676           ALM-001   75.0        2026-10-07    MAT-PRE-2026-00003
BATCH-ALM-002     ALM-001   100.0       2026-12-31    (manual)
```

---

### 5. STOCK POR LOTE (FEFO) — `POST /api/method/erpnext.stock.doctype.batch.batch.get_batch_qty`
Para selección FEFO (más antiguo primero). 

```
POST http://localhost:8000/api/method/erpnext.stock.doctype.batch.batch.get_batch_qty
Body: { "item_code": "ALM-001", "warehouse": "Rack A1 - MC" }
```

**Respuesta real validada (2026-04-23):**
```json
{
  "message": [
    { "batch_no": "DAF8CF6", "warehouse": "Rack A1 - MC", "qty": 50.0 },
    { "batch_no": "3BB7676", "warehouse": "Rack A1 - MC", "qty": 75.0 },
    { "batch_no": "0F21656", "warehouse": "Rack A1 - MC", "qty": 25.0 }
  ]
}
```

**⚠️ IMPORTANTE:** El campo es `batch_no` (NO `batch_id`). La respuesta **NO incluye `expiry_date`**.  
Para FEFO, el BFF debe hacer un GET adicional a `/api/resource/Batch/{batch_no}` para obtener `expiry_date` y ordenar.

---

### 6. CREAR MOVIMIENTO — `POST /api/resource/Stock Entry`
Crear un movimiento de stock (queda en borrador `docstatus=0`).

```
POST http://localhost:8000/api/resource/Stock%20Entry
```

**Material Issue (salida):**
```json
{
  "stock_entry_type": "Material Issue",
  "purpose": "Material Issue",
  "company": "manis castle",
  "posting_date": "2026-04-23",
  "items": [{
    "item_code": "ALM-001",
    "qty": 10,
    "s_warehouse": "Rack A1 - MC",
    "basic_rate": 5000
  }]
}
```

**Material Receipt (entrada):**
```json
{
  "stock_entry_type": "Material Receipt",
  "purpose": "Material Receipt",
  "company": "manis castle",
  "posting_date": "2026-04-23",
  "to_warehouse": "Rack A1 - MC",
  "items": [{
    "item_code": "ALM-001",
    "qty": 10,
    "t_warehouse": "Rack A1 - MC",
    "basic_rate": 5000
  }]
}
```

**Material Transfer (transferencia entre bodegas):**
```json
{
  "stock_entry_type": "Material Transfer",
  "purpose": "Material Transfer",
  "company": "manis castle",
  "posting_date": "2026-04-23",
  "items": [{
    "item_code": "ALM-001",
    "qty": 5,
    "s_warehouse": "Rack A1 - MC",
    "t_warehouse": "Bodega PT Principal - MC",
    "basic_rate": 5000
  }]
}
```

**Respuesta real validada (MAT-STE-2026-00033 creado en prueba):**
```json
{
  "data": {
    "name": "MAT-STE-2026-00033",
    "docstatus": 0,
    "stock_entry_type": "Material Issue",
    "posting_date": "2026-04-23",
    "total_outgoing_value": 5000.0,
    "total_incoming_value": 0.0,
    "items": [{
      "item_code": "ALM-001",
      "qty": 1.0,
      "s_warehouse": "Rack A1 - MC",
      "basic_rate": 5000.0,
      "amount": 5000.0,
      "uom": "Kg"
    }]
  }
}
```

---

### 7. CONFIRMAR MOVIMIENTO (SUBMIT) — `PUT /api/resource/Stock Entry/{name}`
Ejecuta el movimiento real de stock. **Irreversible** (solo se puede cancelar).

```
PUT http://localhost:8000/api/resource/Stock%20Entry/MAT-STE-2026-00033
Body: { "docstatus": 1 }
```

**Respuesta:** `{ "data": { "name": "MAT-STE-2026-00033", "docstatus": 1 } }`

---

### 8. BORRAR BORRADOR — `DELETE /api/resource/Stock Entry/{name}`
Solo funciona cuando `docstatus=0`. **Validado HTTP 202.**

```
DELETE http://localhost:8000/api/resource/Stock%20Entry/MAT-STE-2026-00033
```

**Respuesta real validada:** `{ "data": "ok" }` — HTTP 202

---

## 🏗️ IMPLEMENTACIÓN BFF (NestJS)

### Estructura de Archivos a Crear

```
bff/src/modules/inventory/
├── inventory.module.ts              (ya existe - MODIFICAR)
├── inventory.controller.ts          (ya existe - AGREGAR endpoints)
├── inventory.service.ts             (ya existe - AGREGAR métodos)
└── dto/
    ├── stock-query.dto.ts           (NUEVO)
    ├── stock-movement.dto.ts        (NUEVO - ya puede existir)
    └── bin-filter.dto.ts            (NUEVO)
```

---

### 1. DTOs (Zod Schemas)

**`stock-query.dto.ts`**
```typescript
import { z } from 'zod';

export const StockQuerySchema = z.object({
  item_code: z.string().optional(),
  warehouse: z.string().optional(),
  only_positive: z.boolean().optional().default(true),
  limit: z.number().optional().default(100),
});

export const StockBalanceQuerySchema = z.object({
  item_code: z.string(),
  warehouse: z.string(),
  posting_date: z.string().optional(),
  posting_time: z.string().optional(),
});

export const StockMovementHistorySchema = z.object({
  item_code: z.string().optional(),
  warehouse: z.string().optional(),
  batch_no: z.string().optional(),
  voucher_no: z.string().optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
  only_entries: z.boolean().optional(),
  only_exits: z.boolean().optional(),
  limit: z.number().optional().default(50),
});

export const BatchQuerySchema = z.object({
  item_code: z.string().optional(),
  warehouse: z.string().optional(),
  only_active: z.boolean().optional().default(true),
});

export type StockQuery = z.infer<typeof StockQuerySchema>;
export type StockBalanceQuery = z.infer<typeof StockBalanceQuerySchema>;
export type StockMovementHistory = z.infer<typeof StockMovementHistorySchema>;
export type BatchQuery = z.infer<typeof BatchQuerySchema>;
```

---

### 2. Inventory Service — Métodos a Agregar

**En `inventory.service.ts` agregar:**

```typescript
// ─────────────────────────────────────────────────────────────────────────────
// STOCK EN TIEMPO REAL (BIN)
// ─────────────────────────────────────────────────────────────────────────────

async getCurrentStock(query: StockQuery, sid?: string) {
  const erpSid = sid || await this.getERPNextSid();

  const filters: any[] = [];
  if (query.only_positive !== false) {
    filters.push(['actual_qty', '>', '0']);
  }
  if (query.item_code) {
    filters.push(['item_code', '=', query.item_code]);
  }
  if (query.warehouse) {
    filters.push(['warehouse', '=', query.warehouse]);
  }

  const fields = [
    'item_code', 'warehouse', 'actual_qty', 'reserved_qty',
    'ordered_qty', 'projected_qty', 'stock_value', 'valuation_rate', 'stock_uom'
  ];

  const result = await this.erpNextClient.getList(
    'Bin',
    { filters, fields, limit: query.limit || 100, order_by: 'item_code asc' },
    erpSid
  );

  return result;
}

// ─────────────────────────────────────────────────────────────────────────────
// BALANCE EXACTO POR ITEM + BODEGA
// ─────────────────────────────────────────────────────────────────────────────

async getStockBalance(query: StockBalanceQuery, sid?: string) {
  const erpSid = sid || await this.getERPNextSid();

  const result = await this.erpNextClient.callMethod(
    'erpnext.stock.utils.get_stock_balance',
    {
      item_code: query.item_code,
      warehouse: query.warehouse,
      ...(query.posting_date && { posting_date: query.posting_date }),
      ...(query.posting_time && { posting_time: query.posting_time }),
    },
    erpSid
  );

  return { balance: result.message, item_code: query.item_code, warehouse: query.warehouse };
}

// ─────────────────────────────────────────────────────────────────────────────
// HISTORIAL COMPLETO DE MOVIMIENTOS (STOCK LEDGER ENTRY)
// ─────────────────────────────────────────────────────────────────────────────

async getMovementHistory(query: StockMovementHistory, sid?: string) {
  const erpSid = sid || await this.getERPNextSid();

  const filters: any[] = [['is_cancelled', '=', 0]]; // siempre excluir cancelados
  if (query.item_code) filters.push(['item_code', '=', query.item_code]);
  if (query.warehouse) filters.push(['warehouse', '=', query.warehouse]);
  if (query.batch_no) filters.push(['batch_no', '=', query.batch_no]);
  if (query.voucher_no) filters.push(['voucher_no', '=', query.voucher_no]);
  if (query.date_from) filters.push(['posting_date', '>=', query.date_from]);
  if (query.date_to) filters.push(['posting_date', '<=', query.date_to]);
  if (query.only_entries) filters.push(['actual_qty', '>', '0']);
  if (query.only_exits) filters.push(['actual_qty', '<', '0']);

  // Campos COMPLETOS para traza total
  const fields = [
    'name', 'owner', 'creation',
    'item_code', 'warehouse', 'company', 'stock_uom',
    'posting_date', 'posting_time', 'posting_datetime',
    'actual_qty', 'qty_after_transaction',
    'incoming_rate', 'outgoing_rate', 'valuation_rate',
    'stock_value', 'stock_value_difference',
    'voucher_type', 'voucher_no', 'voucher_detail_no',
    'batch_no', 'is_adjustment_entry', 'is_cancelled'
  ];

  const result = await this.erpNextClient.getList(
    'Stock Ledger Entry',
    { filters, fields, limit: query.limit || 50, order_by: 'posting_datetime desc' },
    erpSid
  );

  // PASO 1: Enriquecer cada SLE con tipo y valores absolutos
  const enriched = await Promise.all(
    (result.data || []).map(async (entry: any) => {
      const isEntry = entry.actual_qty > 0;
      const rate = isEntry ? entry.incoming_rate : entry.outgoing_rate;

      // PASO 2: JOIN al voucher padre para obtener descripción
      const voucherDetail = await this.getVoucherDescription(
        entry.voucher_type,
        entry.voucher_no,
        erpSid
      );

      return {
        ...entry,
        movement_type: isEntry ? 'ENTRADA' : 'SALIDA',
        qty_display: Math.abs(entry.actual_qty),
        rate_used: rate,
        value_impact: entry.stock_value_difference, // +/- COP
        description: voucherDetail.description,
        voucher_metadata: voucherDetail.metadata,
      };
    })
  );

  // PASO 3: Agrupar transferencias (mismo voucher_no con qty +/-)
  const groupedTransfers = this.groupTransfers(enriched);

  return { data: groupedTransfers, total: groupedTransfers.length };
}

// Helper: JOIN al voucher padre
private async getVoucherDescription(
  voucherType: string,
  voucherNo: string,
  sid: string
): Promise<{ description: string; metadata: any }> {
  try {
    const doctype = voucherType; // ej: "Stock Entry", "Purchase Receipt"
    const voucher = await this.erpNextClient.getDoc(doctype, voucherNo, sid);

    if (voucherType === 'Stock Entry') {
      return {
        description: voucher.remarks
          || `${voucher.stock_entry_type}${voucher.workflow_state ? ` - ${voucher.workflow_state}` : ''}`,
        metadata: {
          stock_entry_type: voucher.stock_entry_type,
          purpose: voucher.purpose,
          workflow_state: voucher.workflow_state,
          alistador_name: voucher.alistador_name,
          revisor_name: voucher.revisor_name,
          vendedor_name: voucher.vendedor_name,
          module_name: voucher.module_name,
        }
      };
    }
    if (voucherType === 'Purchase Receipt') {
      return {
        description: voucher.remarks || `Recepción de ${voucher.supplier_name || voucher.supplier}`,
        metadata: { supplier: voucher.supplier, supplier_name: voucher.supplier_name }
      };
    }
    if (voucherType === 'Delivery Note' || voucherType === 'Sales Invoice' || voucherType === 'POS Invoice') {
      return {
        description: voucher.remarks || `Venta a ${voucher.customer_name || voucher.customer}`,
        metadata: { customer: voucher.customer, customer_name: voucher.customer_name }
      };
    }
    return { description: voucherType, metadata: {} };
  } catch (err) {
    return { description: `${voucherType} ${voucherNo}`, metadata: {} };
  }
}

// Helper: Agrupar transferencias (pareja origen/destino)
private groupTransfers(movements: any[]): any[] {
  const grouped = new Map<string, any[]>();
  for (const m of movements) {
    const key = m.voucher_no;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(m);
  }

  const result: any[] = [];
  for (const [voucher_no, entries] of grouped) {
    if (entries.length === 2 && entries[0].actual_qty === -entries[1].actual_qty) {
      // Par origen/destino: consolidar en un solo registro
      const out = entries.find(e => e.actual_qty < 0);
      const inn = entries.find(e => e.actual_qty > 0);
      result.push({
        ...inn,
        movement_type: 'TRANSFERENCIA',
        from_warehouse: out.warehouse,
        to_warehouse: inn.warehouse,
        warehouse: `${out.warehouse} → ${inn.warehouse}`,
        qty_display: Math.abs(inn.actual_qty),
      });
    } else {
      result.push(...entries);
    }
  }
  return result.sort((a, b) =>
    new Date(b.posting_datetime).getTime() - new Date(a.posting_datetime).getTime()
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// LOTES — Listar y Detalle
// ─────────────────────────────────────────────────────────────────────────────

async getBatches(query: BatchQuery, sid?: string) {
  const erpSid = sid || await this.getERPNextSid();

  const filters: any[] = [];
  if (query.item_code) filters.push(['item', '=', query.item_code]);
  if (query.only_active !== false) filters.push(['batch_qty', '>', '0']);

  const fields = [
    'name', 'item', 'item_name', 'batch_qty', 'stock_uom',
    'manufacturing_date', 'expiry_date', 'reference_doctype', 'reference_name'
  ];

  return await this.erpNextClient.getList(
    'Batch',
    { filters, fields, limit: 100, order_by: 'expiry_date asc' },
    erpSid
  );
}

async getBatchFefo(item_code: string, warehouse: string, sid?: string) {
  const erpSid = sid || await this.getERPNextSid();

  // 1. Obtener lotes con qty (campos: batch_no, warehouse, qty) — SIN expiry_date
  const result = await this.erpNextClient.callMethod(
    'erpnext.stock.doctype.batch.batch.get_batch_qty',
    { item_code, warehouse },
    erpSid
  );

  const rawBatches = result.message || [];

  // 2. Enriquecer cada lote con expiry_date (JOIN a /api/resource/Batch/{batch_no})
  const enrichedBatches = await Promise.all(
    rawBatches.map(async (b: any) => {
      try {
        const batchDoc = await this.erpNextClient.getDoc('Batch', b.batch_no, erpSid);
        return {
          batch_no: b.batch_no,
          warehouse: b.warehouse,
          qty: b.qty,
          expiry_date: batchDoc.expiry_date,
          manufacturing_date: batchDoc.manufacturing_date,
        };
      } catch {
        return { ...b, expiry_date: null, manufacturing_date: null };
      }
    })
  );

  // 3. Ordenar FEFO (expiry_date ascendente, nulls al final)
  const sorted = enrichedBatches.sort((a, b) => {
    if (!a.expiry_date) return 1;
    if (!b.expiry_date) return -1;
    return new Date(a.expiry_date).getTime() - new Date(b.expiry_date).getTime();
  });

  return { data: sorted, fefo_first: sorted[0] || null };
}
```

---

### 3. Inventory Controller — Endpoints a Agregar

**En `inventory.controller.ts` agregar:**

```typescript
// Stock en tiempo real
@Get('stock/current')
@UseGuards(JwtAuthGuard)
async getCurrentStock(@Query() query: StockQuery, @Req() req: any) {
  return this.inventoryService.getCurrentStock(query, req.user?.erpnextSid);
}

// Balance exacto
@Get('stock/balance')
@UseGuards(JwtAuthGuard)
async getStockBalance(@Query() query: StockBalanceQuery, @Req() req: any) {
  return this.inventoryService.getStockBalance(query, req.user?.erpnextSid);
}

// Historial de movimientos
@Get('stock/movements')
@UseGuards(JwtAuthGuard)
async getMovementHistory(@Query() query: StockMovementHistory, @Req() req: any) {
  return this.inventoryService.getMovementHistory(query, req.user?.erpnextSid);
}

// Lotes
@Get('batches')
@UseGuards(JwtAuthGuard)
async getBatches(@Query() query: BatchQuery, @Req() req: any) {
  return this.inventoryService.getBatches(query, req.user?.erpnextSid);
}

// Lotes FEFO
@Get('batches/fefo')
@UseGuards(JwtAuthGuard)
async getBatchFefo(
  @Query('item_code') item_code: string,
  @Query('warehouse') warehouse: string,
  @Req() req: any
) {
  return this.inventoryService.getBatchFefo(item_code, warehouse, req.user?.erpnextSid);
}
```

**Endpoints BFF resultantes:**
```
GET  /inventory/stock/current             → Stock actual (Bin)
GET  /inventory/stock/balance             → Balance exacto item+bodega
GET  /inventory/stock/movements           → Historial movimientos (SLE)
GET  /inventory/batches                   → Listar lotes
GET  /inventory/batches/fefo              → Lotes ordenados FEFO
POST /inventory/stock-entries             → Crear movimiento (ya existe)
PUT  /inventory/stock-entries/:id         → Actualizar / Submit
DELETE /inventory/stock-entries/:id       → Borrar borrador
```

---

## 🖥️ IMPLEMENTACIÓN FRONTEND (Next.js)

### Estructura de Archivos

```
frontend/src/features/inventario/
├── types/
│   └── inventory.types.ts           (MODIFICAR — agregar tipos)
├── services/
│   └── inventory-realtime.service.ts (NUEVO)
├── hooks/
│   ├── useCurrentStock.ts           (NUEVO)
│   ├── useMovementHistory.ts        (NUEVO)
│   └── useBatches.ts                (NUEVO)
└── components/
    ├── StockCurrentTable.tsx        (NUEVO)
    ├── MovementHistoryTable.tsx     (NUEVO)
    ├── BatchDetailCard.tsx          (NUEVO)
    └── StockBalanceWidget.tsx       (NUEVO)

frontend/src/app/dashboard/inventario/
├── page.tsx                                    (menú de módulos — ya existe)
├── stock/
│   ├── page.tsx                                (NUEVO - listado Bin + botón "Ver")
│   └── [itemCode]/
│       └── [warehouse]/
│           └── page.tsx                        (NUEVO - DETALLE 360° del item)
├── historial/
│   └── page.tsx                                (NUEVO - historial global con filtros)
├── movimientos/ ...                            (existente - Stock Entry CRUD)
└── lotes-pt/ ...                               (existente)
```

**🎯 UX Key Decision:** La página `/stock/[itemCode]/[warehouse]` es el **hub 360°** — un usuario elige un item en la lista de stock, hace clic en **Ver**, y obtiene TODO en una sola página:
- Widgets de stock (actual, reservado, proyectado, valor)
- Gráfico de evolución histórica (qty_after_transaction a través del tiempo)
- Tabla de movimientos filtrada por ese item+bodega (entradas, salidas, transferencias, traza por voucher)
- Lista de lotes disponibles ordenados FEFO con fechas de vencimiento

---

### 1. TypeScript Types

**Agregar en `inventory.types.ts`:**

```typescript
// ─── BIN — Stock Actual ───────────────────────────────────────────────────────
export interface BinStock {
  name: string;
  item_code: string;
  warehouse: string;
  actual_qty: number;
  reserved_qty: number;
  ordered_qty: number;
  projected_qty: number;
  stock_value: number;
  valuation_rate: number;
  stock_uom: string;
}

// ─── Stock Ledger Entry — Historial COMPLETO ─────────────────────────────────
export interface StockMovement {
  // Identidad
  name: string;
  owner: string;              // usuario que hizo el movimiento
  creation: string;           // timestamp ISO exacto
  // Item + bodega
  item_code: string;
  warehouse: string;
  company: string;
  stock_uom: string;
  // Fechas
  posting_date: string;
  posting_time: string;
  posting_datetime: string;   // combinado ISO
  // Cantidades
  actual_qty: number;
  qty_after_transaction: number;
  // Costos
  incoming_rate: number;
  outgoing_rate: number;
  valuation_rate: number;
  stock_value: number;
  stock_value_difference: number;  // impacto COP +/-
  // Voucher causante
  voucher_type: string;
  voucher_no: string;
  voucher_detail_no: string;
  // Lote
  batch_no: string | null;
  // Flags
  is_adjustment_entry: 0 | 1;
  is_cancelled: 0 | 1;
  // ─── Enriquecido por BFF ───
  movement_type: 'ENTRADA' | 'SALIDA' | 'TRANSFERENCIA';
  qty_display: number;
  rate_used: number;
  value_impact: number;
  description: string;        // del voucher padre (JOIN)
  voucher_metadata: {
    stock_entry_type?: string;
    purpose?: string;
    workflow_state?: string;
    alistador_name?: string;
    revisor_name?: string;
    vendedor_name?: string;
    module_name?: string;
    supplier?: string;
    supplier_name?: string;
    customer?: string;
    customer_name?: string;
  };
  // Solo para transferencias agrupadas
  from_warehouse?: string;
  to_warehouse?: string;
}

// ─── Batch — Lote ────────────────────────────────────────────────────────────
export interface BatchDetail {
  name: string;
  item: string;
  item_name: string;
  batch_qty: number;
  stock_uom: string;
  manufacturing_date: string;
  expiry_date: string;
  reference_doctype: string;
  reference_name: string;
}

// ─── Stock Balance ────────────────────────────────────────────────────────────
export interface StockBalance {
  balance: number;
  item_code: string;
  warehouse: string;
}

// ─── Filters ─────────────────────────────────────────────────────────────────
export interface StockCurrentFilters {
  item_code?: string;
  warehouse?: string;
  only_positive?: boolean;
  limit?: number;
}

export interface MovementHistoryFilters {
  item_code?: string;
  warehouse?: string;
  batch_no?: string;
  voucher_no?: string;
  date_from?: string;
  date_to?: string;
  only_entries?: boolean;
  only_exits?: boolean;
  limit?: number;
}

export interface BatchFilters {
  item_code?: string;
  warehouse?: string;
  only_active?: boolean;
}
```

---

### 2. Service Frontend

**`inventory-realtime.service.ts`**

```typescript
import apiClient from '@/lib/api/client';

const BASE = '/inventory';

export const inventoryRealtimeService = {

  // Stock actual (Bin)
  getCurrentStock: async (filters: StockCurrentFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.item_code) params.append('item_code', filters.item_code);
    if (filters.warehouse) params.append('warehouse', filters.warehouse);
    if (filters.only_positive !== undefined)
      params.append('only_positive', String(filters.only_positive));
    if (filters.limit) params.append('limit', String(filters.limit));

    const res = await apiClient.get(`${BASE}/stock/current?${params}`);
    return res.data as BinStock[];
  },

  // Balance exacto
  getStockBalance: async (item_code: string, warehouse: string) => {
    const res = await apiClient.get(
      `${BASE}/stock/balance?item_code=${item_code}&warehouse=${encodeURIComponent(warehouse)}`
    );
    return res.data as StockBalance;
  },

  // Historial movimientos
  getMovementHistory: async (filters: MovementHistoryFilters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined) params.append(k, String(v));
    });
    const res = await apiClient.get(`${BASE}/stock/movements?${params}`);
    return res.data as { data: StockMovement[]; total: number };
  },

  // Lotes
  getBatches: async (filters: BatchFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.item_code) params.append('item_code', filters.item_code);
    if (filters.warehouse) params.append('warehouse', filters.warehouse);
    if (filters.only_active !== undefined)
      params.append('only_active', String(filters.only_active));
    const res = await apiClient.get(`${BASE}/batches?${params}`);
    return res.data as BatchDetail[];
  },

  // FEFO
  getBatchFefo: async (item_code: string, warehouse: string) => {
    const res = await apiClient.get(
      `${BASE}/batches/fefo?item_code=${item_code}&warehouse=${encodeURIComponent(warehouse)}`
    );
    return res.data as { data: any[]; fefo_first: any };
  },
};
```

---

### 3. React Query Hooks

```typescript
// useCurrentStock.ts
import { useQuery } from '@tanstack/react-query';
import { inventoryRealtimeService } from '../services/inventory-realtime.service';

export const useCurrentStock = (filters: StockCurrentFilters = {}) =>
  useQuery({
    queryKey: ['inventory', 'current-stock', filters],
    queryFn: () => inventoryRealtimeService.getCurrentStock(filters),
    staleTime: 2 * 60 * 1000, // 2 minutos
    refetchInterval: 5 * 60 * 1000, // auto-refresh cada 5 min
  });

// useMovementHistory.ts
export const useMovementHistory = (filters: MovementHistoryFilters = {}) =>
  useQuery({
    queryKey: ['inventory', 'movements', filters],
    queryFn: () => inventoryRealtimeService.getMovementHistory(filters),
    staleTime: 1 * 60 * 1000,
  });

// useBatches.ts
export const useBatches = (filters: BatchFilters = {}) =>
  useQuery({
    queryKey: ['inventory', 'batches', filters],
    queryFn: () => inventoryRealtimeService.getBatches(filters),
    staleTime: 5 * 60 * 1000,
  });
```

---

### 4. Componentes UI Principales

#### `StockCurrentTable.tsx`
```tsx
'use client';
import { useCurrentStock } from '../hooks/useCurrentStock';
import { Badge } from '@/components/ui/badge';
import { formatNumber } from '@/lib/utils';

export function StockCurrentTable({ filters = {} }) {
  const { data = [], isLoading } = useCurrentStock(filters);

  if (isLoading) return <StockCurrentTableSkeleton />;

  return (
    <div className="rounded-md border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50">
          <tr>
            <th className="p-3 text-left">Producto</th>
            <th className="p-3 text-left">Bodega</th>
            <th className="p-3 text-right">Stock Actual</th>
            <th className="p-3 text-right">Reservado</th>
            <th className="p-3 text-right">Proyectado</th>
            <th className="p-3 text-right">Valor COP</th>
            <th className="p-3 text-right">Costo Unit.</th>
            <th className="p-3 text-center">UOM</th>
          </tr>
        </thead>
        <tbody>
          {data.map((bin) => (
            <tr key={bin.name} className="border-t hover:bg-muted/30">
              <td className="p-3 font-medium">{bin.item_code}</td>
              <td className="p-3 text-muted-foreground">{bin.warehouse}</td>
              <td className="p-3 text-right font-bold text-green-700">
                {formatNumber(bin.actual_qty)}
              </td>
              <td className="p-3 text-right text-orange-600">
                {formatNumber(bin.reserved_qty)}
              </td>
              <td className="p-3 text-right text-blue-600">
                {formatNumber(bin.projected_qty)}
              </td>
              <td className="p-3 text-right">
                ${formatNumber(bin.stock_value, { maximumFractionDigits: 0 })}
              </td>
              <td className="p-3 text-right text-muted-foreground">
                ${formatNumber(bin.valuation_rate)}
              </td>
              <td className="p-3 text-center">
                <Badge variant="outline">{bin.stock_uom}</Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

#### `MovementHistoryTable.tsx`
```tsx
'use client';
import { useMovementHistory } from '../hooks/useMovementHistory';
import { Badge } from '@/components/ui/badge';
import { ArrowUpCircle, ArrowDownCircle } from 'lucide-react';

export function MovementHistoryTable({ filters = {} }) {
  const { data, isLoading } = useMovementHistory(filters);
  const movements = data?.data || [];

  if (isLoading) return <MovementHistoryTableSkeleton />;

  return (
    <div className="rounded-md border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50">
          <tr>
            <th className="p-3 text-left">Tipo</th>
            <th className="p-3 text-left">Fecha/Hora</th>
            <th className="p-3 text-left">Usuario</th>
            <th className="p-3 text-left">Producto</th>
            <th className="p-3 text-left">Bodega</th>
            <th className="p-3 text-right">Cantidad</th>
            <th className="p-3 text-right">Saldo Post.</th>
            <th className="p-3 text-right">Impacto COP</th>
            <th className="p-3 text-left">Documento</th>
            <th className="p-3 text-left">Descripción</th>
            <th className="p-3 text-left">Lote</th>
          </tr>
        </thead>
        <tbody>
          {movements.map((m, i) => {
            const isEntry = m.movement_type === 'ENTRADA';
            const isTransfer = m.movement_type === 'TRANSFERENCIA';
            return (
            <tr key={i} className="border-t hover:bg-muted/30">
              <td className="p-3">
                {isEntry && (
                  <span className="flex items-center gap-1 text-green-600 font-medium">
                    <ArrowUpCircle className="h-4 w-4" /> ENTRADA
                  </span>
                )}
                {m.movement_type === 'SALIDA' && (
                  <span className="flex items-center gap-1 text-red-600 font-medium">
                    <ArrowDownCircle className="h-4 w-4" /> SALIDA
                  </span>
                )}
                {isTransfer && (
                  <span className="flex items-center gap-1 text-blue-600 font-medium">
                    <ArrowRightLeft className="h-4 w-4" /> TRANSFER
                  </span>
                )}
              </td>
              <td className="p-3 text-xs text-muted-foreground whitespace-nowrap">
                <div>{m.posting_date}</div>
                <div className="text-[10px]">{m.posting_time?.substring(0, 8)}</div>
              </td>
              <td className="p-3 text-xs text-muted-foreground">{m.owner}</td>
              <td className="p-3 font-medium">{m.item_code}</td>
              <td className="p-3 text-muted-foreground text-xs">
                {isTransfer
                  ? <span><b>{m.from_warehouse}</b> → <b>{m.to_warehouse}</b></span>
                  : m.warehouse}
              </td>
              <td className={`p-3 text-right font-bold ${isEntry ? 'text-green-700' : isTransfer ? 'text-blue-700' : 'text-red-700'}`}>
                {isEntry ? '+' : isTransfer ? '↔' : '-'}{m.qty_display} {m.stock_uom}
              </td>
              <td className="p-3 text-right text-blue-700 font-medium">
                {m.qty_after_transaction} {m.stock_uom}
              </td>
              <td className={`p-3 text-right font-mono text-xs ${m.value_impact >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {m.value_impact >= 0 ? '+' : ''}${formatNumber(m.value_impact, { maximumFractionDigits: 0 })}
              </td>
              <td className="p-3">
                <div className="flex flex-col">
                  <Badge variant="secondary" className="w-fit text-xs">{m.voucher_type}</Badge>
                  <span className="text-xs text-muted-foreground mt-0.5">{m.voucher_no}</span>
                </div>
              </td>
              <td className="p-3 text-xs">
                <div className="max-w-[220px]">
                  <p className="truncate font-medium">{m.description}</p>
                  {m.voucher_metadata?.workflow_state && (
                    <Badge variant="outline" className="text-[10px] mt-0.5">
                      {m.voucher_metadata.workflow_state}
                    </Badge>
                  )}
                </div>
              </td>
              <td className="p-3">
                {m.batch_no
                  ? <Badge variant="outline">{m.batch_no}</Badge>
                  : <span className="text-muted-foreground">—</span>}
              </td>
            </tr>
          );
          })}
        </tbody>
      </table>
    </div>
  );
}
```

---

### 5. Páginas Next.js

**🎯 Flujo de navegación principal:**

```
/dashboard/inventario              (menú de módulos)
   │
   ├── /stock                      (listado Bin con botón "Ver" por fila)
   │     │
   │     └─ Click "Ver" →  /stock/[itemCode]/[warehouse]  (DETALLE 360°)
   │                          ├─ Widgets stock (actual/reservado/proyectado/valor)
   │                          ├─ Gráfico de evolución (Recharts)
   │                          ├─ Tabla historial del item
   │                          └─ Lista lotes FEFO
   │
   └── /historial                   (historial global con filtros libres - SEPARADO)
```

#### `/dashboard/inventario/stock/page.tsx` — Listado de Stock con botón Ver
```tsx
'use client';
import { useState } from 'react';
import { StockCurrentTable } from '@/features/inventario/components/StockCurrentTable';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { PageContainer } from '@/components/layout/page-container';

export default function InventarioPage() {
  const [itemFilter, setItemFilter] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');

  return (
    <PageContainer>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Stock Actual</h1>
          <p className="text-muted-foreground">Inventario en tiempo real por bodega</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex gap-4 mb-4">
        <Input
          placeholder="Buscar por producto (ALM-001...)"
          value={itemFilter}
          onChange={(e) => setItemFilter(e.target.value)}
          className="max-w-xs"
        />
        <Input
          placeholder="Filtrar por bodega..."
          value={warehouseFilter}
          onChange={(e) => setWarehouseFilter(e.target.value)}
          className="max-w-xs"
        />
      </div>

      <StockCurrentTable
        filters={{
          item_code: itemFilter || undefined,
          warehouse: warehouseFilter || undefined,
          only_positive: true,
        }}
      />
    </PageContainer>
  );
}
```

**Modificación a `StockCurrentTable.tsx`:** Agregar columna "Acciones" con botón **Ver** que navega a `/dashboard/inventario/stock/${item_code}/${encodeURIComponent(warehouse)}`.

```tsx
import { Eye } from 'lucide-react';
import { useRouter } from 'next/navigation';
// ...dentro del <tr>:
<td className="p-3 text-center">
  <Button
    size="sm"
    variant="outline"
    onClick={() => router.push(
      `/dashboard/inventario/stock/${encodeURIComponent(bin.item_code)}/${encodeURIComponent(bin.warehouse)}`
    )}
  >
    <Eye className="h-4 w-4 mr-1" /> Ver
  </Button>
</td>
```

---

#### `/dashboard/inventario/stock/[itemCode]/[warehouse]/page.tsx` — **DETALLE 360°**

Página hub que recibe params dinámicos y muestra TODO del item en esa bodega:
- 🔢 **4 Widgets:** Stock Actual · Reservado · Por Recibir · Valor COP
- 📈 **Gráfico línea** (Recharts): evolución de `qty_after_transaction` en el tiempo
- 🏷️ **Lotes FEFO:** lista ordenada por `expiry_date` ascendente
- 📜 **Historial filtrado:** `MovementHistoryTable` filtrado por `item_code` + `warehouse`

```tsx
'use client';

import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useParams, useRouter } from 'next/navigation';
import { IconArrowLeft, IconPackage, IconCoin, IconClock, IconTrendingUp } from '@tabler/icons-react';
import { useCurrentStock, useMovementHistory, useBatchFefo } from '@/features/inventario/hooks/useRealtimeStock';
import { MovementHistoryTable } from '@/features/inventario/components/MovementHistoryTable';
import { StockEvolutionChart } from '@/features/inventario/components/StockEvolutionChart';
import { FefoBatchList } from '@/features/inventario/components/FefoBatchList';

const fmt = (n: number, max = 2) =>
  new Intl.NumberFormat('es-CO', { maximumFractionDigits: max }).format(n);

export default function StockDetail360Page() {
  const params = useParams<{ itemCode: string; warehouse: string }>();
  const router = useRouter();
  const itemCode = decodeURIComponent(params.itemCode);
  const warehouse = decodeURIComponent(params.warehouse);

  const { data: stockData } = useCurrentStock({ item_code: itemCode, warehouse });
  const { data: movementsData } = useMovementHistory({ item_code: itemCode, warehouse, limit: 200 });
  const { data: fefoData } = useBatchFefo(itemCode, warehouse);

  const bin = stockData?.data?.[0];
  const movements = movementsData?.data || [];
  const batches = fefoData?.data || [];

  return (
    <PageContainer scrollable>
      <div className="flex items-center gap-3 mb-6">
        <Button variant="ghost" size="sm" onClick={() => router.back()}>
          <IconArrowLeft className="h-4 w-4 mr-1" /> Volver
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{itemCode}</h1>
          <p className="text-muted-foreground text-sm">
            <Badge variant="outline">{warehouse}</Badge> · Traza 360°
          </p>
        </div>
      </div>

      {/* 4 WIDGETS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Widget icon={IconPackage} label="Stock Actual" value={`${fmt(bin?.actual_qty ?? 0)} ${bin?.stock_uom ?? ''}`} color="text-green-600" />
        <Widget icon={IconClock} label="Reservado" value={`${fmt(bin?.reserved_qty ?? 0)}`} color="text-orange-600" />
        <Widget icon={IconTrendingUp} label="Proyectado" value={`${fmt(bin?.projected_qty ?? 0)}`} color="text-blue-600" />
        <Widget icon={IconCoin} label="Valor COP" value={`$${fmt(bin?.stock_value ?? 0, 0)}`} color="text-purple-600" />
      </div>

      {/* GRÁFICO */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Evolución del Stock</CardTitle>
        </CardHeader>
        <CardContent>
          <StockEvolutionChart movements={movements} uom={bin?.stock_uom ?? ''} />
        </CardContent>
      </Card>

      {/* LOTES FEFO */}
      {batches.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Lotes Disponibles (FEFO)</CardTitle>
          </CardHeader>
          <CardContent>
            <FefoBatchList batches={batches} />
          </CardContent>
        </Card>
      )}

      {/* HISTORIAL COMPLETO */}
      <Card>
        <CardHeader>
          <CardTitle>Historial de Movimientos</CardTitle>
        </CardHeader>
        <CardContent>
          <MovementHistoryTable filters={{ item_code: itemCode, warehouse, limit: 200 }} />
        </CardContent>
      </Card>
    </PageContainer>
  );
}

function Widget({ icon: Icon, label, value, color }: any) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className={`text-2xl font-bold ${color}`}>{value}</p>
          </div>
          <Icon className={`h-8 w-8 ${color} opacity-60`} />
        </div>
      </CardContent>
    </Card>
  );
}
```

---

#### `/dashboard/inventario/historial/page.tsx` — Historial Global (se mantiene separado)

Página independiente para búsquedas cruzadas globales **sin elegir un item específico**. Útil para:
- Auditoría global por rango de fechas
- Búsqueda por documento (`voucher_no`) o lote
- Reportes consolidados

Usa `MovementHistoryTable` con todos los filtros libres (item, bodega, fecha, lote, voucher, entradas/salidas).

---

### 6. Componentes auxiliares para Detalle 360°

#### `StockEvolutionChart.tsx` — Gráfico de línea (Recharts)

```tsx
'use client';

import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import type { StockMovement } from '../types/realtime-stock.types';

export function StockEvolutionChart({
  movements,
  uom
}: {
  movements: StockMovement[];
  uom: string;
}) {
  // Construir serie temporal ASCENDENTE (más antiguo primero)
  const data = [...movements]
    .reverse()
    .map((m) => ({
      date: m.posting_date,
      datetime: m.posting_datetime,
      qty: m.qty_after_transaction,
      movement: m.movement_type,
    }));

  if (data.length === 0) {
    return <div className="text-muted-foreground text-center py-8">Sin datos históricos</div>;
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} label={{ value: uom, angle: -90, position: 'insideLeft' }} />
        <Tooltip
          formatter={(v: number) => [`${v} ${uom}`, 'Saldo']}
          labelFormatter={(l) => `Fecha: ${l}`}
        />
        <Line
          type="monotone"
          dataKey="qty"
          stroke="#2563eb"
          strokeWidth={2}
          dot={{ r: 3 }}
          activeDot={{ r: 6 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
```

#### `FefoBatchList.tsx` — Lista de lotes FEFO

```tsx
'use client';

import { Badge } from '@/components/ui/badge';
import { IconAlertTriangle } from '@tabler/icons-react';
import type { BatchFefo } from '../types/realtime-stock.types';

export function FefoBatchList({ batches }: { batches: BatchFefo[] }) {
  const today = new Date();
  const days = (d: string | null) =>
    d ? Math.ceil((new Date(d).getTime() - today.getTime()) / 86400000) : null;

  return (
    <div className="space-y-2">
      {batches.map((b, i) => {
        const d = days(b.expiry_date);
        const isUrgent = d !== null && d <= 30;
        const isFirst = i === 0;
        return (
          <div
            key={b.batch_no}
            className={`flex items-center justify-between p-3 rounded-md border ${
              isFirst ? 'bg-yellow-50 border-yellow-300' : 'bg-muted/20'
            }`}
          >
            <div className="flex items-center gap-3">
              {isFirst && <Badge className="bg-yellow-500">FEFO</Badge>}
              <div>
                <p className="font-medium">{b.batch_no}</p>
                <p className="text-xs text-muted-foreground">{b.warehouse}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-bold">{b.qty} unid.</p>
              {b.expiry_date && (
                <p className={`text-xs flex items-center gap-1 justify-end ${isUrgent ? 'text-red-600' : 'text-muted-foreground'}`}>
                  {isUrgent && <IconAlertTriangle className="h-3 w-3" />}
                  Vence: {b.expiry_date} {d !== null && `(${d}d)`}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
```

---

#### `/dashboard/inventario/historial/page.tsx` — Historial Global (snippet)

Copia literal de la implementación actual: `MovementHistoryTable` + filtros completos + reset. Se mantiene **independiente del detalle 360°** para auditorías globales.

---

## 📊 DATOS REALES DEL SISTEMA (Referencia)

### Stock actual validado (2026-04-23):
```
item_code              warehouse                  actual_qty   stock_value   uom
ALM-001                Rack A1 - MC               150.0        1,250,000     Kg
ARA-002                Bodega PT Principal - MC     7.0            35,000     Kg
ARA-002                Sucursales - MC              2.0            10,000     Kg
manis                  Bodega MP Principal - MC     1.0               500     Nos.
MP-uvas-pasas--kilos   Bodega MP Principal - MC     1.0                 1     Nos.
MP-mixtura-x-2-kilos   Bodega MP Principal - MC    10.0            50,000     Nos.
MP-platano-dulce       Bodega PT Principal - MC     2.0                 0     Nos.
```

### Lotes activos validados:
```
batch_id          item      qty     expiry_date   origen
3BB7676           ALM-001   75.0    2026-10-07    MAT-PRE-2026-00003
0F21656           ALM-001   25.0    2027-04-08    MAT-PRE-2026-00001
BATCH-ALM-002     ALM-001   100.0   2026-12-31    (manual)
```

### Bodegas configuradas:
```
Rack A1 - MC
Bodega MP Principal - MC
Bodega PT Principal - MC
Sucursales - MC
Bodega WIP - MC
Todos los almacenes - MC
```

---

## ✅ CHECKLIST DE IMPLEMENTACIÓN

### BFF (NestJS):
- [ ] Agregar `stock-query.dto.ts` con schemas Zod
- [ ] Agregar método `getCurrentStock()` en `inventory.service.ts`
- [ ] Agregar método `getStockBalance()` en `inventory.service.ts`
- [ ] Agregar método `getMovementHistory()` en `inventory.service.ts`
- [ ] Agregar método `getBatches()` en `inventory.service.ts`
- [ ] Agregar método `getBatchFefo()` en `inventory.service.ts`
- [ ] Agregar endpoints en `inventory.controller.ts`
- [ ] Compilar BFF: `npm run build` en `c:\ERP\bff`
- [ ] Reiniciar BFF

### Frontend (Next.js):
- [ ] Tipos: `types/realtime-stock.types.ts` (BinStock, StockMovement, BatchFefo, filtros)
- [ ] Service: `services/realtime-stock.service.ts` (consume BFF con Bearer token)
- [ ] Hooks: `hooks/useRealtimeStock.ts` (useCurrentStock, useMovementHistory, useStockBalance, useBatchFefo)
- [ ] Componentes base: `StockCurrentTable.tsx` (con botón **Ver** → detalle), `MovementHistoryTable.tsx`
- [ ] Componentes 360°: `StockEvolutionChart.tsx` (Recharts), `FefoBatchList.tsx`
- [ ] Página listado: `/dashboard/inventario/stock/page.tsx`
- [ ] **Página detalle 360°: `/dashboard/inventario/stock/[itemCode]/[warehouse]/page.tsx`** ⭐
- [ ] Página historial global: `/dashboard/inventario/historial/page.tsx` (independiente)
- [ ] Menú `/dashboard/inventario/page.tsx`: cards Stock + Historial + Movimientos + Lotes
- [ ] `nav-config.ts`: sub-items bajo "Inventario"
- [ ] Instalar `recharts` si no existe
- [ ] Compilar Frontend: `npm run build` en `c:\ERP\frontend`

---

## 🔒 REGLAS NO NEGOCIABLES

1. **Arquitectura:** Frontend → BFF (3000) → ERPNext (8000). Nunca directo.
2. **Auth BFF:** Todos los endpoints requieren `Authorization: Bearer <JWT>`
3. **Auth ERPNext:** El BFF usa sesión interna con `getERPNextSid()`
4. **Submit es irreversible:** Una vez `docstatus=1`, solo se puede cancelar (`docstatus=2`)
5. **Delete:** Solo en `docstatus=0` (borradores)
6. **Leer PROJECT_CONTEXT.md antes de cualquier cambio**

---

*Generado: 2026-04-23*  
*Validado contra ERPNext real (HTTP 200 OK en todos los endpoints)*  
*Base URL ERPNext: http://localhost:8000*  
*Empresa: manis castle*
