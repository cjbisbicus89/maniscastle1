# Validación Final End-to-End (Cierre de Auditoría)

**Fecha:** 2026-04-08  
**Rol:** Integration Agent / Verifier Agent  
**Prioridad:** CRÍTICA  
**Objetivo:** Confirmar que el flujo bloquea recepciones no aptas y genera trazabilidad automática

---

## ⚠️ OBSERVACIONES CRÍTICAS DE EJECUCIÓN

**IMPORTANTE:** Leer antes de ejecutar cualquier paso.

### 1. Formato de Fecha en el Script
- El código Python del Server Script usa `%d%m%Y`
- **Resultado esperado:** `08042026` (no `2026-04-08`)
- Verificar que el Batch ID generado use exactamente este formato

### 2. Prefijo del Supplier
- El Server Script toma las primeras 5 letras del supplier
- Para "PROVEEDOR TEST", el prefijo será **PROVE**
- Esto valida que la lógica de string slicing funciona correctamente

### 3. Permisos de Submit (CRÍTICO)
- En ERPNext, un documento en estado "Draft" NO activa todas las validaciones
- **OBLIGATORIO:** Hacer **SUBMIT** (no solo Save) del Quality Inspection
- El Purchase Receipt solo reconocerá como válida una Quality Inspection en estado "Submitted"

---

## 🎯 INSTRUCCIONES DE EJECUCIÓN

### PASO 1: Vínculo de Calidad

**Acción:** Asegúrate de que el Item ALM-001 tenga asignado el template "Recepcion Frutos Secos" en su campo `quality_inspection_template`.

**Validación:**
- GET a `/api/resource/Item/ALM-001`
- Verificar que `quality_inspection_template` = "Recepcion Frutos Secos"
- Si no está asignado, actualizar el Item con el template

---

### PASO 2: Simulación de Compra

**Acción 1 - Crear Supplier de Prueba:**
```json
{
  "supplier_name": "PROVEEDOR TEST",
  "supplier_type": "Company",
  "country": "Chile"
}
```
- POST a `/api/resource/Supplier`
- Guardar el ID del supplier creado

**Acción 2 - Crear Purchase Order:**
```json
{
  "supplier": "PROVEEDOR TEST",
  "transaction_date": "2026-04-08",
  "schedule_date": "2026-04-15",
  "items": [
    {
      "item_code": "ALM-001",
      "qty": 100,
      "rate": 5000,
      "warehouse": "Rack A1 - MC"
    }
  ]
}
```
- POST a `/api/resource/Purchase Order`
- Guardar el ID del Purchase Order creado

---

### PASO 3: Prueba de Error (Negativa)

**Acción:** Intenta crear un Purchase Receipt basado en esa orden sin crear la inspección.

**Cuerpo del Request:**
```json
{
  "purchase_order": "[ID_DEL_PURCHASE_ORDER]",
  "supplier": "PROVEEDOR TEST",
  "items": [
    {
      "item_code": "ALM-001",
      "qty": 100,
      "warehouse": "Rack A1 - MC"
    }
  ]
}
```
- POST a `/api/resource/Purchase Receipt`

**Resultado Esperado:**
- El sistema debe arrojar error de "Mandatory Quality Inspection"
- Error message debe indicar que se requiere inspección antes de recepción

**Validación:**
- Capturar el log del error de bloqueo
- Confirmar que el error es específico de Quality Inspection obligatoria

---

### PASO 4: Prueba de Éxito (Positiva)

**Acción 1 - Crear Quality Inspection:**
```json
{
  "inspection_type": "Incoming",
  "reference_name": "ALM-001",
  "quality_inspection_template": "Recepcion Frutos Secos",
  "item_quality_inspection_parameter": [
    {
      "specification": "Humedad",
      "reading": 10
    },
    {
      "specification": "Aflatoxinas",
      "reading": "Negativo"
    },
    {
      "specification": "Olor",
      "reading": "Normal"
    },
    {
      "specification": "Color",
      "reading": "Normal"
    }
  ],
  "status": "Accepted"
}
```
- POST a `/api/resource/Quality Inspection`
- Guardar el ID de la Quality Inspection creada

**ACCIÓN CRÍTICA - SUBMIT:**
- PUT a `/api/resource/Quality Inspection/[ID]/submit`
- **OBLIGATORIO:** El Quality Inspection debe estar en estado "Submitted" (no "Draft")
- El Purchase Receipt solo reconocerá como válida una Quality Inspection Submitted

**Validación:**
- Humedad = 10% (dentro del rango 0-12%) → Aprobado ✅
- Aflatoxinas = Negativo → Aprobado ✅
- Olor = Normal → Aprobado ✅
- Color = Normal → Aprobado ✅

**Acción 2 - Crear Purchase Receipt:**
```json
{
  "purchase_order": "[ID_DEL_PURCHASE_ORDER]",
  "supplier": "PROVEEDOR TEST",
  "quality_inspection": "[ID_DE_QUALITY_INSPECTION]",
  "items": [
    {
      "item_code": "ALM-001",
      "qty": 100,
      "warehouse": "Rack A1 - MC",
      "batch_no": ""  // Dejar vacío para que el Server Script genere automáticamente
    }
  ]
}
```
- POST a `/api/resource/Purchase Receipt`

