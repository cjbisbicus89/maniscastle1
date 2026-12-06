# PROMPT: GUIDED FLOW - FLUJO VINCULADO DE COMPRAS

## CONTEXTO OBLIGATORIO
Leer PROJECT_CONTEXT.md antes de comenzar.

**Arquitectura:**
```
Frontend (3001) → BFF NestJS (3000) → ERPNext (8000)
```

**BFF actual:** Tiene un `ResourceController` genérico en `/api/resource/:doctype/:id`  
que usa `ResourceService` → `ErpNextClientService`.  
No existe módulo dedicado de compras en el BFF.

**Cliente correcto para inyectar en el nuevo módulo:**  
`ErpNextClientService` (ubicado en `src/modules/users/erpnext/erpnext-client.service.ts`)  
Este servicio mantiene la sesión ERPNext automáticamente con `ensureSession()`.  
Métodos disponibles: `.get(doctype, id)`, `.insert(doctype, data)`, `.update(...)`, `.delete(...)`  
⚠️ NO inyectar `ResourceService` — solo `ErpNextClientService` directamente.

---

## OBJETIVO
Implementar el "Guided Flow": cada paso del proceso de compras puede iniciarse
desde el documento anterior, pre-llenando el formulario y estableciendo los campos
de vinculación correctos en ERPNext.

**Flujo completo (según diagrama-proceso1.md):**
```
[PO]  → crear PR vinculado         (items[].purchase_order = PUR-ORD-XXXX)
[PR]  → crear QI vinculada         (reference_type + reference_name)
[QI]  → crear Batch                (solo si status='Accepted', item del QI)
[Batch] → crear Stock Entry        (batch_no del Batch)
```

⚠️ CORRECCIÓN CRÍTICA: El Batch se crea DESPUÉS de la QI aprobada,
NO desde el PR. Esto respeta el proceso del diagrama:
Calidad primero → si aprueba → se crea el Lote.

---

## FASE 1 — BFF (NestJS)

### Qué crear
Nuevo módulo `purchases` en `c:\ERP\bff\src\modules\purchases\` con:

```
purchases/
  purchases.module.ts
  purchases.controller.ts
  purchases.service.ts
  dto/
    purchase-receipt-from-order.dto.ts
    quality-inspection-from-receipt.dto.ts
    batch-from-receipt.dto.ts
    stock-entry-from-batch.dto.ts
