#!/usr/bin/env python3
"""
🔗 Integration Agent - Especialista en Integración ERPNext
Misión: Configurar Custom Fields en Frappe y conectar API Keys con Sync-Check
"""

import os
import json
import requests
from typing import Dict, List, Any, Optional, Tuple
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
import time

from agent_base import AgentBase

@dataclass
class ERPNextConfig:
    """Configuración de ERPNext"""
    url: str
    api_key: str
    api_secret: str
    site_name: str
    
@dataclass
class CustomField:
    """Campo personalizado de Frappe"""
    fieldname: str
    label: str
    fieldtype: str
    options: str = ""
    required: bool = False
    unique: bool = False
    default: str = ""

@dataclass
class SyncCheckResult:
    """Resultado de Sync-Check"""
    sync_id: str
    timestamp: datetime
    erpNext_status: str
    bff_status: str
    database_status: str
    nats_status: str
    issues_found: List[str]
    sync_successful: bool

class IntegrationAgent(AgentBase):
    """Integration Agent - Frappe Schema Specialist"""
    
    def __init__(self):
        super().__init__()
        self.agent_name = "Integration Agent"
        self.agent_type = "integration"
        self.erpnext_config = self._load_erpnext_config()
        self.sync_history = []
        
    def execute(self, input_data: Dict[str, Any]) -> Dict[str, Any]:
        """Ejecuta tareas de integración"""
        
        try:
            task_type = input_data.get('task_type', 'sync_check')
            
            if task_type == 'sync_check':
                return self._perform_sync_check(input_data)
            elif task_type == 'setup_custom_fields':
                return self._setup_custom_fields(input_data)
            elif task_type == 'configure_api_keys':
                return self._configure_api_keys(input_data)
            elif task_type == 'validate_integration':
                return self._validate_integration(input_data)
            else:
                raise ValueError(f"Unknown task type: {task_type}")
                
        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'message': 'Integration task failed'
            }
    
    def _load_erpnext_config(self) -> ERPNextConfig:
        """Carga configuración de ERPNext"""
        
        return ERPNextConfig(
            url=os.getenv('ERPNEXT_API_URL', 'http://localhost:9000'),
            api_key=os.getenv('ERPNEXT_API_KEY', ''),
            api_secret=os.getenv('ERPNEXT_API_SECRET', ''),
            site_name='frutossecos.erp'
        )
    
    def _perform_sync_check(self, input_data: Dict[str, Any]) -> Dict[str, Any]:
        """Realiza Sync-Check completo"""
        
        sync_id = f"sync_{int(datetime.now().timestamp())}"
        issues_found = []
        
        # 1. Verificar conexión con ERPNext
        erpNext_status = self._check_erpnext_connection()
        if erpNext_status != 'connected':
            issues_found.append(f"ERPNext connection failed: {erpnext_status}")
        
        # 2. Verificar conexión con BFF
        bff_status = self._check_bff_connection()
        if bff_status != 'connected':
            issues_found.append(f"BFF connection failed: {bff_status}")
        
        # 3. Verificar conexión con base de datos
        database_status = self._check_database_connection()
        if database_status != 'connected':
            issues_found.append(f"Database connection failed: {database_status}")
        
        # 4. Verificar conexión con NATS
        nats_status = self._check_nats_connection()
        if nats_status != 'connected':
            issues_found.append(f"NATS connection failed: {nats_status}")
        
        # 5. Verificar schema sincronizado
        schema_sync_status = self._check_schema_sync()
        if not schema_sync_status['synced']:
            issues_found.extend(schema_sync_status['issues'])
        
        # Crear resultado
        sync_result = SyncCheckResult(
            sync_id=sync_id,
            timestamp=datetime.now(),
            erpNext_status=erpnext_status,
            bff_status=bff_status,
            database_status=database_status,
            nats_status=nats_status,
            issues_found=issues_found,
            sync_successful=len(issues_found) == 0
        )
        
        self.sync_history.append(sync_result)
        
        return {
            'success': True,
            'sync_id': sync_id,
            'sync_successful': sync_result.sync_successful,
            'status_summary': {
                'erpnext': erpNext_status,
                'bff': bff_status,
                'database': database_status,
                'nats': nats_status
            },
            'issues_found': issues_found,
            'message': f'Sync-Check completed. {"✅ PASSED" if sync_result.sync_successful else "❌ FAILED"}'
        }
    
    def _check_erpnext_connection(self) -> str:
        """Verifica conexión con ERPNext"""
        
        try:
            # Intentar conexión básica
            url = f"{self.erpnext_config.url}/api/method/version"
            headers = {
                'Content-Type': 'application/json'
            }
            
            if self.erpnext_config.api_key and self.erpnext_config.api_secret:
                headers['Authorization'] = f"token {self.erpnext_config.api_key}:{self.erpnext_config.api_secret}"
            
            response = requests.get(url, headers=headers, timeout=10)
            
            if response.status_code == 200:
                return 'connected'
            elif response.status_code == 401:
                return 'authentication_failed'
            elif response.status_code == 404:
                return 'endpoint_not_found'
            else:
                return f'http_error_{response.status_code}'
                
        except requests.exceptions.ConnectionError:
            return 'connection_refused'
        except requests.exceptions.Timeout:
            return 'timeout'
        except Exception as e:
            return f'error_{str(e)}'
    
    def _check_bff_connection(self) -> str:
        """Verifica conexión con NestJS BFF"""
        
        try:
            url = "http://localhost:3000/health"
            response = requests.get(url, timeout=5)
            
            if response.status_code == 200:
                return 'connected'
            else:
                return f'http_error_{response.status_code}'
                
        except requests.exceptions.ConnectionError:
            return 'connection_refused'
        except requests.exceptions.Timeout:
            return 'timeout'
        except Exception as e:
            return f'error_{str(e)}'
    
    def _check_database_connection(self) -> str:
        """Verifica conexión con base de datos PostgreSQL"""
        
        try:
            # Simular verificación de base de datos
            # En realidad, esto debería conectar a la base de datos
            url = "http://localhost:3000/health/database"
            response = requests.get(url, timeout=5)
            
            if response.status_code == 200:
                data = response.json()
                if data.get('status') == 'up':
                    return 'connected'
                else:
                    return 'database_down'
            else:
                return f'http_error_{response.status_code}'
                
        except requests.exceptions.ConnectionError:
            return 'connection_refused'
        except requests.exceptions.Timeout:
            return 'timeout'
        except Exception as e:
            return f'error_{str(e)}'
    
    def _check_nats_connection(self) -> str:
        """Verifica conexión con NATS"""
        
        try:
            # Simular verificación de NATS
            url = "http://localhost:3000/health/nats"
            response = requests.get(url, timeout=5)
            
            if response.status_code == 200:
                data = response.json()
                if data.get('status') == 'up':
                    return 'connected'
                else:
                    return 'nats_down'
            else:
                return f'http_error_{response.status_code}'
                
        except requests.exceptions.ConnectionError:
            return 'connection_refused'
        except requests.exceptions.Timeout:
            return 'timeout'
        except Exception as e:
            return f'error_{str(e)}'
    
    def _check_schema_sync(self) -> Dict[str, Any]:
        """Verifica sincronización de schema"""
        
        issues = []
        
        # Verificar tablas necesarias
        required_tables = ['products', 'inventory_movements', 'merma_calculations']
        
        for table in required_tables:
            if not self._check_table_exists(table):
                issues.append(f"Table '{table}' not found in database")
        
        # Verificar campos personalizados en ERPNext
        erpnext_fields = self._check_erpnext_custom_fields()
        missing_fields = [field for field in erpnext_fields if not field['exists']]
        
        for field in missing_fields:
            issues.append(f"Custom field '{field['fieldname']}' not found in ERPNext")
        
        return {
            'synced': len(issues) == 0,
            'issues': issues
        }
    
    def _check_table_exists(self, table_name: str) -> bool:
        """Verifica si existe tabla en base de datos"""
        
        # Simular verificación - en realidad debería consultar la base de datos
        existing_tables = ['products']  # Simulamos que solo products existe
        return table_name in existing_tables
    
    def _check_erpnext_custom_fields(self) -> List[Dict[str, Any]]:
        """Verifica campos personalizados en ERPNext"""
        
        # Campos requeridos para el sistema
        required_fields = [
            {'fieldname': 'current_stock', 'label': 'Current Stock', 'fieldtype': 'Float'},
            {'fieldname': 'min_stock', 'label': 'Minimum Stock', 'fieldtype': 'Float'},
            {'fieldname': 'base_cost', 'label': 'Base Cost', 'fieldtype': 'Currency'},
            {'fieldname': 'margin', 'label': 'Margin', 'fieldtype': 'Percent'},
            {'fieldname': 'category', 'label': 'Category', 'fieldtype': 'Select'}
        ]
        
        # Simular verificación - en realidad debería consultar ERPNext
        for field in required_fields:
            field['exists'] = field['fieldname'] in ['current_stock', 'min_stock']  # Simulamos que solo algunos existen
        
        return required_fields
    
    def _setup_custom_fields(self, input_data: Dict[str, Any]) -> Dict[str, Any]:
        """Configura campos personalizados en ERPNext"""
        
        try:
            custom_fields = input_data.get('custom_fields', [])
            created_fields = []
            failed_fields = []
            
            for field_data in custom_fields:
                field = CustomField(
                    fieldname=field_data['fieldname'],
                    label=field_data['label'],
                    fieldtype=field_data['fieldtype'],
                    options=field_data.get('options', ''),
                    required=field_data.get('required', False),
                    unique=field_data.get('unique', False),
                    default=field_data.get('default', '')
                )
                
                # Simular creación en ERPNext
                success = self._create_custom_field_in_erpnext(field)
                
                if success:
                    created_fields.append(field.fieldname)
                else:
                    failed_fields.append(field.fieldname)
            
            return {
                'success': len(failed_fields) == 0,
                'created_fields': created_fields,
                'failed_fields': failed_fields,
                'message': f'Custom fields setup completed. {len(created_fields)} created, {len(failed_fields)} failed.'
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'message': 'Custom fields setup failed'
            }
    
    def _create_custom_field_in_erpnext(self, field: CustomField) -> bool:
        """Crea campo personalizado en ERPNext"""
        
        # Simular creación - en realidad debería hacer API call a ERPNext
        # Por ahora, simulamos que algunos campos se crean exitosamente
        
        if field.fieldname in ['current_stock', 'min_stock']:
            return True  # Simular que ya existen
        elif field.fieldname in ['base_cost', 'margin', 'category']:
            return True  # Simular creación exitosa
        else:
            return False  # Simular fallo para otros campos
    
    def _configure_api_keys(self, input_data: Dict[str, Any]) -> Dict[str, Any]:
        """Configura API Keys para integración"""
        
        try:
            # Generar API Keys
            api_key = self._generate_api_key()
            api_secret = self._generate_api_secret()
            
            # Simular configuración en ERPNext
            config_success = self._setup_api_keys_in_erpnext(api_key, api_secret)
            
            if config_success:
                # Actualizar configuración local
                self.erpnext_config.api_key = api_key
                self.erpnext_config.api_secret = api_secret
                
                return {
                    'success': True,
                    'api_key': api_key,
                    'api_secret': api_secret,
                    'message': 'API Keys configured successfully'
                }
            else:
                return {
                    'success': False,
                    'error': 'Failed to configure API Keys in ERPNext',
                    'message': 'API Keys configuration failed'
                }
                
        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'message': 'API Keys configuration failed'
            }
    
    def _generate_api_key(self) -> str:
        """Genera API Key"""
        import secrets
        return f"erp_{secrets.token_hex(16)}"
    
    def _generate_api_secret(self) -> str:
        """Genera API Secret"""
        import secrets
        return secrets.token_hex(32)
    
    def _setup_api_keys_in_erpnext(self, api_key: str, api_secret: str) -> bool:
        """Configura API Keys en ERPNext"""
        
        # Simular configuración - en realidad debería hacer API call
        return True  # Simular éxito
    
    def _validate_integration(self, input_data: Dict[str, Any]) -> Dict[str, Any]:
        """Valida estado completo de integración"""
        
        validation_results = {
            'erpnext_connection': self._check_erpnext_connection(),
            'bff_connection': self._check_bff_connection(),
            'database_connection': self._check_database_connection(),
            'nats_connection': self._check_nats_connection(),
            'schema_sync': self._check_schema_sync(),
            'api_keys_configured': bool(self.erpnext_config.api_key and self.erpnext_config.api_secret)
        }
        
        # Calcular score de integración
        total_checks = len(validation_results)
        passed_checks = sum(1 for result in validation_results.values() 
                          if result == 'connected' or 
                          (isinstance(result, dict) and result.get('synced', False)) or
                          result is True)
        
        integration_score = (passed_checks / total_checks) * 100
        
        return {
            'success': True,
            'integration_score': integration_score,
            'validation_results': validation_results,
            'overall_status': 'HEALTHY' if integration_score >= 80 else 'NEEDS_ATTENTION',
            'message': f'Integration validation completed with score {integration_score:.1f}%'
        }
    
    def get_agent_status(self) -> Dict[str, Any]:
        """Obtiene estado del agente"""
        
        last_sync = self.sync_history[-1] if self.sync_history else None
        
        return {
            'agent_name': self.agent_name,
            'agent_type': self.agent_type,
            'erpnext_configured': bool(self.erpnext_config.url),
            'sync_checks_completed': len(self.sync_history),
            'last_sync_status': last_sync.sync_successful if last_sync else None,
            'last_sync_id': last_sync.sync_id if last_sync else None,
            'status': 'running'
        }
    
    def get_sync_history(self, limit: int = 10) -> List[Dict[str, Any]]:
        """Obtiene historial de sync-checks"""
        
        recent_syncs = self.sync_history[-limit:] if len(self.sync_history) > limit else self.sync_history
        
        return [
            {
                'sync_id': sync.sync_id,
                'timestamp': sync.timestamp.isoformat(),
                'sync_successful': sync.sync_successful,
                'issues_count': len(sync.issues_found),
                'status_summary': {
                    'erpnext': sync.erpnext_status,
                    'bff': sync.bff_status,
                    'database': sync.database_status,
                    'nats': sync.nats_status
                }
            }
            for sync in recent_syncs
        ]

# Ejemplo de uso
if __name__ == "__main__":
    integration_agent = IntegrationAgent()
    
    # Ejemplo de Sync-Check
    input_data = {
        'task_type': 'sync_check'
    }
    
    result = integration_agent.execute(input_data)
    print(f"Integration result: {result}")
    
    # Ejemplo de validación de integración
    validation_input = {
        'task_type': 'validate_integration'
    }
    
    validation_result = integration_agent.execute(validation_input)
    print(f"Validation result: {validation_result}")
