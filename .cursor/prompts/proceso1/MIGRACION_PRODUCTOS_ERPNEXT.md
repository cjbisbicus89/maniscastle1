# MIGRACIÓN DE PRODUCTOS A ERPNext - SCRIPT COMPLETO

## OBJETIVO
Crear un script de Python para migrar los productos de los CSVs de Manis Castle a ERPNext usando el endpoint POST /api/resource/Item.

## FUENTE DE DATOS

### 1. Inventario MP .csv (Materia Prima)
- **Ubicación:** `c:\ERP\documentation\Inventario MP .csv`
- **Productos:** 36 productos de materia prima
- **Delimitador:** `;` (punto y coma)
- **Estructura:** Tipo | Producto | Base | Valor | Total | 1 | 2 | ... | 31 | TOTAL

### 2. Inventario Stock.csv (Productos Terminados)
- **Ubicación:** `c:\ERP\documentation\Inventario Stock.csv`
- **Productos:** 87 productos terminados
- **Delimitador:** `;` (punto y coma)
- **Estructura:** Codigo | Item | Producto | Base | Valor | Total | SUMA | 1 | 2 | ... | 31 | TOTAL

---

## ENDPOINT ERPNext VALIDADO

**Endpoint:** POST `http://localhost:8000/api/resource/Item`

**Autenticación:**
```python
session = requests.Session()
login_data = {'usr': 'Administrator', 'pwd': 'admin'}
session.post('http://localhost:8000/api/method/login', json=login_data)
```

---

## MAPEO DE CAMPOS VALIDADO (100%)

### Campos Obligatorios del Doctype Item

| Campo | Tipo | Obligatorio | Valor |
|-------|------|------------|-------|
| **item_code** | Data | ✅ Sí | Código único del producto |
| **item_name** | Data | ✅ Sí | Nombre del producto |
| **item_group** | Link | ✅ Sí | Grupo de items (debe existir) |
| **stock_uom** | Link | ✅ Sí | Unidad de medida (debe existir) |

### Item Groups Existentes en ERPNext
- "Todos los grupos de artículos"
- "Productos"
- "Materia prima"
- "Servicios"
- "Sub-Ensamblajes"
- "Consumible"

### UOMs Existentes en ERPNext
- "Unidad(es)"
- "Box"
- "Nos."
- "Pair"
- "Set"
- "Meter"
- "Centimeter"
- "Foot"
- etc.

---

## MAPEO PARA MATERIA PRIMA (MP)

| Campo CSV | Campo ERPNext | Lógica |
|-----------|---------------|--------|
| **Tipo** | **description** | "Empaque: Paquete" o "Empaque: Caja" |
| **Producto** | **item_name** | Nombre del producto (ej: "Almendra Dulce x 3 kilos") |
| **Producto** | **item_code** | Generar código: "MP-" + slug del nombre (ej: "MP-ALM-DUL-3KG") |
| **-** | **item_group** | "Materia prima" (existe en ERPNext) |
| **-** | **stock_uom** | "Nos." (existe en ERPNext) |
| **Valor/Valor Base** | **standard_rate** | Precio de compra (quitar $ y puntos de miles) |
| **-** | **is_stock_item** | 1 (default) |
| **-** | **include_item_in_manufacturing** | 1 (materia prima para manufactura) |
| **-** | **is_purchase_item** | 1 (se compra) |
| **-** | **is_sales_item** | 0 (no se vende) |

### Ejemplo MP

**CSV:** Paquete | Almendra Dulce x 3 kilos | $15,700

**Request:**
```json
{
  "item_code": "MP-ALM-DUL-3KG",
  "item_name": "Almendra Dulce x 3 kilos",
  "item_group": "Materia prima",
  "stock_uom": "Nos.",
  "description": "Empaque: Paquete",
  "standard_rate": 15700,
  "is_stock_item": 1,
  "include_item_in_manufacturing": 1,
  "is_purchase_item": 1,
  "is_sales_item": 0
}
```

---

## MAPEO PARA PRODUCTOS TERMINADOS (PT)

