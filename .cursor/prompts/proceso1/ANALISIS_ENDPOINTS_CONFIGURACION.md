# ANÁLISIS: CONFIGURACIÓN INICIAL + PROCESO 1 - ENDPOINTS REQUERIDOS

**Fecha:** 2026-04-08  
**Análisis de:** CONFIGURACION_INICIAL_MANIS_CASTLE.md + ENDPOINTS_UTILIZADOS_PRUEBAS_2026.md + flujo manisCastle.md (PROCESO 1)

---

## 📋 TABLA COMPLETA DE MAPEO

| # | Paso / Sección | Endpoint Requerido | Descripción en Español | ID ENDPOINTS | Estado |
|---|----------------|-------------------|------------------------|--------------|--------|
| **PRERREQUISITOS (Sin Endpoint API)** |
| 1 | Metadata de trazabilidad | N/A | Crear campos personalizados (`fuente`, `estado_dato`, `requiere_actualizacion`) en ERPNext para rastrear datos sintéticos | - | ❌ **FALTANTE** |
| 2 | Regla de mapeo CSV→ERPNext | N/A | Algoritmo de transformación de códigos CSV (001.) a códigos ERPNext (ALM-001). Procesamiento ETL previo | - | ❌ **FALTANTE** |
| **SECCIÓN 1: PROVEEDORES (SUPPLIER)** |
| 3 | Crear PROVEEDOR FRUTOS SECOS 1 | `POST /api/resource/Supplier` | Crea un proveedor en ERPNext con datos: código SUP-FS-001, tipo Company, grupo "Materia prima", país Colombia, moneda COP | S2 | ✅ **COMPLETO** |
| 4 | Crear PROVEEDOR DULCES 1 | `POST /api/resource/Supplier` | Crea segundo proveedor con código SUP-DLC-001 para categoría dulces | S2 | ✅ **COMPLETO** |
| 5 | Crear PROVEEDOR SNACKS 1 | `POST /api/resource/Supplier` | Crea tercer proveedor con código SUP-SNK-001 para categoría snacks | S2 | ✅ **COMPLETO** |
| **SECCIÓN 3: ALMACENES (WAREHOUSE)** |
| 6 | Crear Bodega MP Principal | `POST /api/resource/Warehouse` | Crea almacén de materia prima con código BOD-MP-001, tipo Warehouse, cuenta contable 149920 - Lifo - MC | S4 | ✅ **COMPLETO** |
| 7 | Crear Bodega PT Principal | `POST /api/resource/Warehouse` | Crea almacén de producto terminado con código BOD-PT-001 | S4 | ✅ **COMPLETO** |
| 8 | Crear Rack A1 - MC | `POST /api/resource/Warehouse` | Crea sub-almacén Rack A1 con parent_warehouse "Bodega MP Principal - MC" | S4 | ✅ **COMPLETO** |
| **SECCIÓN 4: EMPRESA (COMPANY)** |
| 9 | Crear empresa Manis Castle | `POST /api/resource/Company` | Crea la empresa con nombre "manis castle", abreviatura MC, país Colombia, moneda COP, plan contable estándar_colombia | S1 | ✅ **COMPLETO** |
| 10 | Actualizar configuración empresa | `PUT /api/resource/Company/manis castle` | Actualiza cuentas contables default de la empresa para inventarios y stock | #39 | ✅ **COMPLETO** |
| **SECCIÓN 5: PLAN CONTABLE (ACCOUNT)** |
| 11 | Crear cuenta ACTIVO (1) | `POST /api/resource/Account` | Crea cuenta raíz de activos (tipo Group, root_type Asset). Cuenta padre del plan contable | #46 | ✅ **COMPLETO** |
| 12 | Crear cuenta Activo Corriente (11) | `POST /api/resource/Account` | Crea sub-cuenta de activos corrientes con parent_account "1 - ACTIVO - MC" | #46 | ✅ **COMPLETO** |
| 13 | Crear cuenta Inventarios (14) | `POST /api/resource/Account` | Crea cuenta de inventarios con parent_account "11 - Activo Corriente - MC" | #46 | ✅ **COMPLETO** |
| 14 | Crear cuenta Mercancías (1400) | `POST /api/resource/Account` | Crea cuenta de mercancías con parent_account "14 - Inventarios - MC" | #46 | ✅ **COMPLETO** |
| 15 | Crear cuenta Materia Prima (1405) | `POST /api/resource/Account` | Crea cuenta para materia prima con parent_account "1400 - Mercancías - MC" | #46 | ✅ **COMPLETO** |
| 16 | Crear cuenta Producto Terminado (1410) | `POST /api/resource/Account` | Crea cuenta para producto terminado con parent_account "1400 - Mercancías - MC" | #46 | ✅ **COMPLETO** |
| 17 | Crear cuenta Lifo - MC (149920) | `POST /api/resource/Account` | Crea cuenta de stock tipo Lifo con account_number 149920, parent "1410 - Producto Terminado - MC" | #46 | ✅ **COMPLETO** |
| 18 | Crear cuenta PASIVO (2) | `POST /api/resource/Account` | Crea cuenta raíz de pasivos (tipo Group, root_type Liability) | #46 | ✅ **COMPLETO** |
| 19 | Crear cuenta Pasivo Corriente (21) | `POST /api/resource/Account` | Crea sub-cuenta de pasivos corrientes con parent_account "2 - PASIVO - MC" | #46 | ✅ **COMPLETO** |
| 20 | Crear cuenta Cuentas por Pagar (23) | `POST /api/resource/Account` | Crea cuenta de cuentas por pagar con parent_account "21 - Pasivo Corriente - MC" | #46 | ✅ **COMPLETO** |
| 21 | Crear cuenta Proveedores (2300) | `POST /api/resource/Account` | Crea cuenta de proveedores tipo Payable, account_number 2300, parent "23 - Cuentas por Pagar - MC" | #46 | ✅ **COMPLETO** |
| 22 | Crear cuenta Órdenes compra (2330) | `POST /api/resource/Account` | Crea cuenta para órdenes de compra por utilizar, tipo Stock Received But Not Billed | #46 | ✅ **COMPLETO** |
| 23 | Crear cuenta Otros - MC (238095) | `POST /api/resource/Account` | Crea cuenta de pasivo otros con account_number 238095 | #46 | ✅ **COMPLETO** |
| 24 | Crear cuenta Stock Received But Not Billed | `POST /api/resource/Account` | Crea cuenta para stock recibido pero no facturado, parent "2300 - Proveedores - MC" | #46 | ✅ **COMPLETO** |
| 25 | Crear cuenta Inventarios - MC (529915) | `POST /api/resource/Account` | Crea cuenta de activo para inventarios, tipo Stock, account_number 529915 | #46 | ✅ **COMPLETO** |
| **SECCIÓN 6: PLANTILLA CALIDAD (QI TEMPLATE)** |
| 26 | Crear Recepcion Frutos Secos | `POST /api/resource/Quality Inspection Template` | Crea plantilla de inspección de calidad para recepción de materia prima con parámetros: Humedad, Aflatoxinas, Olor, Color | S5 | ✅ **COMPLETO** |
| **SECCIÓN 7: VIDA ÚTIL (SHELF LIFE)** |
| 27 | Configurar shelf life por categoría | N/A (campo en Item) | Campo `shelf_life_in_days` incluido en el body de POST Item. No requiere endpoint separado | - | ⚠️ **PARCIAL** |
| **SECCIÓN 8: LOTES (BATCH)** |
| 28 | Configurar Batch Tracking | N/A - Config sistema | Deshabilitar batch tracking en fase inicial. Configuración manual en ERPNext → Stock Settings | - | ❌ **FALTANTE** |
| **CATÁLOGO DE PRODUCTOS (ITEMS)** |
| 29 | Crear 85 productos terminados | `POST /api/resource/Item` | Crea productos del inventario Stock.csv (ALM-001, ARA-001, etc.) con datos: código, nombre, grupo, UOM, cuentas, almacén | S3 | ✅ **COMPLETO** |
| 30 | Crear 36 materias primas | `POST /api/resource/Item` | Crea productos del inventario MP.csv (MP-ALM-DUL-001, MP-ALM-NAT-001, etc.) como materia prima | S3 | ✅ **COMPLETO** |
| **PROCESO 1: COMPRAS Y RECEPCIÓN MP (flujo manisCastle.md)** |
| 31 | **PASO 1.1** - Purchase Order | `POST /api/resource/Purchase Order` | Crea orden de compra al proveedor. Campos: supplier, transaction_date, company, items (item_code, qty, rate, warehouse), currency | #2 | ✅ **COMPLETO** |
| 32 | **PASO 1.2** - Purchase Receipt | `POST /api/resource/Purchase Receipt` | Crea recepción física de mercancía. Campos: supplier, company, posting_date, purchase_order, items (accepted_qty, rejected_qty, warehouse) | #4 | ✅ **COMPLETO** |
| 33 | **PASO 1.3** - Quality Inspection | `POST /api/resource/Quality Inspection` | Crea inspección de calidad. Campos: inspection_type=Incoming, reference_type=Purchase Receipt, item_code, template, parámetros de calidad | #14 | ✅ **COMPLETO** |
| 34 | **PASO 1.4** - Batch / Lote MP | `POST /api/resource/Batch` | Crea lote de materia prima. Campos: batch_id, item, supplier, manufacturing_date, expiry_date | #24 | ✅ **COMPLETO** |
| 35 | **PASO 1.5** - Stock Entry | `POST /api/resource/Stock Entry` | Crea movimiento de ingreso a bodega. Campos: stock_entry_type=Material Receipt, purpose, company, to_warehouse, items (batch_no) | #59 | ✅ **COMPLETO** |

