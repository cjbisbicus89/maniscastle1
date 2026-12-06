#!/usr/bin/env python3
"""
📚 Documenter → Auto-Generator (Agente 13)
Misión: Genera documentación de usuario final mientras programan
Responsabilidad crítica: Crear valor mientras trabaja
"""

import os
import json
import re
import ast
from typing import Dict, List, Any, Optional, Tuple
from dataclasses import dataclass, asdict
from datetime import datetime
from pathlib import Path
import subprocess
import inspect

@dataclass
class DocumentationSection:
    """Sección de documentación"""
    title: str
    content: str
    section_type: str  # overview, api, guide, tutorial, reference
    file_path: str
    last_updated: datetime

@dataclass
class APIEndpoint:
    """Endpoint de API documentado"""
    path: str
    method: str
    description: str
    parameters: List[Dict[str, Any]]
    responses: List[Dict[str, Any]]
    example_request: Optional[str] = None
    example_response: Optional[str] = None

@dataclass
class ComponentDoc:
    """Documentación de componente"""
    name: str
    component_type: str  # react_component, nestjs_service, etc.
    description: str
    props: List[Dict[str, Any]]
    methods: List[Dict[str, Any]]
    examples: List[str]

class Documenter:
    """Generador automático de documentación"""
    
    def __init__(self, project_root: str = "c:/ERP"):
        self.project_root = Path(project_root)
        self.docs_dir = self.project_root / "docs"
        self.api_docs_dir = self.docs_dir / "api"
        self.user_docs_dir = self.docs_dir / "user-guide"
        self.dev_docs_dir = self.docs_dir / "developer"
        
        # Crear directorios de documentación
        self._create_docs_structure()
        
        # Patrones para extraer documentación
        self.comment_patterns = {
            'jsdoc': r'/\*\*[\s\S]*?\*/',
            'python_docstring': r'""".*?"""',
            'markdown_comment': r'<!--[\s\S]*?-->'
        }
        
        # Tipos de archivos a procesar
        self.processable_extensions = {
            '.ts', '.tsx', '.js', '.jsx', '.py', '.md', '.json'
        }
        
    def generate_all_documentation(self) -> Dict[str, Any]:
        """Genera toda la documentación del proyecto"""
        
        print("📚 Generando documentación completa del proyecto...")
        
        results = {
            'api_docs_generated': False,
            'user_docs_generated': False,
            'dev_docs_generated': False,
            'components_documented': 0,
            'endpoints_documented': 0,
            'guides_generated': 0,
            'errors': []
        }
        
        try:
            # 1. Generar documentación de API
            api_result = self._generate_api_documentation()
            results['api_docs_generated'] = api_result['success']
            results['endpoints_documented'] = api_result['endpoints_count']
            
            if not api_result['success']:
                results['errors'].extend(api_result['errors'])
                
            # 2. Generar documentación de componentes
            component_result = self._generate_component_documentation()
            results['components_documented'] = component_result['components_count']
            
            # 3. Generar guías de usuario
            user_result = self._generate_user_guides()
            results['user_docs_generated'] = user_result['success']
            results['guides_generated'] = user_result['guides_count']
            
            if not user_result['success']:
                results['errors'].extend(user_result['errors'])
                
            # 4. Generar documentación para desarrolladores
            dev_result = self._generate_developer_documentation()
            results['dev_docs_generated'] = dev_result['success']
            
            if not dev_result['success']:
                results['errors'].extend(dev_result['errors'])
                
            # 5. Generar índice principal
            self._generate_main_index()
            
            # 6. Generar changelog
            self._generate_changelog()
            
            print(f"✅ Documentación generada:")
            print(f"  📡 Endpoints: {results['endpoints_documented']}")
            print(f"  🧩 Componentes: {results['components_documented']}")
            print(f"  📖 Guías: {results['guides_generated']}")
            
        except Exception as e:
            results['errors'].append(f"Error general: {str(e)}")
            print(f"❌ Error generando documentación: {e}")
            
        return results
        
    def _create_docs_structure(self):
        """Crea estructura de directorios de documentación"""
        
        dirs = [
            self.docs_dir,
            self.api_docs_dir,
            self.user_docs_dir,
            self.dev_docs_dir,
            self.docs_dir / "assets",
            self.docs_dir / "examples"
        ]
        
        for dir_path in dirs:
            dir_path.mkdir(parents=True, exist_ok=True)
            
    def _generate_api_documentation(self) -> Dict[str, Any]:
        """Genera documentación de API"""
        
        print("📡 Generando documentación de API...")
        
        result = {
            'success': False,
            'endpoints_count': 0,
            'errors': []
        }
        
        try:
            # Escanear controllers de NestJS
            bff_path = self.project_root / "apps" / "bff-nestjs"
            controllers = self._find_nestjs_controllers(bff_path)
            
            endpoints = []
            
            for controller_file in controllers:
                controller_endpoints = self._extract_endpoints_from_controller(controller_file)
                endpoints.extend(controller_endpoints)
                
            # Generar documentación OpenAPI/Swagger
            self._generate_openapi_spec(endpoints)
            
            # Generar páginas de API
            for endpoint in endpoints:
                self._generate_endpoint_doc(endpoint)
                
            result['success'] = True
            result['endpoints_count'] = len(endpoints)
            
        except Exception as e:
            result['errors'].append(str(e))
            
        return result
        
    def _find_nestjs_controllers(self, base_path: Path) -> List[Path]:
        """Encuentra archivos de controllers NestJS"""
        
        controllers = []
        
        for root, dirs, files in os.walk(base_path):
            for file in files:
                if file.endswith('.controller.ts'):
                    controllers.append(Path(root) / file)
                    
        return controllers
        
    def _extract_endpoints_from_controller(self, controller_file: Path) -> List[APIEndpoint]:
        """Extrae endpoints de un controller NestJS"""
        
        endpoints = []
        
        try:
            with open(controller_file, 'r', encoding='utf-8') as f:
                content = f.read()
                
            # Extraer nombre del controller
            controller_match = re.search(r'@Controller\([\'"]([^\'"]*)[\'"]?\)', content)
            controller_prefix = controller_match.group(1) if controller_match else ''
            
            # Extraer métodos con decoradores HTTP
            method_patterns = {
                'GET': r'@Get\([\'"]([^\'"]*)[\'"]?\)',
                'POST': r'@Post\([\'"]([^\'"]*)[\'"]?\)',
                'PUT': r'@Put\([\'"]([^\'"]*)[\'"]?\)',
                'DELETE': r'@Delete\([\'"]([^\'"]*)[\'"]?\)',
                'PATCH': r'@Patch\([\'"]([^\'"]*)[\'"]?\)'
            }
            
            for method, pattern in method_patterns.items():
                matches = re.finditer(pattern, content)
                
                for match in matches:
                    path = match.group(1)
                    full_path = f"/{controller_prefix.rstrip('/')}/{path.lstrip('/')}".replace('//', '/')
                    
                    # Extraer método siguiente al decorador
                    method_start = match.end()
                    method_match = re.search(r'(\w+)\s*\(', content[method_start:method_start+200])
                    method_name = method_match.group(1) if method_match else 'unknown'
                    
                    # Extraer JSDoc del método
                    jsdoc_match = re.search(r'/\*\*[\s\S]*?\*/\s*\w+\s*\(', content[method_start-200:method_start+200])
                    description = ""
                    parameters = []
                    
                    if jsdoc_match:
                        jsdoc = jsdoc_match.group(0)
                        description = self._extract_jsdoc_description(jsdoc)
                        parameters = self._extract_jsdoc_parameters(jsdoc)
                        
                    endpoint = APIEndpoint(
                        path=full_path,
                        method=method,
                        description=description,
                        parameters=parameters,
                        responses=[
                            {
                                'code': 200,
                                'description': 'Success'
                            }
                        ]
                    )
                    
                    endpoints.append(endpoint)
                    
        except Exception as e:
            print(f"Error extrayendo endpoints de {controller_file}: {e}")
            
        return endpoints
        
    def _extract_jsdoc_description(self, jsdoc: str) -> str:
        """Extrae descripción de JSDoc"""
        
        # Buscar la primera línea después de /**
        lines = jsdoc.split('\n')
        
        for line in lines[1:-1]:  # Excluir primera y última línea
            cleaned = line.strip().lstrip('*').strip()
            if cleaned and not cleaned.startswith('@'):
                return cleaned
                
        return ""
        
    def _extract_jsdoc_parameters(self, jsdoc: str) -> List[Dict[str, Any]]:
        """Extrae parámetros de JSDoc"""
        
        parameters = []
        
        # Buscar @param
        param_matches = re.findall(r'@param\s+\{([^}]+)\}\s+(\w+)\s+(.+)', jsdoc)
        
        for match in param_matches:
            param_type, param_name, param_desc = match
            
            parameters.append({
                'name': param_name,
                'type': param_type,
                'description': param_desc.strip(),
                'required': not param_desc.strip().startswith('[optional]')
            })
            
        return parameters
        
    def _generate_openapi_spec(self, endpoints: List[APIEndpoint]):
        """Genera especificación OpenAPI"""
        
        openapi_spec = {
            'openapi': '3.0.0',
            'info': {
                'title': 'ERP Frutos Secos API',
                'description': 'API para el sistema ERP Frutos Secos',
                'version': '1.0.0'
            },
            'servers': [
                {
                    'url': 'http://localhost:3000',
                    'description': 'Development server'
                }
            ],
            'paths': {}
        }
        
        for endpoint in endpoints:
            path_key = endpoint.path
            
            if path_key not in openapi_spec['paths']:
                openapi_spec['paths'][path_key] = {}
                
            operation = {
                'summary': endpoint.description or f"{endpoint.method} {endpoint.path}",
                'description': endpoint.description,
                'parameters': [],
                'responses': {
                    '200': {
                        'description': 'Success',
                        'content': {
                            'application/json': {
                                'schema': {
                                    'type': 'object'
                                }
                            }
                        }
                    }
                }
            }
            
            # Agregar parámetros
            for param in endpoint.parameters:
                operation['parameters'].append({
                    'name': param['name'],
                    'in': 'body',
                    'required': param['required'],
                    'schema': {
                        'type': param['type'].lower()
                    },
                    'description': param['description']
                })
                
            openapi_spec['paths'][path_key][endpoint.method.lower()] = operation
            
        # Guardar especificación
        spec_file = self.api_docs_dir / "openapi.json"
        with open(spec_file, 'w') as f:
            json.dump(openapi_spec, f, indent=2)
            
        print(f"📄 OpenAPI spec guardada en: {spec_file}")
        
    def _generate_endpoint_doc(self, endpoint: APIEndpoint):
        """Genera documentación individual de endpoint"""
        
        doc_content = f"""# {endpoint.method} {endpoint.path}

{endpoint.description}

## Parameters

"""
        
        if endpoint.parameters:
            for param in endpoint.parameters:
                required_str = " (required)" if param['required'] else " (optional)"
                doc_content += f"- **{param['name']}** ({param['type']}){required_str}: {param['description']}\n"
        else:
            doc_content += "No parameters required.\n"
            
        doc_content += """

## Responses

| Status Code | Description |
|-------------|-------------|
| 200 | Success |
| 400 | Bad Request |
| 401 | Unauthorized |
| 500 | Internal Server Error |

## Example Request

```bash
curl -X {endpoint.method} http://localhost:3000{endpoint.path} \\
  -H "Content-Type: application/json"
```

## Example Response

```json
{{
  "success": true,
  "data": {{}},
  "message": "Operation completed successfully"
}}
```
"""
        
        # Crear archivo de documentación
        filename = f"{endpoint.method.lower()}_{endpoint.path.replace('/', '_').replace(':', '')}.md"
        endpoint_file = self.api_docs_dir / filename
        
        with open(endpoint_file, 'w', encoding='utf-8') as f:
            f.write(doc_content)
            
    def _generate_component_documentation(self) -> Dict[str, Any]:
        """Genera documentación de componentes"""
        
        print("🧩 Generando documentación de componentes...")
        
        result = {
            'components_count': 0
        }
        
        try:
            # Documentar componentes React
            react_components = self._find_react_components()
            
            for component in react_components:
                self._generate_react_component_doc(component)
                result['components_count'] += 1
                
            # Documentar servicios NestJS
            nestjs_services = self._find_nestjs_services()
            
            for service in nestjs_services:
                self._generate_nestjs_service_doc(service)
                result['components_count'] += 1
                
        except Exception as e:
            print(f"Error generando documentación de componentes: {e}")
            
        return result
        
    def _find_react_components(self) -> List[Path]:
        """Encuentra componentes React"""
        
        components = []
        frontend_path = self.project_root / "apps" / "web-nextjs"
        
        for root, dirs, files in os.walk(frontend_path):
            for file in files:
                if file.endswith('.tsx') or file.endswith('.jsx'):
                    components.append(Path(root) / file)
                    
        return components
        
    def _find_nestjs_services(self) -> List[Path]:
        """Encuentra servicios NestJS"""
        
        services = []
        bff_path = self.project_root / "apps" / "bff-nestjs"
        
        for root, dirs, files in os.walk(bff_path):
            for file in files:
                if file.endswith('.service.ts'):
                    services.append(Path(root) / file)
                    
        return services
        
    def _generate_react_component_doc(self, component_file: Path):
        """Genera documentación de componente React"""
        
        try:
            with open(component_file, 'r', encoding='utf-8') as f:
                content = f.read()
                
            # Extraer nombre del componente
            component_match = re.search(r'(?:const|function|class)\s+(\w+)', content)
            component_name = component_match.group(1) if component_match else component_file.stem
            
            # Extraer props desde TypeScript interface
            props = []
            interface_match = re.search(r'interface\s+\w+Props\s*{([^}]+)}', content, re.DOTALL)
            
            if interface_match:
                interface_content = interface_match.group(1)
                prop_matches = re.findall(r'(\w+)(\?)?:\s*([^;]+)', interface_content)
                
                for prop_name, optional, prop_type in prop_matches:
                    props.append({
                        'name': prop_name,
                        'type': prop_type.strip(),
                        'required': not bool(optional)
                    })
                    
            # Extraer descripción de comentarios
            description = self._extract_component_description(content)
            
            doc_content = f"""# {component_name}

{description}

## Props

"""
            
            if props:
                for prop in props:
                    required_str = " (required)" if prop['required'] else " (optional)"
                    doc_content += f"- **{prop['name']}** ({prop['type']}){required_str}\n"
            else:
                doc_content += "No props.\n"
                
            doc_content += f"""

## Usage

```tsx
import {{ {component_name} }} from '{component_file.relative_to(self.project_root).with_suffix("").as_posix().replace("/", "/")}';

function Example() {{
  return (
    <{component_name}
      {/* Add props here */}
    />
  );
}}
```

## Location
`{component_file.relative_to(self.project_root)}`
"""
            
            # Guardar documentación
            doc_file = self.dev_docs_dir / "components" / f"{component_name}.md"
            doc_file.parent.mkdir(exist_ok=True)
            
            with open(doc_file, 'w', encoding='utf-8') as f:
                f.write(doc_content)
                
        except Exception as e:
            print(f"Error documentando componente {component_file}: {e}")
            
    def _extract_component_description(self, content: str) -> str:
        """Extrae descripción de componente"""
        
        # Buscar comentarios JSDoc antes del componente
        jsdoc_match = re.search(r'/\*\*[\s\S]*?\*/', content)
        
        if jsdoc_match:
            jsdoc = jsdoc_match.group(0)
            return self._extract_jsdoc_description(jsdoc)
            
        return "Component documentation not available."
        
    def _generate_nestjs_service_doc(self, service_file: Path):
        """Genera documentación de servicio NestJS"""
        
        try:
            with open(service_file, 'r', encoding='utf-8') as f:
                content = f.read()
                
            # Extraer nombre del servicio
            service_match = re.search(r'@Injectable\(\)\s*\n\s*export\s+class\s+(\w+)', content)
            service_name = service_match.group(1) if service_match else service_file.stem.replace('.service', '')
            
            # Extraer métodos
            methods = []
            method_matches = re.findall(r'(?:async\s+)?(\w+)\s*\([^)]*\)\s*:\s*[^{]*{', content)
            
            for method_name in method_matches:
                if method_name not in ['constructor', 'ngOnInit', 'ngOnDestroy']:
                    methods.append({'name': method_name})
                    
            # Extraer descripción
            description = self._extract_service_description(content)
            
            doc_content = f"""# {service_name}

{description}

## Methods

"""
            
            if methods:
                for method in methods:
                    doc_content += f"- **{method['name']}()**\n"
            else:
                doc_content += "No public methods documented.\n"
                
            doc_content += f"""

## Dependencies

This service may depend on other services or repositories.

## Location
`{service_file.relative_to(self.project_root)}`
"""
            
            # Guardar documentación
            doc_file = self.dev_docs_dir / "services" / f"{service_name}.md"
            doc_file.parent.mkdir(exist_ok=True)
            
            with open(doc_file, 'w', encoding='utf-8') as f:
                f.write(doc_content)
                
        except Exception as e:
            print(f"Error documentando servicio {service_file}: {e}")
            
    def _extract_service_description(self, content: str) -> str:
        """Extrae descripción de servicio"""
        
        # Buscar comentarios antes de la clase
        class_match = re.search(r'/\*\*[\s\S]*?\*/[\s\S]*?class\s+\w+', content)
        
        if class_match:
            jsdoc = class_match.group(0)
            return self._extract_jsdoc_description(jsdoc)
            
        return "Service documentation not available."
        
    def _generate_user_guides(self) -> Dict[str, Any]:
        """Genera guías de usuario"""
        
        print("📖 Generando guías de usuario...")
        
        result = {
            'success': False,
            'guides_count': 0,
            'errors': []
        }
        
        try:
            # Guía de inicio rápido
            self._generate_quick_start_guide()
            result['guides_count'] += 1
            
            # Guía de importación de CSV
            self._generate_csv_import_guide()
            result['guides_count'] += 1
            
            # Guía de gestión de inventario
            self._generate_inventory_guide()
            result['guides_count'] += 1
            
            # FAQ
            self._generate_faq()
            result['guides_count'] += 1
            
            result['success'] = True
            
        except Exception as e:
            result['errors'].append(str(e))
            
        return result
        
    def _generate_quick_start_guide(self):
        """Genera guía de inicio rápido"""
        
        guide_content = """# Guía de Inicio Rápido

Bienvenido al ERP Frutos Secos. Esta guía te ayudará a comenzar a usar el sistema rápidamente.

## Requisitos Previos

- Navegador web moderno (Chrome, Firefox, Safari, Edge)
- Acceso a la red local
- Credenciales de acceso proporcionadas por el administrador

## Acceso al Sistema

1. Abre tu navegador web
2. Navega a `http://localhost:3001` (o la URL proporcionada)
3. Ingresa tu usuario y contraseña
4. Haz clic en "Iniciar Sesión"

## Panel Principal

Al iniciar sesión, verás el panel principal con:

- **Dashboard**: Resumen de métricas importantes
- **Inventario**: Gestión de productos y stock
- **Importaciones**: Carga de datos desde archivos CSV
- **Reportes**: Generación de reportes y análisis

## Tu Primera Acción: Importar Datos

1. Ve a la sección "Importaciones"
2. Haz clic en "Nueva Importación"
3. Selecciona tu archivo CSV
4. Configura las opciones de importación
5. Haz clic en "Procesar"

## Tips Importantes

- Guarda tu trabajo frecuentemente
- Revisa los datos antes de importar
- Usa el filtro y búsqueda para encontrar rápidamente lo que necesitas
- Los reportes se actualizan automáticamente

## Soporte

Si necesitas ayuda:
- Revisa la sección de FAQ
- Contacta al administrador del sistema
- Revisa la documentación técnica para detalles avanzados

¡Listo! Ahora estás preparado para usar el ERP Frutos Secos.
"""
        
        guide_file = self.user_docs_dir / "quick-start.md"
        with open(guide_file, 'w', encoding='utf-8') as f:
            f.write(guide_content)
            
    def _generate_csv_import_guide(self):
        """Genera guía de importación CSV"""
        
        guide_content = """# Guía de Importación CSV

Esta guía te explica cómo importar datos al sistema usando archivos CSV.

## Formato del Archivo CSV

Tu archivo CSV debe tener las siguientes características:

- **Encoding**: UTF-8
- **Delimitador**: Coma (,)
- **Primera fila**: Encabezados con nombres de columnas
- **Sin filas vacías**

### Columnas Requeridas

Dependiendo del tipo de datos que importes, necesitarás diferentes columnas:

#### Para Productos:
- `nombre`: Nombre del producto
- `categoria`: Categoría del producto
- `precio`: Precio unitario (número)
- `stock`: Cantidad en stock (número)
- `codigo`: Código único del producto

#### Para Proveedores:
- `nombre`: Nombre del proveedor
- `contacto`: Persona de contacto
- `telefono`: Teléfono
- `email`: Correo electrónico
- `direccion`: Dirección completa

## Proceso de Importación

1. **Prepara tu archivo CSV**
   - Asegúrate de que cumple con el formato requerido
   - Verifica que no haya datos faltantes

2. **Accede a la sección de Importaciones**
   - En el menú principal, selecciona "Importaciones"

3. **Selecciona el archivo**
   - Haz clic en "Elegir archivo"
   - Selecciona tu archivo CSV

4. **Configura la importación**
   - Selecciona el tipo de datos (productos, proveedores, etc.)
   - Mapea las columnas si es necesario
   - Revisa la vista previa

5. **Procesa la importación**
   - Haz clic en "Importar"
   - Espera a que se complete el proceso
   - Revisa el resultado

## Errores Comunes

### Columnas faltantes
**Error**: "Columna requerida no encontrada"
**Solución**: Asegúrate de incluir todas las columnas requeridas

### Formato incorrecto
**Error**: "Formato de datos inválido"
**Solución**: Verifica que los números no tengan texto y las fechas tengan formato correcto

### Códigos duplicados
**Error**: "Código de producto ya existe"
**Solución**: Usa códigos únicos para cada producto

## Validación de Datos

Antes de importar:

1. **Revisa cantidades**: Asegúrate de que los números sean positivos
2. **Verifica categorías**: Usa categorías existentes en el sistema
3. **Limpia datos**: Elimina espacios extra y caracteres especiales
4. **Haz una prueba**: Importa primero un archivo pequeño

## Después de la Importación

1. **Verifica los resultados**
   - Revisa que todos los datos se importaron correctamente
   - Busca posibles errores o datos faltantes

2. **Actualiza si es necesario**
   - Corrige cualquier dato incorrecto
   - Completa información faltante

3. **Genera reportes**
   - Crea reportes para verificar los datos importados
   - Compara con tus archivos originales

## Tips Avanzados

- Usa plantillas proporcionadas por el sistema
- Haz copias de seguridad antes de importar grandes volúmenes
- Importa en lotes si tienes muchos datos
- Documenta tus procesos de importación

## Soporte

Si encuentras problemas durante la importación:

1. Revisa este guía para soluciones comunes
2. Contacta al administrador del sistema
3. Proporciona el archivo CSV y mensajes de error específicos
"""
        
        guide_file = self.user_docs_dir / "csv-import.md"
        with open(guide_file, 'w', encoding='utf-8') as f:
            f.write(guide_content)
            
    def _generate_inventory_guide(self):
        """Genera guía de gestión de inventario"""
        
        guide_content = """# Guía de Gestión de Inventario

Esta guía te enseña a gestionar el inventario en el ERP Frutos Secos.

## Conceptos Básicos

### Productos
- **Nombre**: Identificación del producto
- **Categoría**: Agrupación por tipo de producto
- **Código**: Identificador único
- **Stock**: Cantidad disponible
- **Precio**: Valor unitario

### Movimientos
- **Entradas**: Productos que ingresan al inventario
- **Salidas**: Productos que salen del inventario
- **Ajustes**: Correcciones manuales de stock

## Navegación del Inventario

### Vista Principal
1. **Accede a Inventario** desde el menú principal
2. **Verás una tabla** con todos los productos
3. **Usa filtros** para buscar productos específicos

### Filtros Disponibles
- **Por categoría**: Selecciona una categoría específica
- **Por nombre**: Busca por nombre o código
- **Por stock**: Filtra por nivel de stock
- **Por precio**: Rango de precios

## Operaciones Básicas

### Agregar Nuevo Producto

1. Haz clic en **"Nuevo Producto"**
2. Completa los campos requeridos:
   - **Nombre**: Nombre descriptivo
   - **Código**: Código único (autogenerado si no especificas)
   - **Categoría**: Selecciona de la lista
   - **Precio**: Precio unitario
   - **Stock inicial**: Cantidad inicial
3. Haz clic en **"Guardar"**

### Editar Producto Existente

1. **Busca el producto** en la tabla
2. Haz clic en el **icono de editar**
3. **Modifica los campos** necesarios
4. Haz clic en **"Actualizar"**

### Ajustar Stock

1. **Selecciona el producto**
2. Haz clic en **"Ajustar Stock"**
3. **Ingresa la nueva cantidad**
4. **Selecciona el motivo** del ajuste
5. Confirma la operación

## Gestión de Categorías

### Crear Nueva Categoría

1. Ve a **Configuración** > **Categorías**
2. Haz clic en **"Nueva Categoría"**
3. Ingresa **nombre y descripción**
4. Guarda los cambios

### Editar Categoría

1. **Selecciona la categoría** a editar
2. **Modifica los datos**
3. Guarda los cambios

## Reportes de Inventario

### Reporte de Stock Actual
- Muestra todos los productos y sus cantidades
- Incluye valor total del inventario
- Se puede exportar a Excel o PDF

### Reporte de Movimientos
- Historial de entradas y salidas
- Filtrable por fecha y producto
- Útil para auditoría

### Reporte de Bajo Stock
- Productos con stock por debajo del mínimo
- Ayuda a planificar reposiciones
- Se puede configurar alertas automáticas

## Best Practices

### Codificación
- Usa códigos consistentes
- Incluye información relevante en el código
- Evita caracteres especiales

### Nomenclatura
- Usa nombres descriptivos
- Mantén consistencia en categorías
- Documenta convenciones

### Control de Stock
- Establece niveles mínimos de stock
- Revisa periódicamente el inventario
- Usa códigos de barras si es posible

### Seguridad
- Limita acceso a funciones críticas
- Mantén registro de cambios
- Haz respaldos regulares

## Problemas Comunes

### Stock Negativo
**Causa**: Salidas mayores al stock disponible
**Solución**: Ajusta el stock o revisa movimientos

### Productos Duplicados
**Causa**: Creación múltiple del mismo producto
**Solución**: Elimina duplicados y unifica datos

### Categorías Inconsistentes
**Causa**: Nombres similares pero diferentes
**Solución**: Estandariza nombres y une categorías

## Integración con Otros Módulos

### Compras
- Los productos se pueden vincular a proveedores
- Las compras actualizan el stock automáticamente

### Ventas
- Las ventas reducen el stock
- Se genera registro del movimiento

### Reportes
- Los datos de inventario alimentan reportes financieros
- Se pueden analizar tendencias de consumo

## Tips Avanzados

### Importación Masiva
- Usa archivos CSV para cargar muchos productos
- Prepara los datos según el formato requerido
- Valida antes de importar

### Automatización
- Configura alertas de bajo stock
- Programa reportes automáticos
- Integra con sistemas externos

### Análisis de Datos
- Usa filtros avanzados
- Exporta datos para análisis externo
- Crea dashboards personalizados
"""
        
        guide_file = self.user_docs_dir / "inventory-management.md"
        with open(guide_file, 'w', encoding='utf-8') as f:
            f.write(guide_content)
            
    def _generate_faq(self):
        """Genera FAQ"""
        
        faq_content = """# Preguntas Frecuentes (FAQ)

## Acceso y Autenticación

### ¿Cómo accedo al sistema?
Abre tu navegador y navega a `http://localhost:3001`. Ingresa tu usuario y contraseña proporcionados por el administrador.

### ¿Olvidé mi contraseña?
Contacta al administrador del sistema para restablecer tu contraseña. No intentes recuperarla tú mismo.

### ¿Puedo acceder desde fuera de la oficina?
Depende de la configuración. Consulta con el administrador sobre acceso remoto.

## Importación de Datos

### ¿Qué formato de archivo debo usar?
Usa archivos CSV con encoding UTF-8, separados por comas, con la primera fila como encabezado.

### ¿Por qué falla mi importación?
Verifica:
- Formato correcto del CSV
- Todas las columnas requeridas
- Datos válidos en cada celda
- Sin filas vacías

### ¿Puedo importar archivos Excel?
No directamente. Exporta tu Excel a CSV antes de importar.

## Gestión de Inventario

### ¿Cómo ajusto el stock manualmente?
Busca el producto, haz clic en "Ajustar Stock", ingresa la nueva cantidad y el motivo del ajuste.

### ¿Qué hago si el stock es negativo?
Investiga las salidas recientes, ajusta el stock si es necesario, y revisa los procesos para evitar futuros errores.

### ¿Cómo creo una nueva categoría?
Ve a Configuración > Categorías y haz clic en "Nueva Categoría".

## Reportes

### ¿Cómo genero un reporte de inventario?
Ve a Reportes > Inventario y selecciona el tipo de reporte que necesitas.

### ¿Puedo exportar reportes a Excel?
Sí, la mayoría de reportes se pueden exportar a Excel, PDF o CSV.

### ¿Por qué no se genera mi reporte?
Verifica que tengas permisos adecuados y que los filtros seleccionados devuelvan datos.

## Problemas Técnicos

### El sistema está lento, ¿qué hago?
1. Cierra otras pestañas del navegador
2. Limpia el caché del navegador
3. Verifica tu conexión a internet
4. Contacta al soporte técnico si persiste

### ¿Por qué veo un mensaje de error?
Toma una captura de pantalla del error y contacta al soporte. Incluye:
- El mensaje exacto del error
- Qué estabas haciendo cuando ocurrió
- Hora y fecha del error

### Los datos no se guardan, ¿por qué?
Verifica:
- Conexión a internet estable
- Permisos adecuados
- Que todos los campos requeridos estén completos

## Uso Diario

### ¿Con qué frecuencia debo hacer respaldos?
Se recomienda hacer respaldos diarios de datos críticos.

### ¿Cómo busco un producto específico?
Usa la barra de búsqueda en la sección de inventario, o filtra por categoría, código o nombre.

### ¿Puedo trabajar sin conexión a internet?
No, el sistema requiere conexión constante para funcionar correctamente.

## Seguridad

### ¿Son seguros mis datos?
Sí, el sistema usa encriptación y medidas de seguridad estándar.

### ¿Puedo compartir mi usuario y contraseña?
No, cada usuario debe tener sus propias credenciales. Compartir contraseñas viola las políticas de seguridad.

### ¿Qué hago si sospecho acceso no autorizado?
Contacta inmediatamente al administrador del sistema.

## Capacitación

### ¿Dónde encuentro más documentación?
Revisa la sección de documentación en el menú principal o contacta al administrador.

### ¿Hay videos tutoriales disponibles?
Consulta con el administrador sobre materiales de capacitación disponibles.

### ¿Cómo solicito nuevas funcionalidades?
Habla con tu supervisor o contacta al administrador del sistema con tus sugerencias.

## Contacto y Soporte

### ¿A quién contacto para ayuda?
1. **Para problemas urgentes**: Llama al soporte técnico
2. **Para dudas generales**: Contacta a tu supervisor
3. **Para problemas del sistema**: Envía un ticket de soporte

### ¿Qué información debo proporcionar al contactar soporte?
- Tu nombre y usuario
- Descripción detallada del problema
- Capturas de pantalla si es posible
- Hora y fecha del problema
- Pasos para reproducir el error

### ¿Cuánto tardan en responder?
- **Urgentes**: 1-2 horas
- **Normales**: 24 horas
- **Baja prioridad**: 48-72 horas

## Misceláneo

### ¿El sistema funciona en móviles?
Sí, el sistema es responsive y funciona en dispositivos móviles, aunque algunas funciones pueden ser limitadas.

### ¿Puedo imprimir reportes directamente?
Sí, la mayoría de reportes tienen opción de impresión directa.

### ¿Cómo sé si el sistema está actualizado?
El sistema se actualiza automáticamente. Verifica la versión en la sección "Acerca de".

¿No encuentras respuesta a tu pregunta?
Contacta al administrador del sistema o envía un ticket de soporte.
"""
        
        faq_file = self.user_docs_dir / "faq.md"
        with open(faq_file, 'w', encoding='utf-8') as f:
            f.write(faq_content)
            
    def _generate_developer_documentation(self) -> Dict[str, Any]:
        """Genera documentación para desarrolladores"""
        
        print("👨‍💻 Generando documentación para desarrolladores...")
        
        result = {
            'success': False,
            'errors': []
        }
        
        try:
            # Guía de desarrollo
            self._generate_development_guide()
            
            # Guía de arquitectura
            self._generate_architecture_guide()
            
            # Guía de despliegue
            self._generate_deployment_guide()
            
            result['success'] = True
            
        except Exception as e:
            result['errors'].append(str(e))
            
        return result
        
    def _generate_development_guide(self):
        """Genera guía de desarrollo"""
        
        guide_content = """# Guía de Desarrollo

Esta guía está dirigida a desarrolladores que trabajarán en el ERP Frutos Secos.

## Arquitectura del Sistema

El sistema sigue una arquitectura de microservicios:

- **Frontend**: Next.js con TypeScript
- **Backend**: NestJS con TypeScript
- **Base de Datos**: PostgreSQL (BFF) y MariaDB (ERPNext)
- **Cache**: Redis
- **Event Bus**: NATS con JetStream
- **ERP**: ERPNext/Frappe

## Configuración del Entorno

### Requisitos Previos
- Node.js 18+
- Docker y Docker Compose
- Git
- VS Code (recomendado)

### Configuración Inicial

1. **Clona el repositorio**
   ```bash
   git clone <repository-url>
   cd ERP
   ```

2. **Inicia los servicios con Docker**
   ```bash
   docker-compose up -d
   ```

3. **Instala dependencias del frontend**
   ```bash
   cd apps/web-nextjs
   npm install
   ```

4. **Instala dependencias del backend**
   ```bash
   cd apps/bff-nestjs
   npm install
   ```

5. **Configura variables de entorno**
   ```bash
   cp .env.example .env
   # Edita .env con tus credenciales
   ```

## Estructura del Proyecto

```
ERP/
├── apps/
│   ├── bff-nestjs/          # Backend API
│   └── web-nextjs/          # Frontend
├── agents/                  # Agentes autónomos
├── config/                  # Configuraciones
├── docs/                    # Documentación
├── infra/                   # Infraestructura
└── specs/                   # Especificaciones
```

## Flujo de Trabajo

### 1. Desarrollo de Nuevas Funcionalidades

1. **Crea una rama**
   ```bash
   git checkout -b feature/nueva-funcionalidad
   ```

2. **Desarrolla la funcionalidad**
   - Backend: Implementa en `apps/bff-nestjs`
   - Frontend: Implementa en `apps/web-nextjs`

3. **Escribe tests**
   ```bash
   # Backend
   npm run test
   npm run test:e2e
   
   # Frontend
   npm run test
   ```

4. **Verifica calidad**
   ```bash
   npm run lint
   npm run type-check
   ```

5. **Crea Pull Request**
   - Describe los cambios
   - Incluye capturas de pantalla
   - Espera revisión

### 2. Convenciones de Código

#### TypeScript
- Usa tipos estrictos
- Interfaces para objetos
- Enums para constantes

#### Nomenclatura
- **Variables**: camelCase
- **Clases**: PascalCase
- **Archivos**: kebab-case
- **Base de datos**: snake_case

#### Estructura de Componentes
```typescript
interface ComponentProps {
  // Define props aquí
}

export const ComponentName: React.FC<ComponentProps> = ({ prop1, prop2 }) => {
  // Lógica del componente
  
  return (
    <div>
      {/* JSX */}
    </div>
  );
};
```

#### Estructura de Servicios NestJS
```typescript
@Injectable()
export class ServiceName {
  constructor(
    @InjectRepository(Entity)
    private repository: Repository<Entity>,
  ) {}

  async create(createDto: CreateDto): Promise<Entity> {
    // Lógica de creación
  }
}
```

## Testing

### Unit Tests
- Testea funciones y clases individualmente
- Usa Jest y Testing Library
- Mantén覆盖率 > 80%

### Integration Tests
- Testea integración entre módulos
- Usa bases de datos de prueba
- Simula llamadas a APIs externas

### E2E Tests
- Testea flujos completos del usuario
- Usa Playwright o Cypress
- Automatiza casos de uso críticos

## Base de Datos

### Migraciones
```bash
# Crear nueva migración
npm run migration:generate -- CreateNewTable

# Ejecutar migraciones
npm run migration:run

# Revertir migración
npm run migration:revert
```

### Seeds
```bash
# Cargar datos de prueba
npm run seed:run
```

## API Documentation

La documentación de API se genera automáticamente:
- **Swagger UI**: http://localhost:3000/api
- **OpenAPI Spec**: http://localhost:3000/api-json

## Despliegue

### Desarrollo
```bash
docker-compose -f docker-compose.dev.yml up
```

### Producción
```bash
docker-compose -f docker-compose.prod.yml up -d
```

## Monitoreo y Logging

### Logs
- **Nivel**: INFO, WARN, ERROR
- **Formato**: JSON estructurado
- **Destino**: Archivos y consola

### Métricas
- **Health Checks**: `/health`
- **Metrics**: `/metrics`
- **Profiling**: Habilitado en desarrollo

## Seguridad

### Autenticación
- JWT tokens
- Refresh tokens
- Password hashing con bcrypt

### Autorización
- Role-based access control (RBAC)
- Permissions granulares
- API rate limiting

### Validación
- Input validation con class-validator
- SQL injection prevention
- XSS protection

## Performance

### Caching
- Redis para datos frecuentes
- HTTP caching headers
- Database query optimization

### Optimización
- Lazy loading
- Code splitting
- Image optimization

## Troubleshooting

### Problemas Comunes

#### Docker no levanta
```bash
# Limpia Docker
docker system prune -a
docker volume prune

# Reconstruye imágenes
docker-compose build --no-cache
```

#### Tests fallan
```bash
# Limpia caché
npm cache clean --force

# Reinstala dependencias
rm -rf node_modules package-lock.json
npm install
```

#### Base de datos no conecta
- Verifica que el contenedor esté corriendo
- Revisa credenciales en .env
- Verifica puertos disponibles

## Herramientas Recomendadas

### VS Code Extensions
- TypeScript Hero
- Prettier
- ESLint
- Docker
- GitLens

### Debugging
- VS Code debugger
- Chrome DevTools
- Postman/Insomnia

## Contribución

### Code Review
- Todo código requiere revisión
- Automatiza checks en CI/CD
- Documenta cambios complejos

### Commits
- Usa mensajes descriptivos
- Sigue Conventional Commits
- Incluye issue numbers

## Recursos

### Documentación
- [Next.js Docs](https://nextjs.org/docs)
- [NestJS Docs](https://docs.nestjs.com)
- [TypeScript Docs](https://www.typescriptlang.org/docs)

### Comunidad
- Slack del equipo
- GitHub Issues
- Stack Overflow

## Soporte

Para ayuda técnica:
1. Revisa esta guía
2. Busca en issues existentes
3. Crea nuevo issue con detalles
4. Contacta al tech lead
"""
        
        guide_file = self.dev_docs_dir / "development-guide.md"
        with open(guide_file, 'w', encoding='utf-8') as f:
            f.write(guide_content)
            
    def _generate_architecture_guide(self):
        """Genera guía de arquitectura"""
        
        guide_content = """# Guía de Arquitectura

## Visión General

El ERP Frutos Secos utiliza una arquitectura moderna basada en microservicios con los siguientes principios:

- **Desacoplamiento**: Servicios independientes
- **Escalabilidad**: Escalado horizontal
- **Resiliencia**: Tolerancia a fallos
- **Observabilidad**: Monitoreo completo

## Componentes Principales

### Frontend (Next.js)
- **Framework**: Next.js 13+ con App Router
- **Lenguaje**: TypeScript
- **Estilos**: Tailwind CSS
- **Estado**: React Query + Zustand
- **Validación**: Zod + React Hook Form

### Backend (NestJS)
- **Framework**: NestJS con TypeScript
- **ORM**: TypeORM
- **Validación**: class-validator
- **Documentación**: Swagger/OpenAPI
- **Testing**: Jest + Supertest

### Base de Datos
- **Principal**: PostgreSQL 14+
- **ERPNext**: MariaDB 10+
- **Cache**: Redis 7+
- **Connection Pooling**: PgBouncer

### Event Bus (NATS)
- **Broker**: NATS Server
- **Streaming**: JetStream
- **Patrones**: Pub/Sub, Request/Reply
- **Persistencia**: File-based storage

### ERPNext
- **Framework**: Frappe Framework
- **API**: REST + WebSocket
- **Custom Fields**: Configurables
- **Workflows**: Automatizables

## Flujo de Datos

### Request Flow
```
Client → Next.js → NestJS BFF → ERPNext/Frappe → Database
```

### Event Flow
```
Service → NATS → Event → Multiple Consumers → Actions
```

### Cache Flow
```
Request → Redis Cache → Hit? → Return : Database → Cache → Return
```

## Patrones Arquitectónicos

### 1. Backend for Frontend (BFF)
- **Propósito**: API optimizada para frontend
- **Implementación**: NestJS como gateway
- **Beneficios**: Reducción de round-trips, optimización de payload

### 2. Event-Driven Architecture
- **Propósito**: Desacoplamiento asíncrono
- **Implementación**: NATS + JetStream
- **Beneficios**: Escalabilidad, resiliencia, auditoría

### 3. CQRS (Command Query Responsibility Segregation)
- **Propósito**: Separación de lecturas/escrituras
- **Implementación**: Servicios especializados
- **Beneficios**: Performance, escalabilidad independiente

### 4. Domain-Driven Design (DDD)
- **Propósito**: Lógica de negocio centralizada
- **Implementación**: Aggregates, Entities, Value Objects
- **Beneficios**: Mantenibilidad, expresividad

## Seguridad

### Authentication Flow
```
Client → Login → BFF → Validate → JWT → Client → API → Verify JWT
```

### Authorization Layers
1. **Network Level**: Firewall, VPN
2. **API Gateway**: Rate limiting, CORS
3. **Application Level**: RBAC, permissions
4. **Database Level**: Row-level security

### Data Protection
- **Encryption at Rest**: AES-256
- **Encryption in Transit**: TLS 1.3
- **Key Management**: Environment variables + Vault
- **PII Handling**: Masking, anonymization

## Escalabilidad

### Horizontal Scaling
- **Frontend**: CDN + Edge caching
- **Backend**: Load balancer + multiple instances
- **Database**: Read replicas + sharding
- **Cache**: Redis Cluster

### Performance Optimization
- **Frontend**: Code splitting, lazy loading
- **Backend**: Connection pooling, query optimization
- **Database**: Indexing, partitioning
- **Network**: HTTP/2, compression

## Resiliencia

### Fault Tolerance
- **Circuit Breaker**: Fail fast patterns
- **Retry Policies**: Exponential backoff
- **Timeouts**: Configurable per service
- **Fallbacks**: Graceful degradation

### Disaster Recovery
- **Backups**: Automated, incremental
- **Replication**: Multi-region
- **Failover**: Automatic, tested
- **RTO/RPO**: Defined, measured

## Observability

### Logging
- **Structured**: JSON format
- **Correlation**: Request tracing
- **Levels**: DEBUG, INFO, WARN, ERROR
- **Retention**: Configurable per level

### Metrics
- **Application**: Custom business metrics
- **Infrastructure**: CPU, memory, disk
- **Network**: Latency, throughput
- **Business**: KPIs, SLAs

### Tracing
- **Distributed**: OpenTelemetry
- **Spans**: Request lifecycle
- **Context**: Propagation
- **Visualization**: Jaeger/Zipkin

## Deployment Architecture

### Container Strategy
- **Base Images**: Alpine Linux
- **Multi-stage**: Build + runtime
- **Security**: Non-root users
- **Scanning**: Vulnerability detection

### Orchestration
- **Development**: Docker Compose
- **Staging**: Kubernetes (optional)
- **Production**: Docker Swarm/Kubernetes
- **CI/CD**: GitHub Actions

### Environment Management
- **Development**: Local Docker
- **Staging**: Cloud provider
- **Production**: On-premise/Cloud
- **Configuration**: Environment variables

## Integration Patterns

### Synchronous Integration
- **REST APIs**: HTTP/JSON
- **GraphQL**: Query language
- **gRPC**: High performance
- **WebSockets**: Real-time

### Asynchronous Integration
- **Message Queues**: NATS JetStream
- **Event Sourcing**: Event store
- **CQRS**: Separate read/write
- **Saga Pattern**: Distributed transactions

### External Systems
- **ERPNext**: Custom fields, workflows
- **Payment Gateways**: Webhooks, callbacks
- **Email Services**: SMTP, API
- **File Storage**: S3-compatible

## Data Architecture

### Data Models
- **Relational**: PostgreSQL for transactional data
- **Document**: JSON for flexible schemas
- **Time Series**: Metrics, logs
- **Search**: Elasticsearch (optional)

### Data Flow
```
External → Validation → Processing → Storage → Indexing → Search
```

### Data Consistency
- **Strong Consistency**: Transactions, locks
- **Eventual Consistency**: Event-driven updates
- **Read Your Writes**: Session consistency
- **Monotonic Reads**: Logical ordering

## Technology Decisions

### Framework Selection
- **Next.js**: SSR, SEO, performance
- **NestJS**: TypeScript, decorators, modularity
- **PostgreSQL**: ACID, JSON support, extensions
- **NATS**: Lightweight, reliable, simple

### Trade-offs
- **Complexity vs Performance**: Balanced approach
- **Speed vs Reliability**: Prioritize reliability
- **Features vs Stability**: Incremental delivery
- **Cost vs Quality**: Invest in quality

## Future Considerations

### Scalability
- **Microservices**: Further decomposition
- **Serverless**: Functions for bursty workloads
- **Edge Computing**: CDN, edge functions
- **Multi-tenant**: SaaS capabilities

### Technology Evolution
- **AI/ML**: Predictive analytics
- **Blockchain**: Supply chain transparency
- **IoT**: Real-time sensor data
- **Mobile**: Native apps

## Best Practices

### Code Organization
- **Modular**: Clear boundaries
- **Testable**: Dependency injection
- **Documented**: Self-documenting code
- **Consistent**: Style guides

### Operational Excellence
- **Monitoring**: Proactive alerts
- **Automation**: CI/CD pipelines
- **Documentation**: Living documents
- **Knowledge Sharing**: Regular reviews

### Security First
- **Threat Modeling**: Regular assessments
- **Penetration Testing**: Automated + manual
- **Compliance**: GDPR, local regulations
- **Incident Response**: Prepared procedures
"""
        
        guide_file = self.dev_docs_dir / "architecture.md"
        with open(guide_file, 'w', encoding='utf-8') as f:
            f.write(guide_content)
            
    def _generate_deployment_guide(self):
        """Genera guía de despliegue"""
        
        guide_content = """# Guía de Despliegue

Esta guía cubre el despliegue del ERP Frutos Secos en diferentes entornos.

## Prerrequisitos

### Sistema Operativo
- **Linux**: Ubuntu 20.04+ (recomendado)
- **Windows**: Windows Server 2019+
- **macOS**: Monterey 12+ (desarrollo)

### Hardware Mínimo
- **CPU**: 4 cores
- **RAM**: 8GB
- **Almacenamiento**: 50GB SSD
- **Red**: 1Gbps

### Software Requerido
- Docker 20.10+
- Docker Compose 2.0+
- Git 2.30+
- Node.js 18+ (desarrollo)

## Entornos

### Desarrollo
- **Propósito**: Desarrollo local
- **Datos**: Volátiles
- **Monitoreo**: Básico
- **Acceso**: Red local

### Staging
- **Propósito**: Testing pre-producción
- **Datos**: Sintéticos
- **Monitoreo**: Completo
- **Acceso**: Restringido

### Producción
- **Propósito**: Operación real
- **Datos**: Reales, backup diario
- **Monitoreo**: 24/7
- **Acceso**: Controlado

## Despliegue con Docker

### 1. Preparación

```bash
# Clona el repositorio
git clone <repository-url>
cd ERP

# Crea archivo de entorno
cp .env.example .env.production
```

### 2. Configuración

Edita `.env.production`:
```bash
# Database
POSTGRES_DB=erp_production
POSTGRES_USER=erp_user
POSTGRES_PASSWORD=contraseña_segura

# API
API_PORT=3000
NODE_ENV=production

# ERPNext
ERPNEXT_API_KEY=tu_api_key
ERPNEXT_API_SECRET=tu_api_secret

# Security
JWT_SECRET=secreto_jwt_muy_largo_y_seguro
ENCRYPTION_KEY=clave_encriptacion_32_chars
```

### 3. Despliegue

```bash
# Construye e inicia servicios
docker-compose -f docker-compose.prod.yml up -d

# Verifica estado
docker-compose ps

# Revisa logs
docker-compose logs -f
```

### 4. Verificación

```bash
# Verifica salud de servicios
curl http://localhost:3000/health

# Verifica frontend
curl http://localhost:3001

# Verifica ERPNext
curl http://localhost:9000
```

## Configuración de Producción

### 1. Base de Datos

```bash
# Accede a PostgreSQL
docker exec -it erp-postgres psql -U erp_user -d erp_production

# Crea usuario de aplicación
CREATE USER app_user WITH PASSWORD 'app_password';
GRANT CONNECT ON DATABASE erp_production TO app_user;
```

### 2. SSL/TLS

```bash
# Genera certificados (Let's Encrypt recomendado)
certbot certonly --standalone -d tu-dominio.com

# Configura nginx para SSL
# Ver nginx/ssl.conf
```

### 3. Firewall

```bash
# Configura UFW (Ubuntu)
ufw allow 22/tcp    # SSH
ufw allow 80/tcp    # HTTP
ufw allow 443/tcp   # HTTPS
ufw enable
```

### 4. Monitoreo

```bash
# Instala Node Exporter
docker run -d \
  --name node-exporter \
  -p 9100:9100 \
  prom/node-exporter

# Configura Prometheus
# Ver monitoring/prometheus.yml
```

## Backup y Recuperación

### 1. Base de Datos

```bash
# Backup automatizado (cron)
0 2 * * * /path/to/backup-db.sh

# Script de backup
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
docker exec erp-postgres pg_dump -U erp_user erp_production > backup_$DATE.sql
```

### 2. Archivos

```bash
# Backup de archivos importantes
tar -czf backup_files_$(date +%Y%m%d).tar.gz \
  config/ \
  docs/ \
  agents/
```

### 3. Recuperación

```bash
# Recuperar base de datos
docker exec -i erp-postgres psql -U erp_user erp_production < backup_20231201_020000.sql

# Recuperar archivos
tar -xzf backup_files_20231201.tar.gz
```

## Actualizaciones

### 1. Planificación

```bash
# Crea punto de recuperación
docker-compose exec erp-postgres pg_dump -U erp_user erp_production > pre_update_backup.sql

# Notifica a usuarios
# Envía email/mensaje de mantenimiento
```

### 2. Ejecución

```bash
# Descarga nueva versión
git fetch origin
git checkout v1.2.0

# Reconstruye imágenes
docker-compose -f docker-compose.prod.yml build --no-cache

# Reinicia servicios
docker-compose -f docker-compose.prod.yml up -d
```

### 3. Verificación

```bash
# Ejecuta health checks
./scripts/health-check.sh

# Verifica funcionalidad crítica
./scripts/smoke-tests.sh

# Monitorea logs
docker-compose logs -f --tail=100
```

### 4. Rollback (si es necesario)

```bash
# Vuelve a versión anterior
git checkout v1.1.0

# Recupera base de datos
docker exec -i erp-postgres psql -U erp_user erp_production < pre_update_backup.sql

# Reinicia servicios
docker-compose -f docker-compose.prod.yml up -d
```

## Monitoreo y Alertas

### 1. Métricas Clave

- **Disponibilidad**: Uptime > 99.9%
- **Response Time**: < 200ms promedio
- **Error Rate**: < 1%
- **CPU Usage**: < 80%
- **Memory Usage**: < 85%
- **Disk Usage**: < 90%

### 2. Alertas

```yaml
# Prometheus alertas
groups:
  - name: erp_alerts
    rules:
      - alert: HighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.01
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "High error rate detected"
          
      - alert: HighMemoryUsage
        expr: node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes < 0.15
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Low memory available"
```

### 3. Dashboards

- **Grafana**: Métricas del sistema
- **Kibana**: Logs y análisis
- **Jaeger**: Distributed tracing

## Seguridad en Producción

### 1. Hardening

```bash
# Actualiza sistema
apt update && apt upgrade -y

# Configura fail2ban
apt install fail2ban
systemctl enable fail2ban

# Configura logrotate
# Ver /etc/logrotate.d/erp
```

### 2. Escaneo de Vulnerabilidades

```bash
# Escanea imágenes Docker
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
  aquasec/trivy image erp-bff:latest

# Escanea dependencias
npm audit
```

### 3. Auditoría

```bash
# Logs de acceso
tail -f /var/log/auth.log

# Logs de aplicación
docker-compose logs -f bff

# Auditoría de base de datos
docker exec erp-postgres psql -U erp_user -d erp_production -c "
  SELECT schemaname, tablename, attname, n_distinct, correlation 
  FROM pg_stats 
  WHERE schemaname = 'public';
"
```

## Troubleshooting

### Problemas Comunes

#### 1. Servicios no inician
```bash
# Verifica logs
docker-compose logs service-name

# Verifica recursos
docker stats

# Verifica puertos
netstat -tulpn | grep :3000
```

#### 2. Base de datos lenta
```bash
# Verifica conexiones
docker exec erp-postgres psql -U erp_user -d erp_production -c "
  SELECT count(*) FROM pg_stat_activity;
"

# Verifica queries lentos
docker exec erp-postgres psql -U erp_user -d erp_production -c "
  SELECT query, mean_time, calls 
  FROM pg_stat_statements 
  ORDER BY mean_time DESC 
  LIMIT 10;
"
```

#### 3. Alto uso de memoria
```bash
# Identifica procesos
docker exec erp-postgres psql -U erp_user -d erp_production -c "
  SELECT pid, usename, application_name, state, query 
  FROM pg_stat_activity 
  WHERE state = 'active';
"

# Termina queries problemáticos
docker exec erp-postgres psql -U erp_user -d erp_production -c "
  SELECT pg_terminate_backend(pid) 
  FROM pg_stat_activity 
  WHERE query LIKE '%problematic_query%';
"
```

## Rendimiento

### 1. Optimización de Base de Datos

```sql
-- Crea índices
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_name ON products(name);

-- Analiza consultas
EXPLAIN ANALYZE SELECT * FROM products WHERE category = 'frutos';

-- Actualiza estadísticas
ANALYZE products;
```

### 2. Caching

```bash
# Configura Redis
# Ver redis/redis.conf

# Monitorea cache
docker exec erp-redis redis-cli info stats
```

### 3. CDN y Assets

```nginx
# Configuración nginx
location /static/ {
    expires 1y;
    add_header Cache-Control "public, immutable";
}
```

## Documentación de Emergencia

### Contactos de Emergencia
- **DevOps**: devops@empresa.com
- **Database Admin**: dba@empresa.com
- **Security**: security@empresa.com

### Procedimientos de Emergencia
1. **Caída del sistema**: Verificar Docker, reiniciar servicios
2. **Pérdida de datos**: Recuperar desde backup más reciente
3. **Security breach**: Aislar sistemas, contactar security
4. **Performance degradation**: Escalar recursos, optimizar queries

### Comunicación
- **Usuarios**: Email, portal interno
- **Equipo**: Slack, llamadas de emergencia
- **Management**: Reportes de incidente

## Automatización

### CI/CD Pipeline
```yaml
# .github/workflows/deploy.yml
name: Deploy to Production
on:
  push:
    tags:
      - 'v*'

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Deploy
        run: |
          docker-compose -f docker-compose.prod.yml up -d
```

### Scripts de Mantenimiento
```bash
#!/bin/bash
# maintenance.sh

# Limpia logs antiguos
find /var/log -name "*.log" -mtime +30 -delete

# Limpia Docker
docker system prune -f

# Verifica salud
./scripts/health-check.sh
```

## Soporte y Mantenimiento

### Contrato de Nivel de Servicio (SLA)
- **Disponibilidad**: 99.9% mensual
- **Response Time**: < 200ms
- **Soporte**: 24/7 para críticos
- **Mantenimiento**: Ventanas definidas

### Procedimientos de Soporte
1. **Ticket Creation**: Sistema de tickets
2. **Triage**: Priorización automática
3. **Resolution**: SLA-based resolution
4. **Follow-up**: Satisfaction survey

### Capacitación del Equipo
- **Onboarding**: Guía de 2 semanas
- **Training**: Sesiones mensuales
- **Documentation**: Actualización continua
- **Knowledge Sharing**: Presentaciones técnicas
"""
        
        guide_file = self.dev_docs_dir / "deployment.md"
        with open(guide_file, 'w', encoding='utf-8') as f:
            f.write(guide_content)
            
    def _generate_main_index(self):
        """Genera índice principal de documentación"""
        
        index_content = """# ERP Frutos Secos - Documentación

Bienvenido a la documentación del ERP Frutos Secos.

## 📖 Guías de Usuario

### [Inicio Rápido](user-guide/quick-start.md)
Guía rápida para empezar a usar el sistema.

### [Importación CSV](user-guide/csv-import.md)
Aprende a importar datos usando archivos CSV.

### [Gestión de Inventario](user-guide/inventory-management.md)
Guía completa para manejar el inventario.

### [Preguntas Frecuentes](user-guide/faq.md)
Respuestas a las preguntas más comunes.

## 📡 Documentación de API

### [Endpoints de API](api/)
Lista completa de endpoints con ejemplos.

### [OpenAPI Specification](api/openapi.json)
Especificación completa en formato OpenAPI.

## 👨‍💻 Guías para Desarrolladores

### [Guía de Desarrollo](developer/development-guide.md)
Todo lo que necesitas para empezar a desarrollar.

### [Arquitectura](developer/architecture.md)
Arquitectura detallada del sistema.

### [Despliegue](developer/deployment.md)
Guía completa de despliegue en producción.

### [Componentes](developer/components/)
Documentación de componentes del sistema.

### [Servicios](developer/services/)
Documentación de servicios backend.

## 🚀 Empezando

### Para Usuarios Nuevos
1. Lee la [Guía de Inicio Rápido](user-guide/quick-start.md)
2. Revisa la [Importación CSV](user-guide/csv-import.md) si necesitas cargar datos
3. Consulta la [Gestión de Inventario](user-guide/inventory-management.md) para operaciones diarias

### Para Desarrolladores
1. Lee la [Guía de Desarrollo](developer/development-guide.md)
2. Revisa la [Arquitectura](developer/architecture.md) para entender el sistema
3. Consulta la [Documentación de API](api/) para integraciones

### Para Administradores
1. Revisa la [Guía de Despliegue](developer/deployment.md)
2. Configura monitoreo y alertas
3. Establece procedimientos de backup

## 🔧 Herramientas y Recursos

### Herramientas
- **Swagger UI**: [http://localhost:3000/api](http://localhost:3000/api)
- **Health Check**: [http://localhost:3000/health](http://localhost:3000/health)
- **Metrics**: [http://localhost:3000/metrics](http://localhost:3000/metrics)

### Recursos Externos
- [Next.js Documentation](https://nextjs.org/docs)
- [NestJS Documentation](https://docs.nestjs.com)
- [ERPNext Documentation](https://docs.erpnext.com)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)

## 📞 Soporte

### Obtener Ayuda
- **Documentación**: Revisa estas guías primero
- **FAQ**: Consulta las [Preguntas Frecuentes](user-guide/faq.md)
- **Issues**: Reporta problemas en el sistema de tickets
- **Contacto**: Contacta al administrador para ayuda personalizada

### Contribuir
- **Documentación**: Envía sugerencias para mejorar esta documentación
- **Bugs**: Reporta errores encontrados
- **Features**: Sugiere nuevas funcionalidades

## 📝 Actualizaciones

Esta documentación se actualiza automáticamente cuando:
- Se agregan nuevos endpoints de API
- Se crean nuevos componentes
- Se modifican servicios
- Se actualizan guías

**Última actualización**: {timestamp}

---

*ERP Frutos Secos - Sistema de Gestión Empresarial*
""".format(timestamp=datetime.now().strftime("%Y-%m-%d %H:%M:%S"))
        
        index_file = self.docs_dir / "README.md"
        with open(index_file, 'w', encoding='utf-8') as f:
            f.write(index_content)
            
    def _generate_changelog(self):
        """Genera changelog"""
        
        changelog_content = """# Changelog

Todos los cambios notables del proyecto ERP Frutos Secos.

El formato se basa en [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
y este proyecto adhiere a [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Sistema completo de 13 agentes autónomos
- Integración con ERPNext vía API
- Sistema de eventos con NATS
- Documentación automática
- Validación de seguridad automática
- Tests automatizados con Chaos Monkey

### Changed
- Arquitectura actualizada a microservicios
- Migración de monolito a BFF + ERPNext
- Mejoras en performance y escalabilidad

### Security
- Implementación de Credential Guardian
- Escaneo automático de vulnerabilidades
- Validación de credenciales expuestas

## [1.0.0] - 2026-03-24

### Added
- Sistema ERP completo para Frutos Secos
- Gestión de inventario
- Importación de datos CSV
- Reportes y análisis
- Interfaz web moderna
- API REST completa
- Autenticación y autorización
- Sistema de notificaciones

### Features
- **Inventario**: Gestión completa de productos y stock
- **Importaciones**: Carga masiva de datos desde CSV
- **Reportes**: Análisis y visualización de datos
- **Usuarios**: Gestión de roles y permisos
- **Configuración**: Personalización del sistema

### Technical
- **Frontend**: Next.js 13+ con TypeScript
- **Backend**: NestJS con TypeScript
- **Database**: PostgreSQL + MariaDB
- **Cache**: Redis para performance
- **Events**: NATS para comunicación asíncrona
- **Testing**: Unit, integration y E2E tests
- **Documentation**: Generación automática

### Security
- JWT tokens para autenticación
- RBAC para autorización
- Encriptación de datos sensibles
- Validación de inputs
- Rate limiting
- CORS configurado

---

## Versionado

Este proyecto utiliza [Semantic Versioning](https://semver.org/).

- **MAJOR**: Cambios incompatibles hacia atrás
- **MINOR**: Funcionalidades nuevas compatibles
- **PATCH**: Correcciones de bugs compatibles

## Contribución

Para contribuir al changelog:
1. Documenta cambios en la sección [Unreleased]
2. Usa categorías estándar (Added, Changed, Deprecated, etc.)
3. Sé específico y conciso
4. Incluye referencias a issues si aplica

## Historia de Cambios por Componente

### Agentes Autónomos
- **Orchestrator**: Coordinación general
- **Memory Agent**: Gestión de contexto
- **Spec Enforcer**: Validación de especificaciones
- **Task Decomposer**: Descomposición de tareas
- **Auto-Indexer**: Indexación automática
- **Domain Architect**: Diseño de arquitectura
- **Backend Specialist**: Generación de código backend
- **Frontend Specialist**: Generación de UI/UX
- **Frappe Schema Agent**: Integración ERPNext
- **Verifier**: Validación de calidad
- **Security Agent**: Protección de credenciales
- **Reactive Agent**: Escucha de eventos
- **Documenter**: Generación de documentación

### Sistema Core
- **API**: REST endpoints completos
- **Database**: Esquemas optimizados
- **Frontend**: Componentes reutilizables
- **Security**: Múltiples capas de protección
- **Performance**: Optimización continua

### Integraciones
- **ERPNext**: Custom fields y workflows
- **NATS**: Event-driven architecture
- **Redis**: Caching distribuido
- **Docker**: Contenerización completa

---

*Para más detalles sobre cambios específicos, consulta la documentación técnica o los commits del repositorio.*
"""
        
        changelog_file = self.docs_dir / "CHANGELOG.md"
        with open(changelog_file, 'w', encoding='utf-8') as f:
            f.write(changelog_content)

# Ejemplo de uso
if __name__ == "__main__":
    documenter = Documenter()
    
    # Generar toda la documentación
    results = documenter.generate_all_documentation()
    
    print(f"\n📚 Resultados de Generación de Documentación:")
    print(f"✅ API Docs: {'Sí' if results['api_docs_generated'] else 'No'}")
    print(f"✅ User Docs: {'Sí' if results['user_docs_generated'] else 'No'}")
    print(f"✅ Dev Docs: {'Sí' if results['dev_docs_generated'] else 'No'}")
    print(f"📊 Componentes documentados: {results['components_documented']}")
    print(f"📡 Endpoints documentados: {results['endpoints_documented']}")
    print(f"📖 Guías generadas: {results['guides_generated']}")
    
    if results['errors']:
        print(f"\n❌ Errores:")
        for error in results['errors']:
            print(f"  - {error}")
    else:
        print(f"\n🎉 Documentación generada exitosamente en: {documenter.docs_dir}")
