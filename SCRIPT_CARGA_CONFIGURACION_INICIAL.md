# SCRIPT DE CARGA - CONFIGURACIÓN INICIAL MANIS CASTLE

**Fecha:** 2026-04-08  
**Propósito:** Ejecutar configuración inicial usando endpoints documentados  
**Referencia:** `ENDPOINTS_UTILIZADOS_PRUEBAS_2026.md` + `CONFIGURACION_INICIAL_MANIS_CASTLE.md`

---

## 📋 ORDEN DE EJECUCIÓN

**Nota:** Seguir este orden estrictamente para mantener integridad referencial.

### FASE 1: AUTENTICACIÓN (Requisito previo)

| # | Método | Endpoint | Body | Descripción |
|---|--------|----------|------|-------------|
| 1 | **POST** | `/api/method/login` | `{"usr": "Administrator", "pwd": "admin"}` | Login de usuario |

**Headers para siguientes llamadas:**
```
Authorization: Bearer {token}
Content-Type: application/json
```

---

### FASE 2: COMPANY (Empresa - Primero)

| # | Método | Endpoint | Body | Descripción | Fuente Config |
|---|--------|----------|------|-------------|---------------|
| 2a | **POST** | `/api/resource/Company` | Ver abajo | Crear empresa inicial | Sección 4 |
| 2b | **PUT** | `/api/resource/Company/manis%20castle` | Ver abajo | Actualizar empresa | Sección 4 |

**Body FASE 2a (POST - Crear):**
```json
{
  "company_name": "manis castle",
  "abbr": "MC",
  "country": "Colombia",
  "default_currency": "COP",
  "chart_of_accounts": "estándar_colombia",
  "custom_fuente": "synthetic_migration",
  "custom_estado_dato": "temporal",
  "custom_requiere_actualizacion": true
}
```

**Body FASE 2b (PUT - Actualizar):**
```json
{
  "company_name": "manis castle",
  "abbr": "MC",
  "country": "Colombia",
  "default_currency": "COP",
  "chart_of_accounts": "estándar_colombia",
  "custom_fuente": "synthetic_migration",
  "custom_estado_dato": "temporal",
  "custom_requiere_actualizacion": true
}
```

---

### FASE 3: CUENTAS CONTABLES (Jerarquía completa)

| # | Método | Endpoint | Body | Descripción | Fuente Config |
|---|--------|----------|------|-------------|---------------|
| 3 | **POST** | `/api/resource/Account` | Ver abajo | Crear ACTIVO (Group) | Sección 5 |
| 4 | **POST** | `/api/resource/Account` | Ver abajo | Crear Activo Corriente | Sección 5 |
| 5 | **POST** | `/api/resource/Account` | Ver abajo | Crear Inventarios | Sección 5 |
| 6 | **POST** | `/api/resource/Account` | Ver abajo | Crear Mercancías | Sección 5 |
| 7 | **POST** | `/api/resource/Account` | Ver abajo | Crear Materia Prima | Sección 5 |
| 8 | **POST** | `/api/resource/Account` | Ver abajo | Crear Producto Terminado | Sección 5 |
| 9 | **POST** | `/api/resource/Account` | Ver abajo | Crear Lifo - MC | Sección 5 |
| 10 | **POST** | `/api/resource/Account` | Ver abajo | Crear PASIVO (Group) | Sección 5 |
| 11 | **POST** | `/api/resource/Account` | Ver abajo | Crear Pasivo Corriente | Sección 5 |
| 12 | **POST** | `/api/resource/Account` | Ver abajo | Crear Cuentas por Pagar | Sección 5 |
| 13 | **POST** | `/api/resource/Account` | Ver abajo | Crear Proveedores | Sección 5 |
| 14 | **POST** | `/api/resource/Account` | Ver abajo | Crear Órdenes de compra por utilizar | Sección 5 |
| 15 | **POST** | `/api/resource/Account` | Ver abajo | Crear Otros - MC | Sección 5 |
| 16 | **POST** | `/api/resource/Account` | Ver abajo | Crear Stock Received But Not Billed | Sección 5 |
| 17 | **POST** | `/api/resource/Account` | Ver abajo | Crear Inventarios - MC (activo) | Sección 5 |

**Bodies FASE 3 (ejemplos):**