---

## � DESCRIPCIÓN DETALLADA DE ENDPOINTS

### 🏢 **SUPPLIER (Proveedores)**
```
POST /api/resource/Supplier
```
**Descripción:** Crea un proveedor (suplier) en el sistema ERPNext. Un proveedor representa a una empresa o persona que suministra materias primas o productos. Se utiliza para registrar información de contacto, términos de pago, y datos fiscales de los vendedores.

**Para qué sirve:** 
- Registrar proveedores de frutos secos, dulces y snacks
- Asociar proveedores a órdenes de compra
- Mantener directorio de contactos comerciales
- Control de cuentas por pagar

---

### 🏭 **WAREHOUSE (Almacenes)**
```
POST /api/resource/Warehouse
```
**Descripción:** Crea un almacén o ubicación de almacenamiento en el sistema. Los almacenes representan lugares físicos donde se guarda el inventario (bodegas, racks, estanterías). Pueden ser jerárquicos (almacén padre → sub-almacén).

**Para qué sirve:**
- Definir bodegas de materia prima y producto terminado
- Crear ubicaciones específicas (racks, estanterías)
- Controlar el stock por ubicación
- Organizar la cadena de suministro física

---

### 🏛️ **COMPANY (Empresa)**
```
POST /api/resource/Company
PUT  /api/resource/Company/{nombre}
```
**Descripción:** Gestiona la información de la empresa principal del sistema. Define datos fiscales, moneda, plan contable y cuentas por defecto. Es el registro maestro de la organización.

