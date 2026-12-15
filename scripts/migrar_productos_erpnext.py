import requests
import pandas as pd
import re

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