```json
// 3. ACTIVO
{
  "account_name": "ACTIVO",
  "account_type": "Group",
  "root_type": "Asset",
  "is_group": 1,
  "company": "manis castle"
}

// 4. Activo Corriente
{
  "account_name": "Activo Corriente",
  "account_type": "Group",
  "root_type": "Asset",
  "parent_account": "1 - ACTIVO - MC",
  "is_group": 1,
  "company": "manis castle"
}

// 5. Inventarios
{
  "account_name": "Inventarios",
  "account_type": "Group",
  "root_type": "Asset",
  "parent_account": "11 - Activo Corriente - MC",
  "is_group": 1,
  "company": "manis castle"
}

// 6. Mercancías
{
  "account_name": "Mercancías",
  "account_type": "Group",
  "root_type": "Asset",
  "parent_account": "14 - Inventarios - MC",
  "is_group": 1,
  "company": "manis castle"
}

// 7. Materia Prima
{
  "account_name": "Materia Prima",
  "account_type": "Group",
  "root_type": "Asset",
  "parent_account": "1400 - Mercancías - MC",
  "is_group": 1,
  "company": "manis castle"
}

// 8. Producto Terminado
{
  "account_name": "Producto Terminado",
  "account_type": "Group",
  "root_type": "Asset",
  "parent_account": "1400 - Mercancías - MC",
  "is_group": 1,
  "company": "manis castle"
}

// 9. Lifo - MC
{
  "account_name": "Lifo - MC",
  "account_type": "Stock",
  "root_type": "Asset",
  "parent_account": "1410 - Producto Terminado - MC",
  "company": "manis castle",
  "account_number": "149920"
}

// 10. PASIVO
{
  "account_name": "PASIVO",
  "account_type": "Group",
  "root_type": "Liability",
  "is_group": 1,
  "company": "manis castle"
}

// 11. Pasivo Corriente
{
  "account_name": "Pasivo Corriente",
  "account_type": "Group",
  "root_type": "Liability",
  "parent_account": "2 - PASIVO - MC",
  "is_group": 1,
  "company": "manis castle"
}

// 12. Cuentas por Pagar
{
  "account_name": "Cuentas por Pagar",
  "account_type": "Group",
  "root_type": "Liability",
  "parent_account": "21 - Pasivo Corriente - MC",
  "is_group": 1,
  "company": "manis castle",
  "account_number": "23"
}

// 13. Proveedores
{
  "account_name": "Proveedores",
  "account_type": "Payable",
  "root_type": "Liability",
  "parent_account": "23 - Cuentas por Pagar - MC",
  "is_group": 1,
  "company": "manis castle",
  "account_number": "2300"
}

// 14. Órdenes de compra por utilizar - MC
{
  "account_name": "Órdenes de compra por utilizar - MC",
  "account_type": "Stock Received But Not Billed",
  "root_type": "Liability",
  "parent_account": "2300 - Proveedores - MC",
  "company": "manis castle",
  "account_number": "2330"
}

// 15. Otros - MC
{
  "account_name": "Otros - MC",
  "account_type": "Payable",
  "root_type": "Liability",
  "parent_account": "23 - Cuentas por Pagar - MC",
  "company": "manis castle",
  "account_number": "238095"
}

// 16. Stock Received But Not Billed - MC
{
  "account_name": "Stock Received But Not Billed - MC",
  "account_type": "Stock Received But Not Billed",
  "root_type": "Liability",
  "parent_account": "2300 - Proveedores - MC",
  "company": "manis castle"
}

// 17. Inventarios - MC (cuenta de activo)
{
  "account_name": "Inventarios - MC",
  "account_type": "Stock",
  "root_type": "Asset",
  "parent_account": "1405 - Materia Prima - MC",
  "company": "manis castle",
  "account_number": "529915"
}
```

---

### FASE 4: PROVEEDORES (3 proveedores sintéticos)

| # | Método | Endpoint | Body | Descripción | Fuente Config |
|---|--------|----------|------|-------------|---------------|
| 18 | **GET** | `/api/resource/Supplier?filters=...` | - | Verificar si existen | - |
| 19 | **POST** | `/api/resource/Supplier` | Ver abajo | Crear SUP-FS-001 | Sección 1 |
| 20 | **POST** | `/api/resource/Supplier` | Ver abajo | Crear SUP-DLC-001 | Sección 1 |
| 21 | **POST** | `/api/resource/Supplier` | Ver abajo | Crear SUP-SNK-001 | Sección 1 |

**Bodies FASE 4:**