**Para qué sirve:**
- Configurar "Manis Castle" como empresa principal
- Establecer moneda (COP) y país (Colombia)
- Definir cuentas contables por defecto para operaciones
- Configurar el plan contable estándar

---

### 📊 **ACCOUNT (Cuentas Contables)**
```
POST /api/resource/Account
```
**Descripción:** Crea cuentas en el plan contable de la empresa. Las cuentas representan las categorías financieras donde se registran transacciones (activos, pasivos, ingresos, gastos). Forman la estructura del libro mayor.

**Para qué sirve:**
- Construir el plan contable personalizado
- Crear cuentas de activos (inventarios, mercancías)
- Crear cuentas de pasivos (proveedores, cuentas por pagar)
- Configurar cuentas de stock para valoración de inventario

**Tipos de cuentas creadas:**
- **Activos:** Inventarios, materia prima, producto terminado
- **Pasivos:** Proveedores, órdenes de compra, cuentas por pagar
- **Stock:** Cuentas especiales para control de inventario (LIFO)

---

### 🔬 **QUALITY INSPECTION TEMPLATE (Plantilla de Inspección de Calidad)**
```
POST /api/resource/Quality Inspection Template
```
**Descripción:** Define un conjunto predefinido de parámetros de calidad que se aplicarán al inspeccionar materias primas. Crea una plantilla reusable para evaluar características como humedad, aflatoxinas, olor, color.

**Para qué sirve:**
- Estandarizar el control de calidad de recepciones
- Definir criterios de aceptación/rechazo de materias primas
- Automatizar la creación de inspecciones de calidad
- Garantizar calidad de frutos secos y materias primas

---

