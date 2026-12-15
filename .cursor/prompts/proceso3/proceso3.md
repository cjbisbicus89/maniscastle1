# PROCESO 3: ALISTAMIENTO Y DISTRIBUCIÓN - GUÍA DE EJECUCIÓN COMPLETA

## OBJETIVO
Implementar el flujo completo de alistamiento y distribución desde Producto Terminado en Bodega hasta Recepción en Módulo de Venta, utilizando endpoints nativos de ERPNext y Custom Fields donde sea necesario.

**Entorno:** ERPNext ejecutándose en Docker (puerto 8000)
**Base URL:** `http://localhost:8000`
**Fecha:** 2026-04-10

---

## PRERREQUISITOS CRÍTICOS

### Datos Maestros Requeridos

**Items de Producto Terminado configurados:**
- `standard_rate` configurado (costo estándar)
- `has_batch_no` configurado según necesidad (0 o 1)
- Stock disponible en almacén de origen

**Almacenes configurados:**
- `Bodega PT Principal - MC` - Bodega de Producto Terminado (origen)
- `Sucursales - MC` - Almacén de destino para transferencias

**Clientes configurados:**
- Cliente M01 (ej: "M01 - Marina Rodriguez")

### Custom Fields Requeridos en ERPNext

**Para Packing Slip (Control Alistamiento):**
1. `alistador_name` (Link → User)
2. `revisor_name` (Link → User)
3. `alistador_signature` (Attach Image)
4. `revisor_signature` (Attach Image)
5. `canastilla_no` (Data)

**Para Stock Entry (Salida/Despacho y Recepción):**
1. `reception_verified` (Check)
2. `vendedor_name` (Link → User)
3. `vendedor_signature` (Attach Image)
4. `delivery_confirmed` (Check)
5. `delivery_confirmed_by` (Link → User)
6. `delivery_confirmed_date` (Date)
7. `module_name` (Data) - para M01, M02, M03...

**Cómo crear Custom Fields:**
1. Iniciar sesión en ERPNext como Administrator
2. Ir a: Setup > Customize > Custom Fields
3. Hacer clic en "Add Custom Field"
4. Seleccionar el Doctype correspondiente
5. Configurar Field Name, Label, Field Type y Options
6. Guardar cada campo

---

## GUÍA DE EJECUCIÓN PASO A PASO (IMPLEMENTACIÓN UNIFICADA)

**IMPORTANTE:** Para el Portal B2B digital, hemos unificado el flujo usando un solo Doctype: `Stock Entry` (Material Transfer) que actúa como Máquina de Estados, eliminando la necesidad de crear Delivery Notes y Packing Slips manuales.

### Etapa 1: ALISTAMIENTO (Portal Web)
- **Acción:** El administrador del módulo envía su pedido desde `/pedidos`.
- **Estado:** Se crea un `Stock Entry` en estado `Alistado` (docstatus=0).
- **Referencia:** `prompt-origen-portal-b2b.md`

### Etapa 2: REVISIÓN Y FIRMAS (Hablador Digital)
- **Acción:** El Revisor asigna canastillas y firma en la vista de detalle.
- **Estado:** Pasa a `Revisado` (docstatus=0).

### Etapa 3: SALIDA / DESPACHO (Transferencia Legal)
- **Acción:** Bodega ejecuta el despacho físico.
- **Estado:** Pasa a `Despachado` (docstatus=1). Se descuenta el stock de Bodega PT y entra a Sucursales.

### Etapa 4: RECEPCIÓN EN MÓDULO (Confirmación Final)
- **Acción:** El vendedor confirma recepción en su dispositivo.
- **Estado:** Pasa a `Recibido` (docstatus=1). Actualiza `reception_verified: 1`.

---

## ESTRUCTURA DE LOS ARCHIVOS DEL PROCESO 3 (ANIDADOS)
1. **`diagrama-proceso3.md`**: Definición de la máquina de estados y secuencia visual.
2. **`proceso3.md`**: (Este archivo) Guía técnica y prerrequisitos de ERPNext.
3. **`prompt-origen-portal-b2b.md`**: Especificación del frontend móvil para pedidos.

---

## PRERREQUISITOS CRÍTICOS

#### Paso 1.1: Configurar Item (si es necesario)
**Acción del diagrama:** Asegurar configuración de Item para alistamiento

**Solución técnica:** Configurar standard_rate y has_batch_no en Item

**Ejemplo:**
```bash
curl -X PUT http://localhost:8000/api/resource/Item/ARA-002 \
  -H "Content-Type: application/json" \
  -d '{"standard_rate": 5000, "has_batch_no": 0}'
```