```json
// 19. SUP-FS-001
{
  "supplier_name": "PROVEEDOR FRUTOS SECOS 1",
  "supplier_type": "Company",
  "supplier_group": "Todos los grupos de proveedores",
  "country": "Colombia",
  "default_currency": "COP",
  "custom_fuente": "synthetic_migration",
  "custom_estado_dato": "temporal",
  "custom_requiere_actualizacion": true
}

// 20. SUP-DLC-001
{
  "supplier_name": "PROVEEDOR DULCES 1",
  "supplier_type": "Company",
  "supplier_group": "Todos los grupos de proveedores",
  "country": "Colombia",
  "default_currency": "COP",
  "custom_fuente": "synthetic_migration",
  "custom_estado_dato": "temporal",
  "custom_requiere_actualizacion": true
}

// 21. SUP-SNK-001
{
  "supplier_name": "PROVEEDOR SNACKS 1",
  "supplier_type": "Company",
  "supplier_group": "Todos los grupos de proveedores",
  "country": "Colombia",
  "default_currency": "COP",
  "custom_fuente": "synthetic_migration",
  "custom_estado_dato": "temporal",
  "custom_requiere_actualizacion": true
}
```

---

### FASE 5: WAREHOUSE (Almacenes)

| # | Método | Endpoint | Body | Descripción | Fuente Config |
|---|--------|----------|------|-------------|---------------|
| 22 | **POST** | `/api/resource/Warehouse` | Ver abajo | Crear BOD-MP-001 | Sección 3 |
| 23 | **POST** | `/api/resource/Warehouse` | Ver abajo | Crear BOD-PT-001 | Sección 3 |
| 24 | **POST** | `/api/resource/Warehouse` | Ver abajo | Crear RACK-A1-MC | Sección 3 |

**Bodies FASE 5:**

```json
// 22. Bodega MP Principal
{
  "warehouse_name": "Bodega MP Principal",
  "warehouse_code": "BOD-MP-001",
  "warehouse_type": "Warehouse",
  "account": "149920 - Lifo - MC",
  "company": "manis castle",
  "is_group": 0,
  "custom_fuente": "synthetic_migration",
  "custom_estado_dato": "temporal"
}

// 23. Bodega PT Principal
{
  "warehouse_name": "Bodega PT Principal",
  "warehouse_code": "BOD-PT-001",
  "warehouse_type": "Warehouse",
  "account": "149920 - Lifo - MC",
  "company": "manis castle",
  "is_group": 0,
  "custom_fuente": "synthetic_migration",
  "custom_estado_dato": "temporal"
}

// 24. Rack A1 - MC
{
  "warehouse_name": "Rack A1 - MC",
  "warehouse_code": "RACK-A1-MC",
  "warehouse_type": "Warehouse",
  "account": "149920 - Lifo - MC",
  "company": "manis castle",
  "is_group": 0,
  "parent_warehouse": "Bodega MP Principal - MC",
  "custom_fuente": "synthetic_migration",
  "custom_estado_dato": "temporal"
}
```

---

### FASE 6: QUALITY INSPECTION TEMPLATE

| # | Método | Endpoint | Body | Descripción | Fuente Config |
|---|--------|----------|------|-------------|---------------|
| 25 | **POST** | `/api/resource/Quality Inspection Template` | Ver abajo | Crear template | Sección 6 |

**Body FASE 6:**

```json
{
  "name": "Recepcion Frutos Secos",
  "inspection_type": "Incoming",
  "quality_inspection_template_name": "Recepcion Frutos Secos",
  "item_quality_inspection_parameters": [
    {
      "specification": "Humedad",
      "value": "≤ 10%",
      "acceptance_criteria": "≤ 10%",
      "rejection_criteria": "> 10%",
      "numeric": 1
    },
    {
      "specification": "Aflatoxinas",
      "value": "Negativo",
      "acceptance_criteria": "Negativo",
      "rejection_criteria": "Positivo",
      "numeric": 0
    },
    {
      "specification": "Olor",
      "value": "Normal",
      "acceptance_criteria": "Normal",
      "rejection_criteria": "Rancio/Anormal",
      "numeric": 0
    },
    {
      "specification": "Color",
      "value": "Normal",
      "acceptance_criteria": "Normal",
      "rejection_criteria": "Oscuro/Quemado",
      "numeric": 0
    }
  ],
  "custom_sample_size": "1 kg (5% del lote, mínimo 1 kg)",
  "custom_fuente": "synthetic_migration",
  "custom_estado_dato": "temporal"
}
```

---

### FASE 7: ITEMS (Productos - Catálogo completo)