### 📦 **ITEM (Productos)**
```
POST /api/resource/Item
```
**Descripción:** Crea un producto o artículo en el catálogo de inventario. Un item puede ser materia prima, producto terminado, o servicio. Contiene información de código, nombre, unidad de medida, cuentas contables y almacén por defecto.

**Para qué sirve:**
- Registrar los 85 productos terminados (ALM-001, ARA-001, etc.)
- Registrar las 36 materias primas (MP-ALM-DUL-001, etc.)
- Configurar cuentas contables por producto
- Definir vida útil (shelf life) por categoría

---

### 📋 **PURCHASE ORDER (Orden de Compra)**
```
POST /api/resource/Purchase Order
```
**Descripción:** Crea una orden de compra formal dirigida a un proveedor. Documento que solicita la entrega de materiales con cantidades, precios y fechas específicas. Es el inicio del proceso de compras.

**Para qué sirve:**
- Solicitar materia prima a proveedores
- Negociar precios y cantidades
- Planificar recepciones de inventario
- Generar compromisos de pago (pasivos)

**Campos clave:**
- Proveedor, fecha, empresa
- Items (código, cantidad, precio, almacén destino)
- Moneda (COP), impuestos, totales

---

### 📥 **PURCHASE RECEIPT (Recepción de Compra)**
```
POST /api/resource/Purchase Receipt
```
**Descripción:** Registra la recepción física de mercancía del proveedor. Confirma que los materiales llegaron al almacén con cantidades aceptadas y rechazadas. Vincula la orden de compra con el ingreso físico.

**Para qué sirve:**
- Confirmar llegada de materiales
- Registrar cantidades aceptadas vs rechazadas
- Iniciar proceso de control de calidad
- Actualizar stock disponible (entrada a bodega)

---

### 🔍 **QUALITY INSPECTION (Inspección de Calidad)**
```
POST /api/resource/Quality Inspection
```
**Descripción:** Crea un registro de inspección de calidad para verificar que los materiales recibidos cumplan con los estándares. Evalúa parámetros físicos y químicos según la plantilla definida.

**Para qué sirve:**
- Verificar calidad de materias primas recibidas
- Controlar parámetros: humedad, aflatoxinas, olor, color
- Aprobar o rechazar lotes de materia prima
- Generar trazabilidad de calidad

---

### 🏷️ **BATCH (Lotes)**
```
POST /api/resource/Batch
```
**Descripción:** Crea un número de lote para agrupar unidades de un mismo producto recibidas en una misma recepción. Permite trazabilidad completa del origen a la venta.

**Para qué sirve:**
- Identificar lotes de materia prima recibidos
- Registrar fecha de fabricación y vencimiento
- Vincular lote con proveedor específico
- Trazabilidad de calidad y reclamos

---

### 🔄 **STOCK ENTRY (Movimiento de Stock)**
```
POST /api/resource/Stock Entry
```
**Descripción:** Registra cualquier movimiento de inventario (entradas, salidas, transferencias). En el proceso de compras, se usa como "Material Receipt" para ingresar la mercancía a la bodega definitiva.

**Para qué sirve:**
- Ingresar materia prima a bodega tras recepción
- Actualizar cantidades en sistema
- Vincular lote con ubicación física
- Registrar valoración de inventario

**Tipos de movimiento:**
- `Material Receipt`: Ingreso de compras
- `Material Issue`: Salida de materiales
- `Manufacture`: Producción
- `Repack`: Reempaque

---

### 🔐 **LOGIN (Autenticación)**
```
POST /api/method/login
```
**Descripción:** Endpoint de autenticación de ERPNext para obtener una sesión válida. Permite a usuarios iniciar sesión con credenciales y obtener cookies de sesión para llamadas subsiguientes.

**Para qué sirve:**
- Autenticar usuario antes de operaciones API
- Obtener sesión válida (sid cookie)
- Autorizar acceso a recursos protegidos
- Mantener seguridad en integraciones

---

## �📊 RESUMEN DE COBERTURA

### Por Estado:

| Estado | Cantidad | % | Descripción |
|--------|----------|---|-------------|
| ✅ **COMPLETO** | 31 | 89% | Endpoint disponible en ENDPOINTS_UTILIZADOS_PRUEBAS_2026.md |
| ⚠️ **PARCIAL** | 1 | 3% | Funcionalidad incluida en otro endpoint (no requiere separado) |
| ❌ **FALTANTE** | 3 | 8% | Requiere configuración manual previa en ERPNext |
| **TOTAL** | **35** | **100%** | |