#### Paso 1.2: Crear Stock en Almacén de Origen (si no existe)
**Acción del diagrama:** Asegurar stock disponible en Bodega PT

**Solución técnica:** Crear Material Receipt para agregar stock

**Ejemplo:**
```bash
curl -X POST http://localhost:8000/api/resource/Stock Entry \
  -H "Content-Type: application/json" \
  -d '{
    "stock_entry_type": "Material Receipt",
    "purpose": "Material Receipt",
    "posting_date": "2026-04-09",
    "company": "Manis Castle",
    "items": [
      {
        "item_code": "ARA-002",
        "qty": 10,
        "t_warehouse": "Bodega PT Principal - MC",
        "valuation_rate": 5000
      }
    ]
  }'
```

#### Paso 1.3: Submit Material Receipt
**Acción del diagrama:** Confirmar stock en Bodega PT

**Solución técnica:** Submit Stock Entry con docstatus=1

**Ejemplo:**
```bash
curl -X PUT http://localhost:8000/api/resource/Stock Entry/MAT-STE-2026-00018 \
  -H "Content-Type: application/json" \
  -d '{"docstatus": 1}'
```

#### Paso 1.4: Crear Delivery Note para Cliente M01
**Acción del diagrama:** Cliente M01 - 29 productos - Cantidades - Costos COP - Total $1M - [CREAR]

**Solución técnica:** Crear Delivery Note con cliente y items

**Ejemplo:**
```bash
curl -X POST http://localhost:8000/api/resource/Delivery Note \
  -H "Content-Type: application/json" \
  -d '{
    "customer": "M01 - Marina Rodriguez",
    "posting_date": "2026-04-09",
    "items": [
      {
        "item_code": "ARA-002",
        "qty": 1
      }
    ]
  }'
```

#### Paso 1.5: Crear Packing Slip (Control Alistamiento)
**Acción del diagrama:** [ENVIAR] Control Alistamiento

**Solución técnica:** Crear Packing Slip referenciando Delivery Note

**Ejemplo:**
```bash
curl -X POST http://localhost:8000/api/resource/Packing Slip \
  -H "Content-Type: application/json" \
  -d '{
    "delivery_note": "MAT-DN-2026-00002",
    "from_case_no": 1,
    "posting_date": "2026-04-10",
    "alistador_name": "usuario_alistador",
    "canastilla_no": "001",
    "items": [
      {
        "item_code": "ARA-002",
        "qty": 1,
        "dn_detail": "84eqe0if2n"
      }
    ]
  }'
```

**NOTA:** Los campos `alistador_name` y `canastilla_no` son Custom Fields que deben crearse previamente en ERPNext.


---

### Etapa 2: REVISIÓN Y FIRMAS

#### Paso 2.1: Alistador Prepara Productos
**Acción del diagrama:** Alistador prepara productos

**Solución técnica:** Actualizar Packing Slip con alistador_name (Custom Field)

**Ejemplo:**
```bash
curl -X PUT http://localhost:8000/api/resource/Packing Slip/MAT-PAC-2026-00002 \
  -H "Content-Type: application/json" \
  -d '{"alistador_name": "usuario_alistador"}'
```

**NOTA:** El campo `alistador_name` es un Custom Field que debe crearse previamente.

#### Paso 2.2: Revisor Verifica Cantidades
**Acción del diagrama:** Revisor verifica cantidades

**Solución técnica:** Actualizar Packing Slip con revisor_name (Custom Field)

**Ejemplo:**
```bash
curl -X PUT http://localhost:8000/api/resource/Packing Slip/MAT-PAC-2026-00002 \
  -H "Content-Type: application/json" \
  -d '{"revisor_name": "usuario_revisor"}'
```

**NOTA:** El campo `revisor_name` es un Custom Field que debe crearse previamente.

#### Paso 2.3: Firma Alistador
**Acción del diagrama:** Firma Alistador

**Solución técnica:** Actualizar Packing Slip con alistador_signature (Custom Field - Attach Image)

**Ejemplo:**
```bash
curl -X PUT http://localhost:8000/api/resource/Packing Slip/MAT-PAC-2026-00002 \
  -H "Content-Type: application/json" \
  -d '{"alistador_signature": "URL_DE_IMAGEN_FIRMA_ALISTADOR"}'
```

**NOTA:** El campo `alistador_signature` es un Custom Field que debe crearse previamente.

#### Paso 2.4: Firma Revisor
**Acción del diagrama:** Firma Revisor

