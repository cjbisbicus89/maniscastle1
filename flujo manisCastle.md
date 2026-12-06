# 🏭 Flujo ERP - ManisCastle (Frutos Secos)

## 📋 Resumen Ejecutivo

Sistema ERP completo para empresa de frutos secos con:
- **122+ productos** (MP y PT)
- **17 módulos** de distribución
- **Trazabilidad por lotes** (FEFO)
- **Flujo integrado**: Compras → Producción → Distribución → Ventas

---

## 🔄 Diagrama de Flujo Principal

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                         ARQUITECTURA DEL SISTEMA                                        │
└─────────────────────────────────────────────────────────────────────────────────────────┘

    ┌──────────────┐         ┌──────────────┐         ┌──────────────┐         ┌──────────────┐
    │   USUARIO    │────────▶│   FRONTEND   │────────▶│     BFF      │────────▶│   ERPNEXT    │
    │  (Web/App)   │         │  Next.js     │         │   NestJS     │         │   (Core)     │
    │              │         │  Port 3001   │         │   Port 3000  │         │   Port 8000  │
    └──────────────┘         └──────────────┘         └──────────────┘         └──────┬───────┘
                                                                                       │
                                                              ┌────────────────────────┘
                                                              │
                                                    ┌─────────▼──────────┐
                                                    │     MariaDB        │
                                                    │   (Datos Core)     │
                                                    └────────────────────┘
```

---

## 📦 PROCESO 1: COMPRAS Y RECEPCIÓN DE MP

**Módulos ERPNext:** `BUYING` + `STOCK` + `QUALITY`

### Paso 1.1: Purchase Order
- **Módulo:** BUYING
- **Doctype:** Purchase Order
- **Descripción:** Orden de compra al proveedor
- **Campos clave:** Supplier, Item, Qty, Rate, Required By Date
- **API:** `/api/resource/Purchase Order`

### Paso 1.2: Purchase Receipt
- **Módulo:** BUYING + STOCK
- **Doctype:** Purchase Receipt
- **Descripción:** Recepción física de mercancía
- **Campos clave:** Supplier, Items, Accepted Qty, Rejected Qty, Warehouse

### Paso 1.3: Quality Inspection
- **Módulo:** QUALITY
- **Doctype:** Quality Inspection
- **Template:** "Recepción MP"
- **Parámetros:**
  - Humedad: < 12%
  - Aflatoxinas: Negativo
  - Olor: Normal
  - Color: Normal
- **Resultado:** ✅ Aprobado → Continúa | ❌ Rechazado → Devolución

### Paso 1.4: Batch / Lote MP
- **Módulo:** STOCK
- **Doctype:** Batch
- **Naming:** `ALM-[PROV]-YYYYMMDD-###`
- **Ejemplo:** `ALM-VALLE-07042026-001`
- **Campos:** Batch ID, Item, Mfg Date, Expiry Date, Supplier

### Paso 1.5: Stock Entry (Material Receipt)
- **Módulo:** STOCK
- **Doctype:** Stock Entry
- **Tipo:** Material Receipt
- **Destino:** BODEGA MP PRINCIPAL / RACK-[A1/B1/C1]
- **Acción:** + Inventario MP

---

## ⚙️ PROCESO 2: PRODUCCIÓN (MP → PT)

**Módulos ERPNext:** `MANUFACTURING` + `STOCK` + `QUALITY`

### Paso 2.1: BOM (Bill of Materials)
- **Módulo:** MANUFACTURING
- **Doctype:** BOM
- **Ejemplo "Mix Premium 250g":**
  - Almendra: 62.5g
  - Nuez: 62.5g
  - Pistacho: 62.5g
  - Uva: 62.5g

### Paso 2.2: Work Order
- **Módulo:** MANUFACTURING
- **Doctype:** Work Order
- **Campos:** Production Item, BOM No, Qty to Manufacture, Planned Date
- **Automático:** Calcula MP requerida por BOM