### Por Categoría:

| Categoría | Pasos | Con Endpoint | Sin Endpoint | Cobertura |
|-----------|-------|--------------|--------------|-----------|
| Configuración Inicial | 28 | 24 | 4 | 86% |
| Catálogo Productos | 2 | 2 | 0 | 100% ✅ |
| Proceso 1 (Compras) | 5 | 5 | 0 | 100% ✅ |
| **TOTAL** | **35** | **31** | **4** | **89%** |

---

## 🔍 DETALLE DE PASOS SIN ENDPOINT

### 1. METADATA DE TRAZABILIDAD ❌
- **Qué es:** Campos personalizados para marcar datos como "sintéticos" o "temporales"
- **Por qué no tiene endpoint:** Son Custom Fields de ERPNext que deben crearse manualmente antes
- **Cómo crear:** ERPNext → Customization → Custom Fields → Crear 3 campos: `fuente`, `estado_dato`, `requiere_actualizacion`
- **Cuándo:** ANTES de ejecutar el script de carga

### 2. MAPEO CSV → ERPNext ❌
- **Qué es:** Algoritmo que transforma códigos del CSV (001., 002.) a códigos ERPNext (ALM-001, ALM-002)
- **Por qué no tiene endpoint:** Es lógica de procesamiento, no una llamada API
- **Dónde va:** En el script PowerShell de carga, antes de hacer POST a los endpoints

### 3. CONFIGURACIÓN BATCH TRACKING ❌
- **Qué es:** Deshabilitar el seguimiento de lotes en fase inicial
- **Por qué no tiene endpoint:** Es configuración del sistema ERPNext, no un recurso API
- **Cómo configurar:** ERPNext → Stock Settings → Desmarcar "Enable Batch Tracking"
- **Cuándo:** ANTES de ejecutar el script de carga

### 4. SHELF LIFE (Vida útil) ⚠️
- **Qué es:** Configurar días de vida útil por categoría (Frutos Secos: 365 días, Dulces: 180 días)
- **Por qué es parcial:** No requiere endpoint separado. Se incluye como campo `shelf_life_in_days` en el body de POST Item
- **Cómo se usa:** Cada POST a Item incluye `"shelf_life_in_days": 365` según la categoría

---

## 📋 ENDPOINTS UTILIZADOS (13 endpoints distintos)

### Configuración Inicial:
1. `POST /api/resource/Supplier` - Crear proveedores
2. `POST /api/resource/Warehouse` - Crear almacenes
3. `POST /api/resource/Company` - Crear empresa
4. `PUT /api/resource/Company/manis castle` - Actualizar empresa
5. `POST /api/resource/Account` - Crear cuentas contables
6. `POST /api/resource/Quality Inspection Template` - Crear plantilla calidad
7. `POST /api/resource/Item` - Crear productos

### Proceso 1 (Flujo Compras):
8. `POST /api/resource/Purchase Order` - Orden de compra
9. `POST /api/resource/Purchase Receipt` - Recepción física
10. `POST /api/resource/Quality Inspection` - Inspección calidad
11. `POST /api/resource/Batch` - Crear lote
12. `POST /api/resource/Stock Entry` - Ingreso a bodega

### Autenticación:
13. `POST /api/method/login` - Login de usuario

---

## ✅ VEREDICTO FINAL

### Cobertura API: **89% (31 de 35 pasos)**

**Con endpoint completo:** 31 pasos (89%)  
**Sin endpoint (config manual):** 3 pasos (8%)  
**Parcial (incluido en otro):** 1 paso (3%)

### Próximos pasos sugeridos:

1. ✅ **Listo para ejecutar:** Proceso 1 (Compras) y Catálogo de productos
2. ⚠️ **Requiere acción previa:** Crear Custom Fields en ERPNext
3. ⚠️ **Requiere acción previa:** Deshabilitar Batch Tracking
4. ⚠️ **Requiere desarrollo:** Implementar lógica de mapeo CSV en script

**Conclusión:** El proceso está 89% cubierto por endpoints. Solo faltan configuraciones manuales previas en ERPNext y la lógica de transformación de códigos.

---

*Documento generado: 2026-04-08*  
*Fuentes: CONFIGURACION_INICIAL_MANIS_CASTLE.md + ENDPOINTS_UTILIZADOS_PRUEBAS_2026.md + flujo manisCastle.md*