```

### Endpoints a implementar (4 nuevos GET)

#### 1. Pre-llenar Purchase Receipt desde Purchase Order
```
GET /purchases/orders/:id/prepare-receipt
Authorization: Bearer <JWT>
```
**Lógica interna:**
1. Fetch PO desde ERPNext: `GET /api/resource/Purchase Order/:id`
2. Validar que `docstatus = 1` (solo POs enviadas pueden recibirse)
3. Transformar y retornar:

```typescript
// Response shape:
{
  success: true,
  data: {
    supplier: po.supplier,
    supplier_name: po.supplier_name,
    posting_date: new Date().toISOString().split('T')[0], // hoy
    company: po.company,
    items: po.items.map(item => ({
      item_code: item.item_code,
      item_name: item.item_name,
      qty: item.qty - (item.received_qty || 0), // cantidad pendiente
      warehouse: item.warehouse,
      uom: item.uom,
      purchase_order: po.name,           // ← campo de vinculación crítico
      purchase_order_item: item.name,    // ← referencia a la línea del PO
    })),
    _source_id: po.name,
    _source_type: 'Purchase Order',
  }
}
```

**Errores a manejar:**
- PO no encontrada → 404
- PO no enviada (docstatus != 1) → 400 `"La orden de compra debe estar enviada para crear una recepción"`
- PO ya recibida al 100% (per_received >= 100) → 400 `"Esta orden ya fue recibida completamente"`

---

#### 2. Pre-llenar Quality Inspection desde Purchase Receipt
```
GET /purchases/receipts/:id/prepare-quality-inspection
Authorization: Bearer <JWT>
```
**Lógica interna:**
1. Fetch PR desde ERPNext: `GET /api/resource/Purchase Receipt/:id`
2. Validar que `docstatus = 1`
3. Retornar (por cada ítem del PR, o el primero si tiene varios):

```typescript
{
  success: true,
  data: {
    inspection_type: 'Incoming',
    reference_type: 'Purchase Receipt',  // ← vinculación crítica
    reference_name: pr.name,             // ← vinculación crítica
    item_code: pr.items[0].item_code,
    item_name: pr.items[0].item_name,
    report_date: new Date().toISOString().split('T')[0],
    inspected_by: 'Administrator',
    sample_size: 1,
    _source_id: pr.name,
    _source_type: 'Purchase Receipt',
  }
}
```

**Errores:**
- PR no encontrada → 404
- PR no enviada → 400 `"La recepción debe estar enviada para crear inspección de calidad"`

---

#### 3. Pre-llenar Batch desde Quality Inspection
```
GET /purchases/quality-inspections/:id/prepare-batch
Authorization: Bearer <JWT>
```
**Lógica interna:**
1. Fetch QI desde ERPNext: `GET /api/resource/Quality Inspection/:id`
2. Validar que `status = 'Accepted'` (solo QIs aprobadas generan Batch)
3. Retornar:

```typescript
{
  success: true,
  data: {
    item: qi.item_code,
    item_name: qi.item_name,
    manufacturing_date: qi.report_date,
    // batch_qty NO se incluye: es campo read-only en ERPNext,
    // se calcula automáticamente desde movimientos de stock
    _source_id: qi.name,
    _source_type: 'Quality Inspection',
    _suggested_batch_id: `${qi.item_code}-${qi.report_date.replace(/-/g,'')}`
  }
}
```

**Errores:**
- QI no encontrada → 404
- QI no aprobada → 400 `"Solo se puede crear un lote desde una inspección aprobada (Accepted)"`

---

#### 4. Pre-llenar Stock Entry desde Batch
```
GET /purchases/batches/:id/prepare-stock-entry
Authorization: Bearer <JWT>
```
**Lógica interna:**
1. Fetch Batch desde ERPNext: `GET /api/resource/Batch/:id`
2. Retornar:

```typescript
{
  success: true,
  data: {
    stock_entry_type: 'Material Receipt',
    purpose: 'Material Receipt',
    posting_date: new Date().toISOString().split('T')[0],
    company: 'manis castle',
    items: [{
      item_code: batch.item,
      qty: batch.batch_qty || 1,
      batch_no: batch.name,            // ← vinculación crítica
      t_warehouse: 'Bodega MP - MC',   // destino final
    }],
    _source_id: batch.name,
    _source_type: 'Batch',
  }
}
```

---

### purchases.module.ts
Registrar en `AppModule`. Inyectar `ErpNextClientService` (del módulo users).

```typescript
// purchases.module.ts
import { Module } from '@nestjs/common';
import { PurchasesController } from './purchases.controller';
import { PurchasesService } from './purchases.service';
import { ErpNextClientService } from '../users/erpnext/erpnext-client.service';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [ConfigModule],
  controllers: [PurchasesController],
  providers: [PurchasesService, ErpNextClientService],
})
export class PurchasesModule {}
```

Y en `app.module.ts` agregar: `import { PurchasesModule } from './modules/purchases/purchases.module';`  
y añadir `PurchasesModule` al array `imports: [...]`.

---

## FASE 2 — FRONTEND (Next.js)

### Parte A: Páginas de detalle con botones de acción contextual

#### Archivo: `c:\ERP\frontend\src\app\dashboard\compras\ordenes\detalle\[id]\page.tsx`
Agregar al final del detalle (después de la info del documento):

```tsx
{/* Botón solo visible si PO está enviada (docstatus=1) */}
{order.docstatus === 1 && (
  <div className="mt-6 flex gap-3">
    <Link href={`/dashboard/compras/recepciones/nueva?from_po=${order.name}`}>
      <Button>
        <IconTruck className="mr-2 h-4 w-4" />
        Crear Recepción desde esta OC
      </Button>
    </Link>
  </div>
)}
```

#### Archivo: `c:\ERP\frontend\src\app\dashboard\compras\recepciones\detalle\[id]\page.tsx`
```tsx
{/* Solo botón QI — el Lote se crea DESPUÉS de la QI, no aquí */}
{receipt.docstatus === 1 && (
  <div className="mt-6 flex gap-3">
    <Link href={`/dashboard/compras/calidad/nueva?from_pr=${receipt.name}`}>
      <Button variant="outline">
        <IconClipboardCheck className="mr-2 h-4 w-4" />
        Crear Inspección de Calidad
      </Button>
    </Link>
  </div>
)}
```

#### Archivo: `c:\ERP\frontend\src\app\dashboard\compras\calidad\detalle\[id]\page.tsx`
```tsx
{/* Botón Crear Lote SOLO si la inspección fue APROBADA */}
{inspection.status === 'Accepted' && (
  <div className="mt-6 flex gap-3">
    <Link href={`/dashboard/compras/lotes/nuevo?from_qi=${inspection.name}`}>
      <Button>
        <IconPackage className="mr-2 h-4 w-4" />
        Crear Lote (Calidad Aprobada)
      </Button>
    </Link>
  </div>
)}
```

#### Archivo: `c:\ERP\frontend\src\app\dashboard\compras\lotes\detalle\[id]\page.tsx`
```tsx
{batch.docstatus === 1 && (
  <div className="mt-6 flex gap-3">
    <Link href={`/dashboard/compras/movimientos/nuevo?from_batch=${batch.name}`}>
      <Button>
        <IconArrowRight className="mr-2 h-4 w-4" />
        Crear Movimiento de Inventario
      </Button>
    </Link>
  </div>
)}
```

---

### Parte B: Formularios con pre-población por query params

#### Patrón estándar para TODOS los formularios afectados:

⚠️ NO usar `fetch()` directo. El frontend ya tiene `purchaseManagementService`
que maneja auth y baseURL. Agregar los 4 nuevos métodos a ese servicio:

**Agregar en `c:\ERP\frontend\src\features\compras\services\purchase-management.service.ts`:**
```typescript
// Método 1: Pre-llenar PR desde PO
async preparePurchaseReceiptFromOrder(poId: string): Promise<ApiResponse<any>> {
  return this.apiRequest(`/purchases/orders/${poId}/prepare-receipt`);
}