| # | Método | Endpoint | Body | Descripción | Fuente Config |
|---|--------|----------|------|-------------|---------------|
| 26-110 | **POST** | `/api/resource/Item` | Ver abajo | Crear 85 productos PT | VALIDACION_DOCUMENTACION_CSV_2026.md + Sección 2 |
| 111-146 | **POST** | `/api/resource/Item` | Ver abajo | Crear 36 productos MP | VALIDACION_DOCUMENTACION_CSV_2026.md + Sección 2 |

**Body FASE 7 (template):**

```json
{
  "item_code": "ALM-001",
  "item_name": "Almendra Natural 250 grs",
  "item_group": "Frutos Secos",
  "stock_uom": "Unidad",
  "is_stock_item": 1,
  "is_purchase_item": 1,
  "is_sales_item": 1,
  "shelf_life_in_days": 365,
  "stock_received_but_not_billed_account": "Stock Received But Not Billed - MC",
  "stock_adjustment_account": "529915 - Inventarios - MC",
  "default_warehouse": "Bodega PT Principal - MC",
  "custom_csv_code": "002.",
  "custom_fuente": "synthetic_migration",
  "custom_estado_dato": "temporal"
}
```

**Nota:** Ejecutar 121 llamadas POST (una por cada producto) usando el mapeo de códigos de `CONFIGURACION_INICIAL_MANIS_CASTLE.md` Sección 2.

---

### FASE 8: COMPANY - ACTUALIZACIÓN FINAL

| # | Método | Endpoint | Body | Descripción | Fuente Config |
|---|--------|----------|------|-------------|---------------|
| 147 | **PUT** | `/api/resource/Company/manis%20castle` | Ver abajo | Configurar cuentas default | - |

**Body FASE 8:**

```json
{
  "stock_received_but_not_billed": "Stock Received But Not Billed - MC",
  "stock_adjustment_account": "529915 - Inventarios - MC",
  "default_stock_received_but_not_billed_account": "2330 - Órdenes de compra por utilizar - MC"
}
```

---

## 📊 RESUMEN DE LLAMADAS

| Fase | Endpoints | Llamadas Totales | Descripción |
|------|-----------|------------------|-------------|
| 1 - Auth | 1 | 1 | Login |
| 2 - Company | 2 | 2 | Crear (POST) + Actualizar (PUT) empresa |
| 3 - Accounts | 1 | 17 | Crear plan contable |
| 4 - Suppliers | 2 | 4 | Verificar + Crear 3 proveedores |
| 5 - Warehouse | 1 | 3 | Crear 3 almacenes |
| 6 - QI Template | 1 | 1 | Crear template de calidad |
| 7 - Items | 1 | 121 | Crear 85 PT + 36 MP |
| 8 - Company Update | 1 | 1 | Configurar cuentas default |

---

## 🔄 PROCESO 1: COMPRAS Y RECEPCIÓN DE MP (FLUJO OPERATIVO)

**Datos de Manis Castle:** Supplier SUP-FS-001, Item MP-ALM-NAT-001, Warehouse BOD-MP-001

### FASE 9: PASO 1.1 - PURCHASE ORDER

| # | Método | Endpoint | Body | Descripción |
|---|--------|----------|------|-------------|
| 148 | **POST** | `/api/resource/Purchase Order` | Ver abajo | Orden compra SUP-FS-001 |

**Body FASE 9:**
```json
{
  "supplier": "SUP-FS-001",
  "transaction_date": "2026-04-08",
  "company": "manis castle",
  "items": [
    {
      "item_code": "ALM-001",
      "qty": 22,
      "rate": 25000,
      "warehouse": "Bodega MP Principal - MC",
      "schedule_date": "2026-04-08"
    }
  ],
  "currency": "COP"
}
```

---

### FASE 10: PASO 1.2 - PURCHASE RECEIPT

| # | Método | Endpoint | Body | Descripción |
|---|--------|----------|------|-------------|
| 149 | **POST** | `/api/resource/Purchase Receipt` | Ver abajo | Recepción física |

**Body FASE 10:**
```json
{
  "supplier": "SUP-FS-001",
  "company": "manis castle",
  "posting_date": "2026-04-08",
  "purchase_order": "[PO_NAME]",
  "items": [
    {
      "item_code": "ALM-001",
      "qty": 22,
      "accepted_qty": 22,
      "rejected_qty": 0,
      "warehouse": "Bodega MP Principal - MC"
    }
  ]
}
```

---

### FASE 11: PASO 1.3 - QUALITY INSPECTION

| # | Método | Endpoint | Body | Descripción |
|---|--------|----------|------|-------------|
| 150 | **POST** | `/api/resource/Quality Inspection` | Ver abajo | Inspección calidad MP |