**Solución técnica:** Actualizar Packing Slip con revisor_signature (Custom Field - Attach Image)

**Ejemplo:**
```bash
curl -X PUT http://localhost:8000/api/resource/Packing Slip/MAT-PAC-2026-00002 \
  -H "Content-Type: application/json" \
  -d '{"revisor_signature": "URL_DE_IMAGEN_FIRMA_REVISOR"}'
```

**NOTA:** El campo `revisor_signature` es un Custom Field que debe crearse previamente.

#### Paso 2.5: Canastilla #001
**Acción del diagrama:** Canastilla #001

**Solución técnica:** El campo canastilla_no ya se incluyó en el Paso 1.5 al crear el Packing Slip

#### Paso 2.6: [APROBAR] Revisión
**Acción del diagrama:** [APROBAR]

**Solución técnica:** Submit Packing Slip con docstatus=1

**Ejemplo:**
```bash
curl -X PUT http://localhost:8000/api/resource/Packing Slip/MAT-PAC-2026-00002 \
  -H "Content-Type: application/json" \
  -d '{"docstatus": 1}'
```

---

### Etapa 3: SALIDA/DESPACHO

#### Paso 3.1: Origen BODEGA PT
**Acción del diagrama:** Origen: BODEGA PT

**Solución técnica:** Crear Stock Entry Material Transfer con s_warehouse

**Ejemplo:**
```bash
curl -X POST http://localhost:8000/api/resource/Stock Entry \
  -H "Content-Type: application/json" \
  -d '{
    "stock_entry_type": "Material Transfer",
    "purpose": "Material Transfer",
    "posting_date": "2026-04-09",
    "company": "Manis Castle",
    "module_name": "M01",
    "items": [
      {
        "item_code": "ARA-002",
        "qty": 1,
        "s_warehouse": "Bodega PT Principal - MC",
        "t_warehouse": "Sucursales - MC",
        "valuation_rate": 5000
      }
    ]
  }'
```

**NOTA:** El campo `module_name` es un Custom Field que debe crearse previamente.

#### Paso 3.2: Destino M01-M26
**Acción del diagrama:** Destino: M01-M26

**Solución técnica:** El destino se especifica en t_warehouse del Stock Entry

#### Paso 3.3: [CREAR] Salida/Despacho
**Acción del diagrama:** [CREAR]

**Solución técnica:** El Stock Entry se creó en el Paso 3.1

#### Paso 3.4: [CONFIRMAR] Salida/Despacho
**Acción del diagrama:** [CONFIRMAR]

**Solución técnica:** Submit Stock Entry con docstatus=1

**Ejemplo:**
```bash
curl -X PUT http://localhost:8000/api/resource/Stock Entry/MAT-STE-2026-00017 \
  -H "Content-Type: application/json" \
  -d '{"docstatus": 1}'
```

---

### Etapa 4: RECEPCIÓN EN MÓDULO

#### Paso 4.1: Vendedor Cuenta Productos
**Acción del diagrama:** Vendedor cuenta productos

**Solución técnica:** Actualizar Stock Entry con vendedor_name (Custom Field)

**Ejemplo:**
```bash
curl -X PUT http://localhost:8000/api/resource/Stock Entry/MAT-STE-2026-00017 \
  -H "Content-Type: application/json" \
  -d '{"vendedor_name": "usuario_vendedor"}'
```

**NOTA:** El campo `vendedor_name` es un Custom Field que debe crearse previamente.

#### Paso 4.2: Vendedor Verifica vs Alistamiento
**Acción del diagrama:** Vendedor verifica vs alistamiento

**Solución técnica:** Actualizar Stock Entry con reception_verified (Custom Field - Check)

**Ejemplo:**
```bash
curl -X PUT http://localhost:8000/api/resource/Stock Entry/MAT-STE-2026-00017 \
  -H "Content-Type: application/json" \
  -d '{"reception_verified": 1}'
```

**NOTA:** El campo `reception_verified` es un Custom Field que debe crearse previamente.

#### Paso 4.3: Vendedor Firma Recepción
**Acción del diagrama:** Vendedor firma recepción

**Solución técnica:** Actualizar Stock Entry con vendedor_signature (Custom Field - Attach Image)

**Ejemplo:**
```bash
curl -X PUT http://localhost:8000/api/resource/Stock Entry/MAT-STE-2026-00017 \
  -H "Content-Type: application/json" \
  -d '{"vendedor_signature": "URL_DE_IMAGEN_FIRMA_VENDEDOR"}'
```

**NOTA:** El campo `vendedor_signature` es un Custom Field que debe crearse previamente.