// Método 2: Pre-llenar QI desde PR
async prepareQualityInspectionFromReceipt(prId: string): Promise<ApiResponse<any>> {
  return this.apiRequest(`/purchases/receipts/${prId}/prepare-quality-inspection`);
}

// Método 3: Pre-llenar Batch desde QI
async prepareBatchFromQualityInspection(qiId: string): Promise<ApiResponse<any>> {
  return this.apiRequest(`/purchases/quality-inspections/${qiId}/prepare-batch`);
}

// Método 4: Pre-llenar Stock Entry desde Batch
async prepareStockEntryFromBatch(batchId: string): Promise<ApiResponse<any>> {
  return this.apiRequest(`/purchases/batches/${batchId}/prepare-stock-entry`);
}
```

**Uso en el componente (ejemplo para recepciones/nueva):**
```tsx
'use client';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';

const searchParams = useSearchParams();
const fromPO = searchParams.get('from_po');
const fromPR = searchParams.get('from_pr');
const fromQI = searchParams.get('from_qi');     // en lotes/nuevo
const fromBatch = searchParams.get('from_batch'); // en movimientos/nuevo

const [loadingContext, setLoadingContext] = useState(false);

useEffect(() => {
  if (!fromPO) return;
  setLoadingContext(true);
  purchaseManagementService.preparePurchaseReceiptFromOrder(fromPO)
    .then(res => {
      if (res.success && res.data) {
        setFormData(prev => ({ ...prev, ...res.data }));
      }
    })
    .catch(err => setError(err.message))
    .finally(() => setLoadingContext(false));
}, [fromPO]);
```

#### Archivos a modificar:
1. `recepciones/nueva/page.tsx` → detecta `?from_po=` → llama a `/purchases/orders/:id/prepare-receipt`
2. `calidad/nueva/page.tsx` → detecta `?from_pr=` → llama a `/purchases/receipts/:id/prepare-quality-inspection`
3. `lotes/nuevo/page.tsx` → detecta `?from_qi=` → llama a `/purchases/quality-inspections/:id/prepare-batch`
4. `movimientos/nuevo/page.tsx` → detecta `?from_batch=` → llama a `/purchases/batches/:id/prepare-stock-entry`

#### UX importante en los formularios:
- Mostrar banner cuando viene pre-llenado:
```tsx
{fromPO && (
  <Alert className="mb-4">
    <IconLink className="h-4 w-4" />
    <AlertDescription>
      Pre-llenado desde Orden de Compra <strong>{fromPO}</strong>
    </AlertDescription>
  </Alert>
)}
```
- Los campos pre-llenados deben ser **editables** (no readonly), el usuario puede ajustar cantidades

---

## REGLAS DE IMPLEMENTACIÓN

1. **BFF primero, Frontend segundo** — no implementar frontend sin el BFF listo
2. **No modificar ResourceController ni ResourceService** — crear módulo nuevo separado
3. **Registrar PurchasesModule en AppModule** sin romper módulos existentes
4. **Los formularios siguen funcionando sin query params** — la pre-población es opcional
5. **El token JWT** se obtiene del contexto de autenticación existente del frontend
6. **Errores del BFF** deben mostrarse con Alert en el formulario, no como console.error

---

## ORDEN DE EJECUCIÓN

```
── BFF ──────────────────────────────────────────────────────────────
Paso 1: Crear purchases.service.ts con los 4 métodos (inyecta ErpNextClientService)
Paso 2: Crear purchases.controller.ts con los 4 endpoints GET
Paso 3: Crear purchases.module.ts (importa ConfigModule, provee ErpNextClientService)
Paso 4: Agregar PurchasesModule en app.module.ts imports[]
Paso 5: Reiniciar BFF y verificar 4 endpoints con PowerShell