### Paso 2.3: Stock Entry (Material Issue) con FEFO
- **Módulo:** STOCK
- **Doctype:** Stock Entry
- **Tipo:** Material Issue
- **Lógica FEFO:** Implementada en BFF (NestJS)
  - Consulta Batch ordenado por expiry_date ASC
  - Selecciona lotes MP que vencen primero
  - Asigna batch_no manualmente en Stock Entry
- **Descripción:** Descuenta lotes MP específicos de BODEGA MP usando lógica FEFO en BFF

### Paso 2.4: Stock Entry (Material Issue)
- **Módulo:** STOCK
- **Doctype:** Stock Entry
- **Tipo:** Material Issue
- **Acción:** Descuenta lotes MP específicos de BODEGA MP

### Paso 2.5: Job Card
- **Módulo:** MANUFACTURING
- **Doctype:** Job Card
- **Registra:**
  - Tiempo inicio/fin
  - Mermas (scrap)
  - Operario responsable

### Paso 2.6: Quality Inspection PT
- **Módulo:** QUALITY
- **Doctype:** Quality Inspection
- **Template:** "Producción PT"
- **Parámetros:**
  - Peso: 250g ± 5g
  - Sellado: Correcto
  - Etiqueta: Visible
  - Presentación: Sin daños
- **Resultado:** ✅ Aprobado → 2.7 | ❌ Rechazado → Merma

### Paso 2.7: Batch / Lote PT
- **Módulo:** STOCK
- **Doctype:** Batch
- **Naming:** `[SKU]-YYYYMMDD-LETRA`
- **Ejemplo:** `MIXP-07042026-A`
- **Links a:** Lotes MP origen (trazabilidad)

### Paso 2.8: Stock Entry (Manufacture)
- **Módulo:** STOCK
- **Doctype:** Stock Entry
- **Tipo:** Manufacture
- **Entrada:** Unidades producidas (100 - mermas)
- **Calcula:** Costo = (Costo MP + Operación) / Unidades

---

## 🚚 PROCESO 3: ALISTAMIENTO Y DISTRIBUCIÓN

**Módulos ERPNext:** `STOCK` + `SELLING` + `ASSETS` (Empaques)

### Paso 3.1: Pick List / Alistamiento
- **Módulo:** STOCK
- **Doctype:** Pick List (Tipo: Delivery)
- **Alistador:** Prepara productos por lote (FEFO)
- **Empaque:** Canastillas/bolsas/cajas según pedido

