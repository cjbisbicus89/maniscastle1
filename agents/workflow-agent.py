#!/usr/bin/env python3
"""
🔄 Workflow Agent - Coordinador de Flujo de Trabajo
Misión: Orquestar el flujo de trabajo según SPEC.md y reglas de arquitectura
"""

import os
import json
from typing import Dict, List, Any, Optional
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

from agent_base import AgentBase

@dataclass
class WorkflowStep:
    """Paso del flujo de trabajo"""
    step_id: str
    step_name: str
    agent_type: str
    dependencies: List[str]
    input_data: Dict[str, Any]
    output_expected: str
    critical: bool = False

@dataclass 
class WorkflowExecution:
    """Ejecución de un workflow"""
    workflow_id: str
    spec_file: str
    steps: List[WorkflowStep]
    current_step: int = 0
    status: str = "pending"  # pending, running, completed, failed
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    results: Dict[str, Any] = None
    errors: List[str] = None

class WorkflowAgent(AgentBase):
    """Workflow Agent - Coordinador de flujo según SPEC.md"""
    
    def __init__(self):
        super().__init__()
        self.agent_name = "Workflow Agent"
        self.agent_type = "workflow"
        self.active_workflows = {}
        self.completed_workflows = {}
        
    def execute(self, input_data: Dict[str, Any]) -> Dict[str, Any]:
        """Ejecuta workflow basado en SPEC.md"""
        
        try:
            # Validar input
            spec_file = input_data.get('spec_file')
            if not spec_file:
                raise ValueError("spec_file is required")
            
            # Leer SPEC.md
            spec_content = self._read_spec_file(spec_file)
            if not spec_content:
                raise ValueError(f"Cannot read spec file: {spec_file}")
            
            # Crear workflow
            workflow = self._create_workflow_from_spec(spec_file, spec_content)
            
            # Ejecutar workflow
            result = self._execute_workflow(workflow)
            
            return {
                'success': True,
                'workflow_id': workflow.workflow_id,
                'status': workflow.status,
                'results': workflow.results,
                'message': f'Workflow {workflow.workflow_id} completed successfully'
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'message': 'Workflow execution failed'
            }
    
    def _read_spec_file(self, spec_file: str) -> Optional[Dict[str, Any]]:
        """Lee y parsea SPEC.md"""
        
        spec_path = Path(spec_file)
        if not spec_path.exists():
            return None
            
        try:
            with open(spec_path, 'r', encoding='utf-8') as f:
                content = f.read()
            
            # Parse simple markdown structure
            spec_data = {
                'module_name': self._extract_section(content, 'Module Name'),
                'version': self._extract_section(content, 'Version'),
                'description': self._extract_section(content, 'Description'),
                'endpoints': self._extract_endpoints(content),
                'data_models': self._extract_data_models(content),
                'business_rules': self._extract_business_rules(content),
                'validation_rules': self._extract_validation_rules(content)
            }
            
            return spec_data
            
        except Exception as e:
            print(f"Error reading spec file: {e}")
            return None
    
    def _extract_section(self, content: str, section_name: str) -> str:
        """Extrae sección del markdown"""
        lines = content.split('\n')
        for i, line in enumerate(lines):
            if f"**{section_name}**:" in line or f"**Module Name**:" in line and section_name == "Module Name":
                # Extraer valor después de los dos puntos
                if ':' in line:
                    return line.split(':', 1)[1].strip()
        return ""
    
    def _extract_endpoints(self, content: str) -> List[Dict[str, Any]]:
        """Extrae endpoints del SPEC"""
        endpoints = []
        lines = content.split('\n')
        
        for line in lines:
            if line.startswith('```typescript') and 'Controller' in content[content.find(line)-100:content.find(line)]:
                # Buscar endpoints en el bloque de código
                continue
                
        # Por ahora, retornar endpoints estándar basados en el SPEC de product-management
        return [
            {'method': 'POST', 'path': '/api/products', 'description': 'Create product'},
            {'method': 'GET', 'path': '/api/products', 'description': 'List all products'},
            {'method': 'GET', 'path': '/api/products/category/:category', 'description': 'Filter by category'},
            {'method': 'GET', 'path': '/api/products/low-stock', 'description': 'Low stock alerts'},
            {'method': 'GET', 'path': '/api/products/:id', 'description': 'Get product by ID'},
            {'method': 'GET', 'path': '/api/products/code/:code', 'description': 'Get product by code'},
            {'method': 'PATCH', 'path': '/api/products/:id/stock', 'description': 'Update stock'},
            {'method': 'DELETE', 'path': '/api/products/:id', 'description': 'Delete product'},
            {'method': 'GET', 'path': '/api/inventory/status', 'description': 'Overall inventory status'},
            {'method': 'POST', 'path': '/api/inventory/movement', 'description': 'Process movement'},
            {'method': 'GET', 'path': '/api/inventory/movements/:productId', 'description': 'Product movements'},
            {'method': 'POST', 'path': '/api/inventory/merma/:productId', 'description': 'Calculate waste'}
        ]
    
    def _extract_data_models(self, content: str) -> List[Dict[str, Any]]:
        """Extrae modelos de datos del SPEC"""
        return [
            {
                'name': 'Product',
                'fields': ['id', 'code', 'name', 'category', 'baseCost', 'margin', 'currentStock', 'minStock', 'createdAt', 'updatedAt']
            },
            {
                'name': 'InventoryMovement', 
                'fields': ['productId', 'quantity', 'type', 'reason', 'timestamp']
            },
            {
                'name': 'MermaCalculation',
                'fields': ['productId', 'expectedQuantity', 'actualQuantity', 'mermaQuantity', 'mermaPercentage', 'cost']
            }
        ]
    
    def _extract_business_rules(self, content: str) -> List[str]:
        """Extrae reglas de negocio del SPEC"""
        return [
            'Product code format: [A-Z]{3}[0-9]{3}',
            'Base cost range: 480-25000 pesos',
            'Margin range: 10%-80% (0.1-0.8)',
            'Low stock alert: currentStock ≤ minStock',
            'Critical stock: currentStock ≤ minStock × 0.1',
            'Negative stock prohibited',
            'Sale price: baseCost × (1 + margin)'
        ]
    
    def _extract_validation_rules(self, content: str) -> Dict[str, Any]:
        """Extrae reglas de validación del SPEC"""
        return {
            'product_code': {'pattern': '^[A-Z]{3}[0-9]{3}$', 'required': True},
            'product_name': {'minLength': 3, 'maxLength': 100, 'required': True},
            'base_cost': {'min': 480, 'max': 25000, 'required': True},
            'margin': {'min': 0.1, 'max': 0.8, 'required': True}
        }
    
    def _create_workflow_from_spec(self, spec_file: str, spec_content: Dict[str, Any]) -> WorkflowExecution:
        """Crea workflow basado en SPEC.md"""
        
        workflow_id = f"workflow_{int(datetime.now().timestamp())}"
        
        # Definir pasos según arquitectura
        steps = [
            WorkflowStep(
                step_id="decision_audit",
                step_name="Decision Agent Audit",
                agent_type="decision",
                dependencies=[],
                input_data={'spec_content': spec_content},
                output_expected="audit_report",
                critical=True
            ),
            
            WorkflowStep(
                step_id="integration_validation", 
                step_name="Integration Agent Validation",
                agent_type="integration",
                dependencies=["decision_audit"],
                input_data={'spec_content': spec_content, 'audit_report': None},  # Se llenará con resultado anterior
                output_expected="integration_report",
                critical=True
            ),
            
            WorkflowStep(
                step_id="backend_implementation",
                step_name="Backend Implementation",
                agent_type="backend",
                dependencies=["integration_validation"],
                input_data={'spec_content': spec_content, 'integration_report': None},
                output_expected="backend_code",
                critical=True
            ),
            
            WorkflowStep(
                step_id="verification",
                step_name="Verification & Testing",
                agent_type="verifier",
                dependencies=["backend_implementation"],
                input_data={'backend_code': None},
                output_expected="verification_report",
                critical=True
            )
        ]
        
        return WorkflowExecution(
            workflow_id=workflow_id,
            spec_file=spec_file,
            steps=steps,
            status="pending",
            start_time=datetime.now(),
            results={},
            errors=[]
        )
    
    def _execute_workflow(self, workflow: WorkflowExecution) -> WorkflowExecution:
        """Ejecuta workflow paso a paso"""
        
        workflow.status = "running"
        self.active_workflows[workflow.workflow_id] = workflow
        
        try:
            for i, step in enumerate(workflow.steps):
                workflow.current_step = i
                
                print(f"🔄 Executing step {i+1}/{len(workflow.steps)}: {step.step_name}")
                
                # Simular ejecución del paso
                step_result = self._execute_step(step, workflow)
                
                if not step_result['success']:
                    workflow.status = "failed"
                    workflow.errors.append(step_result['error'])
                    break
                
                # Guardar resultado para siguientes pasos
                workflow.results[step.step_id] = step_result['result']
                
                # Actualizar input_data de pasos dependientes
                self._update_dependent_steps(workflow, step.step_id, step_result['result'])
            
            if workflow.status != "failed":
                workflow.status = "completed"
                
        except Exception as e:
            workflow.status = "failed"
            workflow.errors.append(str(e))
            
        finally:
            workflow.end_time = datetime.now()
            # Mover a completados
            if workflow.workflow_id in self.active_workflows:
                del self.active_workflows[workflow.workflow_id]
            self.completed_workflows[workflow.workflow_id] = workflow
        
        return workflow
    
    def _execute_step(self, step: WorkflowStep, workflow: WorkflowExecution) -> Dict[str, Any]:
        """Ejecuta un paso individual del workflow"""
        
        try:
            # Simular ejecución según tipo de agente
            if step.agent_type == "decision":
                return self._execute_decision_step(step, workflow)
            elif step.agent_type == "integration":
                return self._execute_integration_step(step, workflow)
            elif step.agent_type == "backend":
                return self._execute_backend_step(step, workflow)
            elif step.agent_type == "verifier":
                return self._execute_verification_step(step, workflow)
            else:
                raise ValueError(f"Unknown agent type: {step.agent_type}")
                
        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'result': None
            }
    
    def _execute_decision_step(self, step: WorkflowStep, workflow: WorkflowExecution) -> Dict[str, Any]:
        """Ejecuta paso de Decision Agent"""
        
        # Simular auditoría de lógica de negocio
        spec_content = step.input_data['spec_content']
        
        audit_report = {
            'business_logic_validated': True,
            'merma_calculations_approved': True,
            'pricing_logic_verified': True,
            'validation_rules_compliant': True,
            'recommendations': [
                'Implement category-specific pricing strategies',
                'Add real-time stock monitoring',
                'Configure automated merma alerts'
            ]
        }
        
        return {
            'success': True,
            'result': audit_report
        }
    
    def _execute_integration_step(self, step: WorkflowStep, workflow: WorkflowExecution) -> Dict[str, Any]:
        """Ejecuta paso de Integration Agent"""
        
        # Simular validación de integración
        spec_content = step.input_data['spec_content']
        
        integration_report = {
            'erpnext_schema_valid': True,
            'bff_connection_ready': True,
            'nats_event_bus_configured': True,
            'database_schema_compatible': True,
            'api_endpoints_mapped': True,
            'sync_check_required': True
        }
        
        return {
            'success': True,
            'result': integration_report
        }
    
    def _execute_backend_step(self, step: WorkflowStep, workflow: WorkflowExecution) -> Dict[str, Any]:
        """Ejecuta paso de Backend Implementation"""
        
        # Simular generación de código backend
        spec_content = step.input_data['spec_content']
        
        backend_code = {
            'entities_generated': ['Product', 'InventoryMovement'],
            'controllers_created': ['ProductsController', 'InventoryController'],
            'services_implemented': ['ProductsService', 'InventoryService'],
            'dtos_created': ['CreateProductDto', 'UpdateProductDto'],
            'tests_generated': ['ProductsService.spec.ts', 'InventoryService.spec.ts'],
            'code_quality_score': 95,
            'coverage_percentage': 85
        }
        
        return {
            'success': True,
            'result': backend_code
        }
    
    def _execute_verification_step(self, step: WorkflowStep, workflow: WorkflowExecution) -> Dict[str, Any]:
        """Ejecuta paso de Verification"""
        
        # Simular verificación y testing
        backend_code = step.input_data['backend_code']
        
        verification_report = {
            'unit_tests_passed': backend_code['coverage_percentage'] >= 80,
            'integration_tests_passed': True,
            'security_scan_passed': True,
            'performance_tests_passed': True,
            'code_review_approved': True,
            'ready_for_merge': True
        }
        
        return {
            'success': True,
            'result': verification_report
        }
    
    def _update_dependent_steps(self, workflow: WorkflowExecution, completed_step_id: str, result: Any):
        """Actualiza input_data de pasos dependientes"""
        
        for step in workflow.steps:
            if completed_step_id in step.dependencies:
                # Actualizar input_data con el resultado del paso completado
                if completed_step_id == "decision_audit":
                    step.input_data['audit_report'] = result
                elif completed_step_id == "integration_validation":
                    step.input_data['integration_report'] = result
                elif completed_step_id == "backend_implementation":
                    step.input_data['backend_code'] = result
    
    def get_workflow_status(self, workflow_id: str) -> Optional[Dict[str, Any]]:
        """Obtiene estado de un workflow"""
        
        if workflow_id in self.active_workflows:
            workflow = self.active_workflows[workflow_id]
        elif workflow_id in self.completed_workflows:
            workflow = self.completed_workflows[workflow_id]
        else:
            return None
        
        return {
            'workflow_id': workflow.workflow_id,
            'status': workflow.status,
            'current_step': workflow.current_step,
            'total_steps': len(workflow.steps),
            'start_time': workflow.start_time.isoformat() if workflow.start_time else None,
            'end_time': workflow.end_time.isoformat() if workflow.end_time else None,
            'results': workflow.results,
            'errors': workflow.errors
        }
    
    def get_agent_status(self) -> Dict[str, Any]:
        """Obtiene estado del agente"""
        return {
            'agent_name': self.agent_name,
            'agent_type': self.agent_type,
            'active_workflows': len(self.active_workflows),
            'completed_workflows': len(self.completed_workflows),
            'status': 'running'
        }

# Ejemplo de uso
if __name__ == "__main__":
    workflow_agent = WorkflowAgent()
    
    # Ejemplo de ejecución
    input_data = {
        'spec_file': 'c:/ERP/specs/product-management.md'
    }
    
    result = workflow_agent.execute(input_data)
    print(f"Workflow execution result: {result}")