── FRONTEND ─────────────────────────────────────────────────────────
Paso 6:  Agregar 4 métodos en purchase-management.service.ts
Paso 7:  detalle PO     → botón "Crear Recepción" (docstatus=1)
Paso 8:  recepciones/nueva → from_po + pre-poblar + banner
Paso 9:  detalle PR     → botón "Crear Inspección" (docstatus=1)
Paso 10: calidad/nueva  → from_pr + pre-poblar + banner
Paso 11: detalle QI     → botón "Crear Lote" (status='Accepted')
Paso 12: lotes/nuevo    → from_qi + pre-poblar + banner
Paso 13: detalle Batch  → botón "Crear Movimiento" (docstatus=1)
Paso 14: movimientos/nuevo → from_batch + pre-poblar + banner
Paso 15: Verificar flujo completo end-to-end
```

---

## VERIFICACIÓN FINAL

Ejecutar este flujo completo sin errores:

**BFF (PowerShell):**
```powershell
$token = (Invoke-WebRequest -Uri 'http://localhost:3000/auth/login' -Method POST `
  -ContentType 'application/json' `
  -Body '{"email":"Administrator","password":"admin"}' `
  -UseBasicParsing | ConvertFrom-Json).data.accessToken

$h = @{ Authorization = "Bearer $token" }
Invoke-WebRequest -Uri 'http://localhost:3000/purchases/orders/PUR-ORD-2026-00002/prepare-receipt' -Headers $h -UseBasicParsing
Invoke-WebRequest -Uri 'http://localhost:3000/purchases/receipts/MAT-PRE-2026-00003/prepare-quality-inspection' -Headers $h -UseBasicParsing
Invoke-WebRequest -Uri 'http://localhost:3000/purchases/quality-inspections/MAT-QA-2026-00003/prepare-batch' -Headers $h -UseBasicParsing
Invoke-WebRequest -Uri 'http://localhost:3000/purchases/batches/0F21656/prepare-stock-entry' -Headers $h -UseBasicParsing
```

**Frontend (flujo visual):**
1. Detalle PO `PUR-ORD-2026-00002` (docstatus=1) → se ve botón "Crear Recepción"
2. Click → `/recepciones/nueva?from_po=PUR-ORD-2026-00002` pre-llenado + banner
3. Guardar PR → verificar en ERPNext `items[].purchase_order = "PUR-ORD-2026-00002"`
4. Detalle PR → botón "Crear Inspección" → QI pre-llenada con `reference_name`
5. Detalle QI (Accepted) → botón "Crear Lote" → Batch pre-llenado
6. Detalle Batch → botón "Crear Movimiento" → Stock Entry con `batch_no` seteado

**Resultado esperado en ERPNext:**
- PR: `items[0].purchase_order = 'PUR-ORD-XXXX'` ← ya NO será null
- QI: `reference_type = 'Purchase Receipt'`, `reference_name = 'MAT-PRE-XXXX'`
- Stock Entry: `items[0].batch_no = 'BATCH-ID'`