### Paso 3.2: Packing Slip + Revisión
- **Módulo:** SELLING
- **Doctype:** Packing Slip
- **Revisor:** Verifica cantidades y lotes
- **Firmas:** Digital Alistador + Revisor
- **Empaques:** Asignación canastillas retornables (#001, #002...)

### Paso 3.3: Delivery Note
- **Módulo:** SELLING
- **Doctype:** Delivery Note
- **Incluye:** Lista lotes específicos, conductor, vehículo
- **Salida:** QR/Documento impreso

### Paso 3.4: Delivery Trip (Ruta Optimizada)
- **Módulo:** STOCK
- **Doctype:** Delivery Trip
- **Fase:** 2 (Post Go-Live)
- **Optimiza:** Secuencia entregas 17 módulos por zona

### Paso 3.5: Stock Entry (Material Transfer)
- **Módulo:** STOCK
- **Doctype:** Stock Entry
- **Tipo:** Material Transfer
- **Movimiento:** BODEGA PT → MÓDULO [1-17]

### Paso 3.6: Recepción en Módulo
- **Módulo:** SELLING + STOCK
- **Doctype:** Delivery Note (Status: Completed)
- **Vendedor:** Cuenta, verifica lotes, firma digital/QR
- **Confirma:** Empaques retornables recibidos

---

## 💰 PROCESO 4: VENTAS Y FACTURACIÓN

**Módulos ERPNext:** `SELLING` + `ACCOUNTS` + `STOCK`

### Flujo A: Venta a Módulo (Reposición Interna)
```
STOCK TRANSFER → Módulo pide a Bodega
Tipo: Material Transfer
S_warehouse: Módulo X
T_warehouse: Bodega PT
```

### Flujo B: Venta Directa (Cliente Externo)
#### Paso 4.1B: POS Invoice
- **Módulo:** SELLING
- **Doctype:** POS Invoice
- **Lote:** FEFO automático
- **Price List:** Mayorista/Minorista según cliente

### Paso 4.2: Sales Invoice
- **Módulo:** SELLING + ACCOUNTS
- **Doctype:** Sales Invoice
- **Cliente:** "Módulo X" (Flujo A) o "Marina Rodriguez" (Flujo B)
- **Items:** Lotes específicos vendidos

### Paso 4.3: Facturación Electrónica DIAN
- **Módulo:** ACCOUNTS + App DIAN Colombia
- **Fase:** 0/2 (Requiere investigación)
- **Genera:**
  - CUFE (Código Único de Factura Electrónica)
  - QR Code validación
  - Envío automático DIAN + Email cliente

### Paso 4.4: Descuento Stock + Empaques
- **Módulo:** STOCK (Stock Ledger) + ASSETS
- **Acciones:**
  - Descuenta unidades del lote específico del Módulo
  - Registra canastillas/cajas entregadas (deben retornar)

---

## 🔁 PROCESOS PARALELOS Y EXCEPCIONES

### Mermas Producción
| Campo | Valor |
|-------|-------|
| Trigger | Rechazo en Job Card o Quality Inspection |
| Doctype | Stock Entry (Scrap) |
| Acción | Descuento con motivo, Batch → Inactive |

### Mermas Bodega
| Campo | Valor |
|-------|-------|
| Trigger | Daño físico o Vencimiento |
| Doctype | Stock Entry (Material Issue) |
| Motivo | Rotura / Vencimiento |
| Estado | Batch → Expired |

### Devoluciones Cliente
| Campo | Valor |
|-------|-------|
| Trigger | Cliente devuelve producto |
| Doctype | Sales Return |
| Proceso | Inspección calidad → Reintegro o Merma |
| Nota | Crédito o reemplazo |

### Transferencia Entre Módulos
| Campo | Valor |
|-------|-------|
| Flujo | Módulo A → Módulo B |
| Doctype | Stock Entry (Material Transfer) |
| Control | Firma origen y destino |

### Conteo Cíclico
| Campo | Valor |
|-------|-------|
| Frecuencia | Periódico (semanal/mensual) |
| Doctype | Stock Reconciliation |
| Resultado | Ajusta diferencias, investiga mermas |

---

## 🔗 Cadena de Trazabilidad

```
PROVEEDOR X
     │
     ▼
┌─────────┐     ┌─────────┐     ┌─────────┐     ┌─────────┐
│   PO    │────▶│   PR    │────▶│   QI    │────▶│ BATCH   │
│  #001   │     │  #001   │     │  OK     │     │ ALM-001 │
└─────────┘     └─────────┘     └─────────┘     └────┬────┘
                                                     │
     ┌───────────────────────────────────────────────┘
     │
     ▼
┌─────────┐     ┌─────────┐     ┌─────────────────┐     ┌─────────┐
│   BOM   │────▶│   WO    │────▶│ STOCK ENTRY     │────▶│  ISSUE  │
│Mix 250g │     │  #001   │     │ (Material Issue)│     │ (6.25kg)│
└─────────┘     └─────────┘     │   FEFO en BFF   │     └─────────┘
                               └─────────────────┘
                                     │
     ┌───────────────────────────────┘
     │
     ▼
┌─────────┐     ┌─────────┐     ┌─────────┐     ┌─────────┐
│   QI    │────▶│  BATCH  │────▶│ MANUF   │────▶│  BODEGA │
│  PT OK  │     │ MIX-001 │     │  #001   │     │   PT    │
└─────────┘     └────┬────┘     └─────────┘     └────┬────┘
                    │                                │
     ┌──────────────┘                                │
     │                                               │
     ▼                                               ▼
┌─────────┐     ┌─────────┐     ┌─────────┐     ┌─────────┐
│ PACKING │────▶│ DELIVERY│────▶│TRANSFER │────▶│ MÓDULO  │
│  SLIP   │     │  NOTE   │     │  TO M3  │     │    3    │
└─────────┘     └────┬────┘     └────┬────┘     └────┬────┘
                     │               │               │
                     │               ▼               │
                     │          ┌─────────┐          │
                     │          │   POS   │◀─────────┘
                     │          │  SALE   │
                     │          │ MIX-001 │
                     │          └────┬────┘
                     │               │
                     ▼               ▼
               ┌─────────┐     ┌─────────┐
               │ CUSTOMER│     │  TRAZA  │
               │ Marina R│     │ COMPLETA│
               └─────────┘     └─────────┘
```

**Traza Completa:** `ALM-001 → MIX-001 → Módulo 3 → Cliente Marina`

---

## 📊 Módulos ERPNext por Proceso

| Proceso | Módulos | Doctypes Principales |
|---------|---------|----------------------|
| **1. Compras** | BUYING, STOCK, QUALITY | Purchase Order, Purchase Receipt, Quality Inspection, Batch |
| **2. Producción** | MANUFACTURING, STOCK, QUALITY | BOM, Work Order, Job Card, Stock Entry (Material Issue + Manufacture) |
| **3. Distribución** | STOCK, SELLING, ASSETS | Delivery Note, Packing Slip, Delivery Trip, Stock Transfer |
| **4. Ventas** | SELLING, ACCOUNTS, STOCK | POS Invoice, Sales Invoice, Payment Entry, Stock Ledger |

---

## 📅 Fases de Implementación

### FASE 0: Preparación (Semana -1)
**Status:** ✅ Configuración

| # | Tarea | Responsable | Duración |
|---|-------|-------------|----------|
| 0.1 | Definir arquitectura Módulos (Warehouses vs Customers) | Arquitecto ERP | 2h |
| 0.2 | Mapeo ubicaciones físicas (Racks A1, B1, P1...) | Bodeguista + Admin | 4h |
| 0.3 | Configurar Price Lists (Mayorista/Minorista) | Admin ERP | 3h |
| 0.4 | Investigar App DIAN Colombia | Integrador | 8h |
| 0.5 | Definir Naming Series de Lotes | Admin ERP | 2h |
| 0.6 | Crear Plantillas Quality Inspection | Jefe Calidad | 4h |

### FASE 1: Go-Live (Semanas 1-2)
**Status:** 🚀 Operación Básica

| # | Tarea | Validación |
|---|-------|------------|
| 1.1 | Cargar 122 Items (MP + PT) | Excel 100% importado |
| 1.2 | Crear 20+ BOMs | Jefe producción valida |
| 1.3 | Inventario físico con lotes | Diferencia < 2% vs Excel |
| 1.4 | Capacitación 4 roles | 4/4 aprueban prueba |
| 1.5 | Piloto Módulo 3 (3 días) | Sin discrepancias stock |

### FASE 2: Estabilización (Semanas 3-4)
**Status:** ⚡ Optimización

| # | Tarea | Módulo ERPNext |
|---|-------|----------------|
| 2.1 | Implementar Pick List formal (Proceso 3) | STOCK: Pick List (Delivery) |
| 2.2 | Configurar Delivery Trip | STOCK: Delivery Trip |
| 2.3 | Rollout módulos 1-2, 4-17 | STOCK: Warehouse |
| 2.4 | Integración DIAN (si aplica) | ACCOUNTS + App DIAN |
| 2.5 | Alertas stock bajo | STOCK: Reorder Level |
| 2.6 | Reportes mermas | MANUFACTURING: Scrap % |

### FASE 3: Optimización (Meses 2-3)
**Status:** 📈 Mejoras

| # | Tarea | Impacto |
|---|-------|---------|
| 3.1 | Tracking empaques retornables | ASSETS: Canastillas |
| 3.2 | Manejo productos Frescos (F) | QUALITY: Shelf Life |
| 3.3 | Dashboard ejecutivo | Next.js + ERPNext |
| 3.4 | Integración bancaria | ACCOUNTS: Bank Reconciliation |
| 3.5 | App móvil vendedores | Frappe Mobile / PWA |
| 3.6 | Rentabilidad por producto | ACCOUNTS: Profitability Analysis |

### FASE 4: Escalamiento (Meses 4-6)
**Status:** 🚀 Innovación

| # | Tarea | Tecnología |
|---|-------|------------|
| 4.1 | Predicción demanda | ML en BFF |
| 4.2 | IoT en bodega | Sensores temp/humedad |
| 4.3 | Fidelización clientes | CRM: Loyalty Program |
| 4.4 | E-commerce B2B | Next.js Portal |
| 4.5 | Auto-reorder proveedores | BUYING: Automation |

---

## ✅ Validación de Cobertura

| Requerimiento | Estado | Cobertura |
|---------------|--------|-----------|
| Recepción MP con lotes | ✅ | 100% |
| Inspección calidad MP | ✅ | 100% |
| Producción MP→PT con lotes | ✅ | 100% |
| Mermas en producción | ✅ | 100% |
| Alistamiento/Picking | ✅ | 100% |
| Distribución a 17 módulos | ✅ | 100% |
| Trazabilidad completa | ✅ | 100% |
| Ventas POS con lotes | ✅ | 100% |
| Facturación DIAN | ⚠️ | 80% (requiere app) |
| Empaques retornables | ✅ | 100% (Fase 3) |
| Productos Frescos (F) | ✅ | 100% (Fase 3) |
| Route optimization | ✅ | 100% (Fase 2) |
| Precios por tipo cliente | ✅ | 100% |

**Cobertura Total: 95%** (DIAN es variable externa)

---

## 🚨 Riesgos y Mitigación

| Riesgo | Probabilidad | Mitigación |
|--------|--------------|------------|
| App DIAN incompatible | Media | Plan B: Facturación manual primer mes + SIA temporal |
| Resistencia al cambio | Alta | Capacitación intensiva + incentivos + supervisor digital |
| Caos inventario inicial | Media | 2 personas extra por 1 semana solo para inventario físico |
| Proveedores sin etiquetas | Baja | Imprimir etiquetas en recepción (mejorar en Fase 3) |

---

## 📝 Checklist Pre-Go-Live

### FASE 0 (Antes de arrancar)
- [ ] Módulos definidos como Warehouses (no Customers)
- [ ] Price Lists configurados (Mayorista/Minorista)
- [ ] Naming Series lotes configurado
- [ ] Quality Inspection Templates creados
- [ ] Racks físicos mapeados (A1, A2, B1, P1, P2...)
- [ ] App DIAN investigada (o plan B definido)

### FASE 1 (Go-Live)
- [ ] 122 Items cargados en ERP
- [ ] 20+ BOMs creados y validados
- [ ] Inventario físico con lotes etiquetados
- [ ] Stock inicial cargado en ERP
- [ ] Capacitación completada (4 roles)
- [ ] Piloto Módulo 3 exitoso (3 días sin errores)

### FASE 2+ (Post-Go-Live)
- [ ] Rollout gradual módulos 1-2, 4-17
- [ ] Delivery Trip habilitado
- [ ] DIAN integrada (si aplica)
- [ ] Empaques retornables (Fase 3)
- [ ] Dashboard ejecutivo (Fase 3)

---

**Documento creado:** 2026-04-07  
**Versión:** 1.0  
**Autor:** ERP Implementation Team

---

# 📊 DIAGRAMA RESUMIDO

```
                    ┌─────────────────┐
                    │   PROVEEDOR     │
                    └────────┬────────┘
                             │
          ┌──────────────────┴──────────────────┐
          │         PROCESO 1: COMPRAS        │
          │     Módulos: BUYING + STOCK       │
          │                                   │
          │   PO → Recepción → Calidad → Lote │
          │  1.1    1.2       1.3     1.4     │
          └──────────────────┬──────────────────┘
                             │
                             ▼
                ┌─────────────────────┐
                │   📦 BODEGA MP        │
                │   Lotes: ALM-001...   │
                └──────────┬──────────┘
                           │
          ┌────────────────┴────────────────┐
          │      PROCESO 2: PRODUCCIÓN      │
          │  Módulos: MANUFACTURING + STOCK │
          │                                 │
          │   BOM → Work Order → Stock Entry (Material Issue)  │
          │  2.1     2.2              2.3 (FEFO en BFF)         │
          │                                 │
          │   Consumo MP → Job Card → Lote│
          │    2.4        2.5      2.7      │
          │         ↓ 2.6 Calidad PT        │
          └────────────────┬────────────────┘
                           │
                           ▼
                ┌─────────────────────┐
                │   📦 BODEGA PT        │
                │   Lotes: MIX-001...   │
                └──────────┬──────────┘
                           │
          ┌────────────────┴────────────────┐
          │      PROCESO 3: DISTRIBUCIÓN      │
          │      Módulos: SELLING + STOCK     │
          │                                 │
          │   Alistamiento → Packing        │
          │    3.1           3.2            │
          │          ↓                      │
          │       Delivery Note             │
          │          3.3                    │
          │          ↓                      │
          │   Transferencia → Recepción   │
          │      3.5            3.6         │
          └────────────────┬────────────────┘
                           │
                           ▼
              ┌─────────────────────────┐
              │   🏪 17 MÓDULOS          │
              │   Módulo 1 → Módulo 17   │
              │   (Warehouses)            │
              └───────────┬─────────────┘
                          │
       ┌──────────────────┴──────────────────┐
       │           PROCESO 4: VENTAS           │
       │      Módulos: SELLING + ACCOUNTS      │
       │                                       │
       │  ┌──────────────────────────┐         │
       │  │  FLUJO A: Reposición     │         │
       │  │  Módulo X pide a Bodega  │         │
       │  │  Material Transfer       │         │
       │  └──────────────────────────┘         │
       │                                       │
       │  ┌──────────────────────────┐         │
       │  │  FLUJO B: Venta Directa  │         │
       │  │  POS Invoice → Cliente   │         │
       │  │  + Factura DIAN (Fase 2) │         │
       │  └──────────────────────────┘         │
       │                                       │
       │   Stock Ledger: Descuenta automático  │
       └──────────────────┬──────────────────┘
                          │
                          ▼
              ┌─────────────────────────┐
              │    👤 CLIENTE FINAL      │
              │  (Trazabilidad completa) │
              └─────────────────────────┘
```

## 🔗 Trazabilidad en 4 Pasos

```
ALM-001 (MP Proveedor X)
    │
    ▼
MIX-001 (PT Producción) ←── Links a MP usados
    │
    ▼
MÓDULO 3 (Despacho)
    │
    ▼
VENTA (Cliente Marina)
```

## 📦 Módulos ERPNext por Proceso

| Proceso | Módulos | Doctypes Clave |
|---------|---------|----------------|
| 1. Compras | BUYING, STOCK | Purchase Order, Purchase Receipt, Batch |
| 2. Producción | MANUFACTURING, STOCK | BOM, Work Order, Job Card, Stock Entry (Material Issue + Manufacture) |
| 3. Distribución | SELLING, STOCK | Delivery Note, Packing Slip, Transfer |
| 4. Ventas | SELLING, ACCOUNTS | POS Invoice, Sales Invoice, Payments |