| Campo CSV | Campo ERPNext | Lógica |
|-----------|---------------|--------|
| **Código** (ej: "001.") | **item_code** | Mapeo por categoría: "Dlc-001", "FtS-002", etc. |
| **Item** (Crl/Dlc/FtS) | **item_group** | Crear Item Groups: Cereales, Dulces, Frutos Secos, Galletas, Maní, Snacks, Turrones |
| **Producto** | **item_name** | Nombre del producto (ej: "Aros frúrales 250 LB") |
| **-** | **stock_uom** | "Nos." (default) |
| **Valor/Valor Base** | **standard_rate** | Precio de venta (quitar $ y puntos de miles) |
| **-** | **is_stock_item** | 1 (default) |
| **-** | **include_item_in_manufacturing** | 0 (producto terminado) |
| **-** | **is_purchase_item** | 0 (no se compra) |
| **-** | **is_sales_item** | 1 (se vende) |

### Mapeo de Categorías PT

| Prefijo CSV | Categoría ERPNext | Item Group a Crear |
|-------------|-------------------|-------------------|
| Crl | Cereales | "Cereales" |
| Dlc | Dulces | "Dulces" |
| FtS | Frutos Secos | "Frutos Secos" |
| Gll | Galletas | "Galletas" |
| Mn | Maní | "Maní" |
| Snk | Snacks | "Snacks" |
| Trn | Turrones | "Turrones" |

### Ejemplo PT

**CSV:** 001. | Dlc | Almendra Dulce (8 und) | $1,618

**Request:**
```json
{
  "item_code": "Dlc-001",
  "item_name": "Almendra Dulce (8 und)",
  "item_group": "Dulces",
  "stock_uom": "Nos.",
  "standard_rate": 1618,
  "is_stock_item": 1,
  "include_item_in_manufacturing": 0,
  "is_purchase_item": 0,
  "is_sales_item": 1
}
```

---

## SCRIPT DE MIGRACIÓN

```python
import requests
import pandas as pd
import re
from slugify import slugify

# Configuración
ERPNEXT_URL = "http://localhost:8000"
CSV_MP_PATH = "c:/ERP/documentation/Inventario MP .csv"
CSV_PT_PATH = "c:/ERP/documentation/Inventario Stock.csv"

# Login a ERPNext
session = requests.Session()
login_data = {'usr': 'Administrator', 'pwd': 'admin'}
login_response = session.post(f'{ERPNEXT_URL}/api/method/login', json=login_data)
print(f"Login: {login_response.json()}")

# Función para limpiar precios (formato colombiano: puntos como separadores de miles)
def clean_price(price_str):
    if pd.isna(price_str) or price_str == '-' or price_str == '':
        return 0
    # Quitar espacios, $ y puntos de miles (formato colombiano)
    cleaned = str(price_str).strip().replace('$', '').replace('.', '').replace(',', '').replace(' ', '')
    try:
        return float(cleaned)
    except:
        return 0

# Función para generar slug
def generate_slug(text):
    # Convertir texto a slug (ej: "Almendra Dulce x 3 kilos" -> "almendra-dulce-x-3-kilos")
    return re.sub(r'[^a-zA-Z0-9\s-]', '', text).lower().replace(' ', '-')

# Mapeo de categorías PT
CATEGORY_MAPPING = {
    'Crl': 'Cereales',
    'Dlc': 'Dulces',
    'FtS': 'Frutos Secos',
    'Gll': 'Galletas',
    'Mn': 'Maní',
    'Snk': 'Snacks',
    'Trn': 'Turrones'
}

# MIGRACIÓN DE MATERIA PRIMA (MP)
print("\n=== MIGRACIÓN DE MATERIA PRIMA (MP) ===")
df_mp = pd.read_csv(CSV_MP_PATH, delimiter=';', skiprows=1)

# Filtrar filas vacías y obtener productos reales
df_mp = df_mp[df_mp['Producto'].notna() & (df_mp['Producto'] != '')]

mp_count = 0
for index, row in df_mp.iterrows():
    try:
        tipo = row['Tipo'] if pd.notna(row['Tipo']) and row['Tipo'] != '' else ''
        producto = row['Producto']
        valor = clean_price(row['Valor'])
        
        # Estandarizar casing de tipo
        tipo_estandarizado = tipo.capitalize() if tipo else ''
        
        # Generar item_code
        slug = generate_slug(producto)
        item_code = f"MP-{slug}"
        
        # Mapear tipo a description (solo si tiene valor)
        description = f"Empaque: {tipo_estandarizado}" if tipo_estandarizado else producto
        
        # Crear Item
        item_data = {
            "item_code": item_code,
            "item_name": producto,
            "item_group": "Materia prima",
            "stock_uom": "Nos.",
            "description": description,
            "standard_rate": valor,
            "is_stock_item": 1,
            "include_item_in_manufacturing": 1,
            "is_purchase_item": 1,
            "is_sales_item": 0
        }
        
        response = session.post(f'{ERPNEXT_URL}/api/resource/Item', json=item_data)
        if response.status_code == 200:
            print(f"✅ MP {mp_count + 1}: {item_code} - {producto}")
            mp_count += 1
        else:
            print(f"❌ Error {item_code}: {response.text}")
    except Exception as e:
        print(f"❌ Error procesando MP {index}: {e}")

print(f"\nTotal MP migrados: {mp_count}/36")

# MIGRACIÓN DE PRODUCTOS TERMINADOS (PT)
print("\n=== MIGRACIÓN DE PRODUCTOS TERMINADOS (PT) ===")
df_pt = pd.read_csv(CSV_PT_PATH, delimiter=';', skiprows=1)

# Filtrar filas vacías y obtener productos reales
df_pt = df_pt[df_pt['Producto'].notna() & (df_pt['Producto'] != '')]

# Crear Item Groups para PT si no existen
item_groups_needed = set(CATEGORY_MAPPING.values())
for group in item_groups_needed:
    try:
        group_data = {
            "doctype": "Item Group",
            "item_group_name": group,
            "is_group": 0
        }
        response = session.post(f'{ERPNEXT_URL}/api/resource/Item Group', json=group_data)
        if response.status_code == 200:
            print(f"✅ Item Group creado: {group}")
    except Exception as e:
        print(f"⚠️ Item Group {group} ya existe o error: {e}")

pt_count = 0
for index, row in df_pt.iterrows():
    try:
        codigo = str(row['Codigo']).replace('.', '')  # Quitar punto final
        item_prefix = row['Item']  # Crl, Dlc, FtS, etc.
        producto = row['Producto']
        valor = clean_price(row['Valor'])
        
        # Mapear categoría
        categoria = CATEGORY_MAPPING.get(item_prefix, 'Productos')
        
        # Crear item_code con prefijo de categoría
        item_code = f"{item_prefix}-{codigo}"
        
        # Crear Item
        item_data = {
            "item_code": item_code,
            "item_name": producto,
            "item_group": categoria,
            "stock_uom": "Nos.",
            "standard_rate": valor,
            "is_stock_item": 1,
            "include_item_in_manufacturing": 0,
            "is_purchase_item": 0,
            "is_sales_item": 1
        }
        
        response = session.post(f'{ERPNEXT_URL}/api/resource/Item', json=item_data)
        if response.status_code == 200:
            print(f"✅ PT {pt_count + 1}: {item_code} - {producto}")
            pt_count += 1
        else:
            print(f"❌ Error {item_code}: {response.text}")
    except Exception as e:
        print(f"❌ Error procesando PT {index}: {e}")

print(f"\nTotal PT migrados: {pt_count}/87")

print(f"\n=== RESUMEN ===")
print(f"MP migrados: {mp_count}/36")
print(f"PT migrados: {pt_count}/87")
print(f"Total migrados: {mp_count + pt_count}/123")
```