**Resultado Esperado:**
- Purchase Receipt debe crearse exitosamente
- No debe arrojar error de Quality Inspection
- Stock debe actualizarse en Rack A1 - MC

---

### PASO 5: Verificación de Lote

**Acción:** Consulta el Batch creado automáticamente.

**Query:**
- GET a `/api/resource/Batch?filters=[["batch_id", "like", "ALM-PROVE-08042026-%"]]&limit=10`

**Resultado Esperado:**
- El Batch ID debe seguir el formato: `ALM-PROVE-08042026-001`
- El prefijo debe ser "PROVE" (primeras 5 letras de "PROVEEDOR TEST")
- La fecha debe ser 08042026 (formato DDMMYYYY según %d%m%Y del Server Script)
- El contador debe ser 001 (primer lote del día)

**Validación:**
- Confirmar que el Server Script ejecutó correctamente
- Verificar formato exacto: ALM-[PROV]-YYYYMMDD-###
- Confirmar que el contador incrementó correctamente

---

## 📋 RESULTADOS ESPERADOS

### 1. Log de Error de Bloqueo:
```
Error: Mandatory Quality Inspection required for Item ALM-001
Purchase Receipt cannot be created without approved Quality Inspection
```

### 2. ID del Lote Generado Exitosamente:
```
Batch ID: ALM-PROVE-08042026-001
- Prefijo: PROVE (de PROVEEDOR TEST)
- Fecha: 08042026 (formato DDMMYYYY según %d%m%Y)
- Contador: 001
```

### 3. Stock Actualizado:
```
Warehouse: Rack A1 - MC
Item: ALM-001
Qty: 100 kg
Batch: ALM-PROVE-08042026-001
```

---

## 🔧 CONFIGURACIÓN PREVIA REQUERIDA

Antes de ejecutar esta validación, asegúrate de que:

1. **Item ALM-001:**
   - `inspection_required_before_purchase` = 1 ✅
   - `create_new_batch_if_not_provided` = 1 ✅
   - `quality_inspection_template` = "Recepcion Frutos Secos" ⚠️ (VERIFICAR)

2. **Quality Inspection Template:**
   - "Recepcion Frutos Secos" existe ✅
   - Parámetros configurados (Humedad 0-12%, etc.) ✅

3. **Server Script:**
   - "Batch Naming Frutos Secos" existe ✅
   - Evento: Before Insert ✅
   - Lógica: ALM-[PROV]-YYYYMMDD-### ✅

4. **Warehouses:**
   - Bodega MP - MC (padre) ✅
   - Rack A1/B1/C1 - MC (hijos) ✅

---

## 📊 CRITERIOS DE ÉXITO

### ✅ Prueba Negativa (Debe Fallar):
- Purchase Receipt sin Quality Inspection → ERROR
- Mensaje de error específico de Quality Inspection obligatoria

### ✅ Prueba Positiva (Debe Exitosa):
- Quality Inspection con valores válidos → ACEPTADO
- Purchase Receipt con inspección aprobada → CREADO
- Batch generado automáticamente con formato correcto
- Stock actualizado en Rack A1 - MC

### ✅ Formato de Lote:
- Formato exacto: ALM-PROVE-08042026-001
- Prefijo dinámico basado en supplier (PROVE de PROVEEDOR TEST)
- Fecha actual en formato DDMMYYYY (08042026 según %d%m%Y del Server Script)
- Contador secuencial con padding de 3 dígitos

---

## 🚨 ACCIONES DE CONTINGENCIA

### Si Purchase Receipt se crea sin inspección:
- Verificar que `inspection_required_before_purchase` = 1 en ALM-001
- Revisar configuración de workflow en ERPNext
- Verificar que el Server Script de validación esté activo

### Si Batch no se genera automáticamente:
- Verificar que Server Script "Batch Naming Frutos Secos" esté enabled = 1
- Revisar logs de errores en Server Script
- Confirmar que `create_new_batch_if_not_provided` = 1 en Item

### Si formato de Batch es incorrecto:
- Revisar lógica del Server Script
- Verificar que obtiene correctamente el prefijo del supplier
- Confirmar formato de fecha DDMMYYYY

---

## 📝 ENTREGABLES

1. **Log de error de bloqueo** (captura del error negativo)
2. **ID del Batch generado** (ALM-PROVE-20260408-001)
3. **Confirmación de stock** (100kg en Rack A1 - MC)
4. **Reporte final** con estado de cada prueba (✅/❌)

---

**Estado Actual:** 80% completado (configuración técnica)  
**Estado Objetivo:** 100% completado (validación operativa)  
**Agente Responsable:** Integration Agent / Verifier Agent  
**Tiempo Estimado:** 15-20 minutos  
**Prioridad:** CRÍTICA - Cierre de Auditoría