**Body FASE 11:**
```json
{
  "inspection_type": "Incoming",
  "reference_type": "Purchase Receipt",
  "reference_name": "[PR_NAME]",
  "item_code": "ALM-001",
  "quality_inspection_template": "Recepcion Frutos Secos",
  "inspected_by": "Administrator",
  "sample_size": "1 kg",
  "manual_inspection": 1,
  "status": "Accepted",
  "item_quality_inspection_parameters": [
    {"specification": "Humedad", "value": "8", "reading": 8, "status": "Accepted"},
    {"specification": "Aflatoxinas", "reading": "Negativo", "status": "Accepted"},
    {"specification": "Olor", "reading": "Normal", "status": "Accepted"},
    {"specification": "Color", "reading": "Normal", "status": "Accepted"}
  ]
}
```

---

### FASE 12: PASO 1.4 - BATCH / LOTE MP

| # | Método | Endpoint | Body | Descripción |
|---|--------|----------|------|-------------|
| 151 | **POST** | `/api/resource/Batch` | Ver abajo | Crear lote ALM-FS-08042026-001 |

**Body FASE 12:**
```json
{
  "batch_id": "ALM-FS-08042026-001",
  "item": "ALM-001",
  "supplier": "SUP-FS-001",
  "manufacturing_date": "2026-04-08",
  "expiry_date": "2027-04-08",
  "description": "Lote Almendra Natural - Proveedor Frutos Secos"
}
```

---

### FASE 13: PASO 1.5 - STOCK ENTRY (MATERIAL RECEIPT)

| # | Método | Endpoint | Body | Descripción |
|---|--------|----------|------|-------------|
| 152 | **POST** | `/api/resource/Stock Entry` | Ver abajo | Ingreso a bodega MP |

**Body FASE 13:**
```json
{
  "stock_entry_type": "Material Receipt",
  "purpose": "Material Receipt",
  "company": "manis castle",
  "posting_date": "2026-04-08",
  "to_warehouse": "Bodega MP Principal - MC",
  "items": [
    {
      "item_code": "ALM-001",
      "qty": 22,
      "basic_rate": 25000,
      "t_warehouse": "Bodega MP Principal - MC",
      "batch_no": "ALM-FS-08042026-001"
    }
  ]
}
```

---

## 📊 RESUMEN DE LLAMADAS

| Fase | Endpoints | Llamadas Totales | Descripción |
|------|-----------|------------------|-------------|
| 1 - Auth | 1 | 1 | Login |
| 2 - Company | 2 | 2 | Crear + Actualizar empresa |
| 3 - Accounts | 1 | 15 | Crear plan contable |
| 4 - Suppliers | 2 | 4 | Verificar + Crear 3 proveedores |
| 5 - Warehouse | 1 | 3 | Crear 3 almacenes |
| 6 - QI Template | 1 | 1 | Crear template de calidad |
| 7 - Items | 1 | 121 | Crear 85 PT + 36 MP |
| 8 - Company Update | 1 | 1 | Configurar cuentas default |
| **CONFIGURACIÓN** | **10** | **148** | **Setup inicial** |
| 9 - Purchase Order | 1 | 1 | PROCESO 1: Orden de compra |
| 10 - Purchase Receipt | 1 | 1 | PROCESO 1: Recepción |
| 11 - Quality Inspection | 1 | 1 | PROCESO 1: Inspección |
| 12 - Batch | 1 | 1 | PROCESO 1: Lote MP |
| 13 - Stock Entry | 1 | 1 | PROCESO 1: Ingreso bodega |
| **PROCESO 1** | **5** | **5** | **Flujo compras MP** |
| **TOTAL** | **15** | **153** | **Configuración + PROCESO 1** |

---

## ⚠️ NOTAS IMPORTANTES

1. **Batch Tracking:** Desactivado en fase inicial (no requiere endpoints de Batch)
2. **Custom Fields:** Agregar `fuente`, `estado_dato`, `requiere_actualizacion` en ERPNext antes de ejecutar
3. **Orden estricto:** Accounts antes de Warehouse (referencia a cuenta contable)
4. **Warehouse antes de Items** (referencia a default_warehouse)
5. **Mapeo de códigos:** Usar regla formal definida en `CONFIGURACION_INICIAL_MANIS_CASTLE.md`

---

**Estado:** ✅ SCRIPT LISTO PARA EJECUCIÓN  
**Siguiente paso:** Ejecutar en orden secuencial y validar respuestas 200 OK