---

## REQUISITOS PREVIOS

1. **Python instalado** con librerías:
   - `pip install requests pandas slugify`

2. **ERPNext ejecutándose** en http://localhost:8000

3. **Archivos CSV** en la ubicación correcta:
   - `c:\ERP\documentation\Inventario MP .csv`
   - `c:\ERP\documentation\Inventario Stock.csv`

---

## VALIDACIÓN POST-MIGRACIÓN

Después de ejecutar el script, validar:

1. **Login a ERPNext:** http://localhost:8000
2. **Ir a:** Stock > Item > List
3. **Verificar:**
   - 36 productos de materia prima (item_code empieza con "MP-")
   - 87 productos terminados (item_code empieza con Crl, Dlc, FtS, etc.)
   - Item Groups: Materia prima, Cereales, Dulces, Frutos Secos, Galletas, Maní, Snacks, Turrones
   - Precios (standard_rate) correctos
   - Descripción con "Empaque: Paquete" o "Empaque: Caja" para MP

---

## MANEJO DE ERRORES

**Error: "No se pudo encontrar Grupo de Productos"**
- Solución: Crear los Item Groups antes de migrar

**Error: "Duplicate entry for key PRIMARY"**
- Solución: El item_code ya existe, continuar con el siguiente

**Error: "No se pudo encontrar Unidad de Medida"**
- Solución: Usar "Nos." que existe en ERPNext

---

**Meta:** Script completo para migrar 123 productos (36 MP + 87 PT) de los CSVs a ERPNext con mapeo de campos validado al 100%.
