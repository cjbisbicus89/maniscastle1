#!/usr/bin/env python3
"""
 Spec Enforcer - Conectado a Rules y Orquestador
Misión: Convierte RFC a SPEC.md con contratos obligatorios
"""

import os
import json
import re
from typing import Dict, List, Any, Optional, Tuple
from dataclasses import dataclass, asdict
from datetime import datetime
from pathlib import Path

from agent_base import AgentBase

@dataclass
class SpecContract:
    """Contrato para especificaciones de módulo"""
    module_name: str
    version: str
    description: str
    endpoints: List[Dict[str, Any]]
    data_models: List[Dict[str, Any]]
    business_rules: List[str]
    validation_rules: Dict[str, Any]
    error_handling: Dict[str, Any]

class SpecEnforcer(AgentBase):
    """Spec Enforcer conectado a reglas y orquestador"""
    
    def __init__(self):
        super().__init__('spec-enforcer')
        self.project_root = Path("c:/ERP")
        self.specs_dir = self.project_root / "specs"
        
        # Asegurar que el directorio specs exista
        self.specs_dir.mkdir(parents=True, exist_ok=True)
        
        print("✅ Spec Enforcer connected to project rules and orchestrator")

    def execute(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """Ejecuta conversión de RFC a SPEC.md con validación de reglas"""
        
        print(f"📝 {self.agent_name}: Starting RFC to SPEC conversion")
        
        # Validación previa contra reglas
        validation_result = self.pre_execute_validation(data)
        
        try:
            rfc_content = data.get('rfc_content', {})
            
            # Notificar inicio al orquestador
            self.notify_orchestrator('execution_started', {
                'rfc_title': rfc_content.get('title', 'Unknown'),
                'step': 'rfc_to_spec_conversion'
            })
            
            # Validar RFC contra reglas de validación
            if not self._validate_rfc_against_rules(rfc_content):
                raise ValueError("RFC doesn't follow validation rules")
            
            # Crear SPEC.md usando método existente
            spec_file = self.create_spec_from_rfc(rfc_content)
            
            # Actualizar datos compartidos
            self.update_shared_data('latest_spec_file', spec_file)
            self.update_shared_data('spec_module', rfc_content.get('module_name', 'unknown'))
            
            result = {
                'success': True,
                'spec_file': spec_file,
                'module_name': rfc_content.get('module_name'),
                'validation_passed': True,
                'follows_rules': True
            }
            
            # Validación posterior
            self.post_execute_validation(result)
            
            # Notificar completion al orquestador
            self.notify_orchestrator('execution_completed', result)
            
            return result
            
        except Exception as e:
            error_result = {
                'success': False,
                'error': str(e),
                'validation_passed': False
            }
            
            self.notify_orchestrator('execution_failed', error_result)
            raise e
    
    def _validate_rfc_against_rules(self, rfc: Dict[str, Any]) -> bool:
        """Valida RFC contra reglas del proyecto"""
        
        # Obtener reglas de validación
        validation_rules = self.rules.get('validation', {}).get('content', '')
        
        # Validar estructura básica
        if not self._validate_rfc(rfc):
            return False
        
        # Validar contra reglas específicas si existen
        if validation_rules:
            # Aquí se pueden agregar validaciones específicas del proyecto
            pass
        
        return True
    
    def ensure_specs_directory(self):
        """Asegura que el directorio /specs exista"""
        if not os.path.exists(self.specs_dir):
            os.makedirs(self.specs_dir)
            
    def create_spec_from_rfc(self, rfc_content: Dict[str, Any]) -> str:
        """Convierte RFC a SPEC.md con contratos obligatorios"""
        
        # Validar RFC mínimo
        self._validate_rfc(rfc_content)
        
        # Crear contrato
        contract = self._build_contract(rfc_content)
        
        # Generar SPEC.md
        spec_content = self._generate_spec_md(contract)
        
        # Guardar en /specs
        spec_path = os.path.join(self.specs_dir, f"{contract.module_name.lower()}-spec.md")
        
        with open(spec_path, 'w', encoding='utf-8') as f:
            f.write(spec_content)
            
        return spec_path
        
    def _validate_rfc(self, rfc: Dict[str, Any]):
        """Valida que el RFC tenga información mínima requerida"""
        required_fields = ['module_name', 'description', 'requirements']
        
        for field in required_fields:
            if field not in rfc:
                raise ValueError(f"RFC missing required field: {field}")
                
    def _build_contract(self, rfc: Dict[str, Any]) -> SpecContract:
        """Construye el contrato de especificación"""
        
        return SpecContract(
            module_name=rfc['module_name'],
            version="1.0.0",
            description=rfc['description'],
            endpoints=self._extract_endpoints(rfc),
            data_models=self._extract_data_models(rfc),
            business_rules=self._extract_business_rules(rfc),
            validation_rules=self._build_validation_rules(rfc),
            error_handling=self._build_error_handling(rfc)
        )
        
    def _extract_endpoints(self, rfc: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Extrae y estructura endpoints del RFC"""
        endpoints = []
        
        if 'endpoints' in rfc:
            for endpoint in rfc['endpoints']:
                structured_endpoint = {
                    'method': endpoint.get('method', 'GET'),
                    'path': endpoint.get('path', ''),
                    'description': endpoint.get('description', ''),
                    'request_schema': endpoint.get('request_schema', {}),
                    'response_schema': endpoint.get('response_schema', {}),
                    'auth_required': endpoint.get('auth_required', True),
                    'rate_limit': endpoint.get('rate_limit', '100/hour')
                }
                endpoints.append(structured_endpoint)
                
        return endpoints
        
    def _extract_data_models(self, rfc: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Extrae modelos de datos del RFC"""
        models = []
        
        if 'data_models' in rfc:
            for model in rfc['data_models']:
                structured_model = {
                    'name': model.get('name', ''),
                    'table_name': self._to_snake_case(model.get('name', '')),
                    'fields': self._structure_fields(model.get('fields', [])),
                    'indexes': model.get('indexes', []),
                    'relationships': model.get('relationships', [])
                }
                models.append(structured_model)
                
        return models
        
    def _structure_fields(self, fields: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Estructura campos con tipos y validaciones"""
        structured_fields = []
        
        for field in fields:
            structured_field = {
                'name': field.get('name', ''),
                'type': field.get('type', 'string'),
                'required': field.get('required', False),
                'nullable': field.get('nullable', True),
                'default': field.get('default', None),
                'validation': field.get('validation', {}),
                'description': field.get('description', '')
            }
            structured_fields.append(structured_field)
            
        return structured_fields
        
    def _extract_business_rules(self, rfc: Dict[str, Any]) -> List[str]:
        """Extrae reglas de negocio del RFC"""
        return rfc.get('business_rules', [])
        
    def _build_validation_rules(self, rfc: Dict[str, Any]) -> Dict[str, Any]:
        """Construye reglas de validación con Zod/TypeScript"""
        return {
            'input_validation': 'zod schemas required',
            'output_validation': 'type-safe responses',
            'error_codes': rfc.get('error_codes', {}),
            'field_constraints': rfc.get('field_constraints', {})
        }
        
    def _build_error_handling(self, rfc: Dict[str, Any]) -> Dict[str, Any]:
        """Construye especificación de manejo de errores"""
        return {
            'global_exception_filter': True,
            'error_response_format': {
                'error': True,
                'message': 'string',
                'code': 'string',
                'details': 'object'
            },
            'logging': 'structured with correlation_id',
            'retry_logic': rfc.get('retry_logic', {})
        }
        
    def _generate_spec_md(self, contract: SpecContract) -> str:
        """Genera el contenido del archivo SPEC.md"""
        
        spec_md = f"""# 📋 SPEC: {contract.module_name}

**Versión:** {contract.version}  
**Fecha:** {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}  
**Autor:** Spec Enforcer Agent

---

## 🎯 Descripción del Módulo
{contract.description}

---

## 🔌 Endpoints API

"""
        
        for endpoint in contract.endpoints:
            spec_md += f"""
### {endpoint['method']} {endpoint['path']}
- **Descripción:** {endpoint['description']}
- **Autenticación:** {'Requerida' if endpoint['auth_required'] else 'Opcional'}
- **Rate Limit:** {endpoint['rate_limit']}

**Request Schema:**
```json
{json.dumps(endpoint.get('request_schema', {}), indent=2)}
```

**Response Schema:**
```json
{json.dumps(endpoint.get('response_schema', {}), indent=2)}
```
"""
            
        spec_md += "\n---\n\n## 📊 Modelos de Datos\n\n"
        
        for model in contract.data_models:
            spec_md += f"""
### {model['name']}

**Tabla:** `{model['table_name']}`

| Campo | Tipo | Requerido | Nullable | Default | Descripción |
|-------|------|-----------|----------|---------|-------------|
"""
            
            for field in model['fields']:
                req = '✅' if field['required'] else '❌'
                nullable = '✅' if field['nullable'] else '❌'
                default = field['default'] or '-'
                
                spec_md += f"| {field['name']} | {field['type']} | {req} | {nullable} | {default} | {field['description']} |\n"
                
        spec_md += "\n---\n\n## 🏛️ Reglas de Negocio\n\n"
        
        for i, rule in enumerate(contract.business_rules, 1):
            spec_md += f"{i}. {rule}\n"
            
        spec_md += "\n---\n\n## ✅ Reglas de Validación\n\n"
        spec_md += f"- **Input Validation:** {contract.validation_rules['input_validation']}\n"
        spec_md += f"- **Output Validation:** {contract.validation_rules['output_validation']}\n"
        spec_md += f"- **Field Constraints:** {json.dumps(contract.validation_rules['field_constraints'], indent=2)}\n"
        
        spec_md += "\n---\n\n## 🚨 Manejo de Errores\n\n"
        spec_md += f"- **Global Exception Filter:** {contract.error_handling['global_exception_filter']}\n"
        spec_md += f"- **Logging:** {contract.error_handling['logging']}\n"
        spec_md += f"- **Error Response Format:**\n```json\n{json.dumps(contract.error_handling['error_response_format'], indent=2)}\n```\n"
        
        spec_md += "\n---\n\n## 🔧 Contratos TypeScript\n\n"
        spec_md += self._generate_typescript_contracts(contract)
        
        spec_md += "\n---\n\n## 🧪 Tests Requeridos\n\n"
        spec_md += "- Unit tests para cada endpoint\n"
        spec_md += "- Integration tests con ERPNext\n"
        spec_md += "- Validation tests con datos de borde\n"
        spec_md += "- Performance tests bajo carga\n"
        
        return spec_md
        
    def _generate_typescript_contracts(self, contract: SpecContract) -> str:
        """Genera contratos TypeScript/Zod para el módulo"""
        
        ts_contracts = f"""
```typescript
// Contratos para {contract.module_name}
import {{ z }} from 'zod';

"""
        
        # Generar schemas para cada modelo
        for model in contract.data_models:
            ts_contracts += f"// {model['name']} Schema\n"
            ts_contracts += f"export const {model['name'].lower()}Schema = z.object({{\n"
            
            for field in model['fields']:
                field_type = self._map_to_zod_type(field['type'])
                optional = "" if field['required'] else ".optional()"
                nullable = ".nullable()" if field['nullable'] else ""
                
                ts_contracts += f"  {field['name']}: {field_type}{optional}{nullable},\n"
                
            ts_contracts += "});\n\n"
            
        # Generar tipos para endpoints
        for endpoint in contract.endpoints:
            if endpoint['request_schema']:
                ts_contracts += f"// {endpoint['method']} {endpoint['path']} Request\n"
                ts_contracts += f"export interface {endpoint['method'].lower()}{endpoint['path'].replace('/', '').capitalize()}}Request {{\n"
                
                for key, value in endpoint['request_schema'].items():
                    ts_contracts += f"  {key}: {value};\n"
                    
                ts_contracts += "}\n\n"
                
        ts_contracts += "```"
        
        return ts_contracts
        
    def _map_to_zod_type(self, field_type: str) -> str:
        """Mapea tipos de campo a tipos Zod"""
        type_mapping = {
            'string': 'z.string()',
            'number': 'z.number()',
            'integer': 'z.number().int()',
            'boolean': 'z.boolean()',
            'date': 'z.date()',
            'datetime': 'z.datetime()',
            'email': 'z.string().email()',
            'uuid': 'z.string().uuid()',
            'text': 'z.string().max(65535)',
            'json': 'z.record(z.any())'
        }
        
        return type_mapping.get(field_type.lower(), 'z.string()')
        
    def _to_snake_case(self, text: str) -> str:
        """Convierte texto a snake_case"""
        return re.sub(r'(?<!^)(?=[A-Z])', '_', text).lower()
        
    def validate_existing_spec(self, spec_path: str) -> bool:
        """Valida que un SPEC existente cumpla los estándares"""
        if not os.path.exists(spec_path):
            return False
            
        with open(spec_path, 'r', encoding='utf-8') as f:
            content = f.read()
            
        # Validar secciones obligatorias
        required_sections = [
            '## 🔌 Endpoints API',
            '## 📊 Modelos de Datos', 
            '## 🏛️ Reglas de Negocio',
            '## ✅ Reglas de Validación',
            '## 🔧 Contratos TypeScript'
        ]
        
        for section in required_sections:
            if section not in content:
                return False
                
        return True

# Ejemplo de uso
if __name__ == "__main__":
    # RFC de ejemplo para módulo de importación CSV
    example_rfc = {
        "module_name": "CSVImport",
        "description": "Módulo para importar datos de archivos CSV al ERP",
        "requirements": [
            "Procesar archivos CSV de inventario",
            "Validar estructura de datos",
            "Integrar con ERPNext"
        ],
        "endpoints": [
            {
                "method": "POST",
                "path": "/api/csv/import",
                "description": "Importa datos desde archivo CSV",
                "request_schema": {
                    "file": "File",
                    "type": "string",
                    "validation": "boolean"
                },
                "response_schema": {
                    "success": "boolean",
                    "records_processed": "number",
                    "errors": "array"
                }
            }
        ],
        "data_models": [
            {
                "name": "CSVImportRecord",
                "fields": [
                    {"name": "id", "type": "uuid", "required": True, "nullable": False},
                    {"name": "file_name", "type": "string", "required": True, "nullable": False},
                    {"name": "status", "type": "string", "required": True, "nullable": False},
                    {"name": "records_count", "type": "integer", "required": False, "nullable": True}
                ]
            }
        ],
        "business_rules": [
            "Solo se permiten archivos CSV",
            "El tamaño máximo es 10MB",
            "Se debe validar estructura antes de importar"
        ]
    }
    
    spec_enforcer = SpecEnforcer()
    spec_path = spec_enforcer.create_spec_from_rfc(example_rfc)
    print(f"SPEC creado en: {spec_path}")