#### Paso 4.4: [VERIFICAR] Recepción
**Acción del diagrama:** [VERIFICAR]

**Solución técnica:** Los pasos 4.1, 4.2 y 4.3 constituyen la verificación

#### Paso 4.5: [COMPLETAR] Recepción
**Acción del diagrama:** [COMPLETAR]

**Solución técnica:** Actualizar Stock Entry con delivery_confirmed y datos de confirmación (Custom Fields)

**Ejemplo:**
```bash
curl -X PUT http://localhost:8000/api/resource/Stock Entry/MAT-STE-2026-00017 \
  -H "Content-Type: application/json" \
  -d '{
    "delivery_confirmed": 1,
    "delivery_confirmed_by": "usuario_vendedor",
    "delivery_confirmed_date": "2026-04-09"
  }'
```

**NOTA:** Los campos `delivery_confirmed`, `delivery_confirmed_by` y `delivery_confirmed_date` son Custom Fields que deben crearse previamente.

---

### Etapa 5: RESULTADO

#### Paso 5.1: Stock Módulo Actualizado
**Acción del diagrama:** Stock módulo actualizado

**Solución técnica:** El stock se actualizó automáticamente al submit el Stock Entry en Paso 3.4

**Verificación:**
```bash
curl http://localhost:8000/api/resource/Stock Entry/MAT-STE-2026-00017
```

#### Paso 5.2: Empaques Registrados
**Acción del diagrama:** Empaques registrados

**Solución técnica:** El campo module_name (Custom Field) en el Stock Entry registra el módulo de destino. Los empaques se pueden registrar como items adicionales en el Stock Entry o mediante un Custom Field adicional para tracking de empaques.

---

## TABLA DE COBERTURA FINAL

| Acción del Diagrama | Solución Técnica | Tipo |
|-------------------|------------------|------|
| Producto Terminado en Bodega | GET /api/resource/Batch | Endpoint Nativo |
| Cliente M01 | POST /api/resource/Delivery Note | Endpoint Nativo |
| 29 productos | POST /api/resource/Packing Slip (items) | Endpoint Nativo |
| Cantidades | POST /api/resource/Packing Slip (qty) | Endpoint Nativo |
| Costos COP | POST /api/resource/Delivery Note (rates) | Endpoint Nativo |
| Total $1M | POST /api/resource/Delivery Note (total) | Endpoint Nativo |
| [CREAR] Control Alistamiento | POST /api/resource/Packing Slip | Endpoint Nativo |
| [ENVIAR] Control Alistamiento | PUT /api/resource/Packing Slip/{name} (docstatus=1) | Endpoint Nativo |
| Alistador prepara productos | Custom Field alistador_name | Custom Field |
| Revisor verifica cantidades | Custom Field revisor_name | Custom Field |
| Firma Alistador | Custom Field alistador_signature | Custom Field |
| Firma Revisor | Custom Field revisor_signature | Custom Field |
| Canastilla #001 | Custom Field canastilla_no | Custom Field |
| [APROBAR] Revisión | PUT /api/resource/Packing Slip/{name} (docstatus=1) | Endpoint Nativo |
| Origen BODEGA PT | POST /api/resource/Stock Entry (s_warehouse) | Endpoint Nativo |
| Destino M01-M26 | POST /api/resource/Stock Entry (t_warehouse) | Endpoint Nativo |
| [CREAR] Salida/Despacho | POST /api/resource/Stock Entry | Endpoint Nativo |
| [CONFIRMAR] Salida/Despacho | PUT /api/resource/Stock Entry/{name} (docstatus=1) | Endpoint Nativo |
| Vendedor cuenta productos | Custom Field vendedor_name | Custom Field |
| Vendedor verifica vs alistamiento | Custom Field reception_verified | Custom Field |
| Vendedor firma recepción | Custom Field vendedor_signature | Custom Field |
| [VERIFICAR] Recepción | PUT /api/resource/Stock Entry/{name} (actualización) | Endpoint Nativo |
| [COMPLETAR] Recepción | Custom Field delivery_confirmed + delivery_confirmed_by + delivery_confirmed_date | Custom Field |
| Stock módulo actualizado | PUT /api/resource/Stock Entry/{name} (docstatus=1 actualiza stock) | Endpoint Nativo |
| Empaques registrados | Custom Field module_name | Custom Field |

**Resumen:**
- Total acciones del diagrama: 25
- Acciones cubiertas con endpoints nativos: 13 (52%)
- Acciones cubiertas con Custom Fields: 12 (48%)
- **TOTAL COBERTURA: 25/25 (100%)**

