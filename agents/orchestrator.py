#!/usr/bin/env python3
"""
🎯 Orchestrator - Coordinador de Agentes
Misión: Coordinar agentes con validación de reglas y arquitectura
"""

import os
import json
import time
from typing import Dict, List, Any, Optional
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from enum import Enum

# Importar agentes conectados
from agent_base import AgentBase, AgentContext
from backend_specialist import BackendSpecialist
from spec_enforcer import SpecEnforcer
from workflow_agent import WorkflowAgent
from decision_agent import DecisionAgent
from integration_agent import IntegrationAgent
from memory_agent import MemoryAgent
from auto_indexer import AutoIndexer
from domain_architect import DomainArchitect
from task_decomposer import TaskDecomposer
from security_agent import SecurityAgent
from verifier import Verifier
from documenter import Documenter
from reactive_agent import ReactiveAgent
from frontend_specialist import FrontendSpecialist

# Mapeo de nombres de clase
AGENT_CLASSES = {
    'auto_indexer': AutoIndexer,
    'domain_architect': DomainArchitect,
    'task_decomposer': TaskDecomposer,
    'security_agent': SecurityAgent,
    'verifier': Verifier,
    'documenter': Documenter,
    'reactive_agent': ReactiveAgent,
    'frontend_specialist': FrontendSpecialist,
}

class AgentStatus(Enum):
    """Estado de los agentes"""
    IDLE = "idle"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    BLOCKED = "blocked"

@dataclass
class AgentExecution:
    """Ejecución de un agente"""
    agent_name: str
    agent_instance: AgentBase
    status: AgentStatus
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    result: Optional[Dict[str, Any]] = None
    error: Optional[str] = None

@dataclass
class WorkflowStep:
    """Paso del flujo SDD"""
    step_id: str
    step_name: str
    agent_name: str
    dependencies: List[str]
    critical: bool = False

@dataclass
class WorkflowExecution:
    """Ejecución completa del flujo SDD"""
    workflow_id: str
    request_data: Dict[str, Any]
    steps: List[WorkflowStep]
    executions: List[AgentExecution]
    start_time: datetime
    end_time: Optional[datetime] = None
    status: str = "running"

class Orchestrator:
    """Orquestador de agentes"""
    
    def __init__(self, project_root: str = "c:/ERP"):
        self.project_root = Path(project_root)
        
        # Cargar reglas del proyecto
        self.rules = self._load_project_rules()
        
        # Inicializar agentes conectados
        self.agents = self._initialize_agents()
        
        # Estado del sistema
        self.active_workflows: Dict[str, WorkflowExecution] = {}
        self.shared_data: Dict[str, Any] = {}
        self.agent_events: List[Dict[str, Any]] = []
        
        print("✅ Orchestrator initialized with rules and connected agents")
    
    def _load_project_rules(self) -> Dict[str, Any]:
        """Carga todas las reglas del proyecto"""
        rules = {}
        rules_dir = self.project_root / ".cursor" / "rules"
        
        rule_files = {
            'architecture': 'architecture.md',
            'development': 'development.md',
            'backend': 'backend-best-practices.md',
            'frontend': 'frontend-best-practices.md',
            'testing': 'testing-strategy.md',
            'validation': 'validation.md',
            'orchestrator': 'orchestrator-rules.md',
            'memory_agent': 'memory-agent-rules.md',
            'security_agent': 'security-agent-rules.md',
            'verifier': 'verifier-rules.md',
            'explorer': 'explorer-rules.md'
        }
        
        for rule_type, filename in rule_files.items():
            file_path = rules_dir / filename
            if file_path.exists():
                try:
                    with open(file_path, 'r', encoding='utf-8') as f:
                        content = f.read()
                    
                    rules[rule_type] = {
                        'file_path': str(file_path),
                        'content': content,
                        'loaded_at': datetime.now()
                    }
                    
                    print(f"✅ {rule_type} rules loaded")
                    
                except Exception as e:
                    print(f"❌ Error loading {rule_type} rules: {e}")
        
        return rules
    
    def _initialize_agents(self) -> Dict[str, AgentBase]:
        """Inicializa agentes conectados con reglas"""
        agents = {}
        
        try:
            # Spec Enforcer
            spec_enforcer = SpecEnforcer()
            spec_enforcer.set_orchestrator_reference(self)
            agents['spec_enforcer'] = spec_enforcer
            
            # Workflow Agent
            workflow_agent = WorkflowAgent()
            workflow_agent.set_orchestrator_reference(self)
            agents['workflow_agent'] = workflow_agent
            
            # Decision Agent
            decision_agent = DecisionAgent()
            decision_agent.set_orchestrator_reference(self)
            agents['decision_agent'] = decision_agent
            
            # Integration Agent
            integration_agent = IntegrationAgent()
            integration_agent.set_orchestrator_reference(self)
            agents['integration_agent'] = integration_agent
            
            # Backend Specialist
            backend_specialist = BackendSpecialist()
            backend_specialist.set_orchestrator_reference(self)
            agents['backend_specialist'] = backend_specialist
            
            # Memory Agent
            memory_agent = MemoryAgent()
            memory_agent.set_orchestrator_reference(self)
            agents['memory_agent'] = memory_agent
            
            # Auto-Indexer
            auto_indexer = AutoIndexer()
            auto_indexer.set_orchestrator_reference(self)
            agents['auto_indexer'] = auto_indexer
            
            # Domain Architect
            domain_architect = DomainArchitect()
            domain_architect.set_orchestrator_reference(self)
            agents['domain_architect'] = domain_architect
            
            # Task Decomposer
            task_decomposer = TaskDecomposer()
            task_decomposer.set_orchestrator_reference(self)
            agents['task_decomposer'] = task_decomposer
            
            # Security Agent
            security_agent = SecurityAgent()
            security_agent.set_orchestrator_reference(self)
            agents['security_agent'] = security_agent
            
            # Verifier
            verifier = Verifier()
            verifier.set_orchestrator_reference(self)
            agents['verifier'] = verifier
            
            # Documenter
            documenter = Documenter()
            documenter.set_orchestrator_reference(self)
            agents['documenter'] = documenter
            
            # Reactive Agent
            reactive_agent = ReactiveAgent()
            reactive_agent.set_orchestrator_reference(self)
            agents['reactive_agent'] = reactive_agent
            
            # Frontend Specialist
            frontend_specialist = FrontendSpecialist()
            frontend_specialist.set_orchestrator_reference(self)
            agents['frontend_specialist'] = frontend_specialist
            
            print(f"✅ {len(agents)} connected agents initialized")
            
        except Exception as e:
            print(f"❌ Error initializing agents: {e}")
        
        return agents
    
    def execute_sdd_workflow(self, request_data: Dict[str, Any]) -> Dict[str, Any]:
        """Ejecuta flujo SDD con validación continua"""
        
        workflow_id = f"workflow_{int(time.time())}"
        
        print(f"🎯 Starting SDD Workflow: {workflow_id}")
        
        # Validar request contra reglas de arquitectura
        if not self._validate_request_against_architecture_rules(request_data):
            return {
                'success': False,
                'error': 'Request violates architecture rules',
                'workflow_id': workflow_id
            }
        
        # Crear contexto para agentes
        context = AgentContext(
            agent_name='orchestrator',
            workflow_id=workflow_id,
            project_state=self._get_project_state(),
            shared_data=self.shared_data,
            rules=self.rules
        )
        
        # Crear workflow
        workflow = self._create_workflow(workflow_id, request_data, context)
        self.active_workflows[workflow_id] = workflow
        
        try:
            # Ejecutar pasos
            result = self._execute_workflow_steps(workflow)
            
            # Finalizar workflow
            workflow.end_time = datetime.now()
            workflow.status = 'completed' if result['success'] else 'failed'
            
            print(f"✅ Workflow {workflow_id} completed: {result['success']}")
            
            return result
            
        except Exception as e:
            workflow.status = 'failed'
            workflow.end_time = datetime.now()
            
            print(f"❌ Workflow {workflow_id} failed: {e}")
            
            return {
                'success': False,
                'error': str(e),
                'workflow_id': workflow_id
            }
        
        finally:
            # Limpiar workflow activo
            if workflow_id in self.active_workflows:
                del self.active_workflows[workflow_id]
    
    def _validate_request_against_architecture_rules(self, request_data: Dict[str, Any]) -> bool:
        """Valida request contra reglas de arquitectura"""
        
        architecture_rules = self.rules.get('architecture', {}).get('content', '')
        orchestrator_rules = self.rules.get('orchestrator', {}).get('content', '')
        
        # Validar Regla de Oro
        if 'NestJS BFF' in architecture_rules:
            if self._contains_bff_bypass_attempt(request_data):
                print("❌ Request attempts to bypass NestJS BFF")
                return False
        
        # Validar reglas específicas del Orchestrator
        if 'CONTROL DE COSTOS' in orchestrator_rules:
            if not self._validate_cost_limits(request_data):
                print("❌ Request exceeds cost limits")
                return False
        
        return True
    
    def _contains_bff_bypass_attempt(self, data: Dict[str, Any]) -> bool:
        """Verifica si hay intento de saltarse BFF"""
        bypass_patterns = [
            'direct database',
            'skip bff',
            'bypass nestjs',
            'direct erpnext'
        ]
        
        data_str = str(data).lower()
        return any(pattern in data_str for pattern in bypass_patterns)
    
    def _validate_cost_limits(self, request_data: Dict[str, Any]) -> bool:
        """Valida límites de costo según reglas del orchestrator"""
        # Simulación de validación de costos
        # En implementación real, calcularía tokens y estimaría costos
        return True  # Por ahora, siempre pasa
    
    def _create_workflow(self, workflow_id: str, request_data: Dict[str, Any], context: AgentContext) -> WorkflowExecution:
        """Crea workflow completo según arquitectura SDD"""
        
        steps = [
            # Paso 1: Spec Enforcer (convierte RFC a SPEC.md)
            WorkflowStep(
                step_id="spec_enforcement",
                step_name="Convert RFC to SPEC.md",
                agent_name="spec_enforcer",
                dependencies=[],
                critical=True
            ),
            
            # Paso 2: Workflow Agent (coordina flujo completo)
            WorkflowStep(
                step_id="workflow_coordination",
                step_name="Coordinate Complete Workflow",
                agent_name="workflow_agent",
                dependencies=["spec_enforcement"],
                critical=True
            ),
            
            # Paso 3: Decision Agent (audita lógica de negocio)
            WorkflowStep(
                step_id="decision_audit",
                step_name="Audit Business Logic",
                agent_name="decision_agent",
                dependencies=["workflow_coordination"],
                critical=True
            ),
            
            # Paso 4: Integration Agent (valida integración)
            WorkflowStep(
                step_id="integration_validation",
                step_name="Validate Integration",
                agent_name="integration_agent",
                dependencies=["decision_audit"],
                critical=True
            ),
            
            # Paso 5: Backend Specialist (genera código NestJS)
            WorkflowStep(
                step_id="backend_implementation",
                step_name="Generate NestJS code",
                agent_name="backend_specialist",
                dependencies=["integration_validation"],
                critical=True
            )
        ]
        
        return WorkflowExecution(
            workflow_id=workflow_id,
            request_data=request_data,
            steps=steps,
            executions=[],
            start_time=datetime.now()
        )
    
    def _execute_workflow_steps(self, workflow: WorkflowExecution) -> Dict[str, Any]:
        """Ejecuta pasos del workflow"""
        
        executions = []
        completed_steps = set()
        
        for step in workflow.steps:
            # Verificar dependencias
            if not all(dep in completed_steps for dep in step.dependencies):
                continue
            
            # Ejecutar paso
            print(f"🔄 Executing step: {step.step_name}")
            
            execution = self._execute_agent_step(step, workflow.request_data, workflow.request_data.get('context'))
            executions.append(execution)
            
            if execution.status == AgentStatus.COMPLETED:
                completed_steps.add(step.step_id)
                print(f"✅ Step completed: {step.step_name}")
            else:
                print(f"❌ Step failed: {step.step_name}")
                if step.critical:
                    break
        
        workflow.executions = executions
        
        return {
            'success': all(e.status == AgentStatus.COMPLETED for e in executions),
            'executions': executions,
            'workflow_id': workflow.workflow_id
        }
    
    def _execute_agent_step(self, step: WorkflowStep, request_data: Dict[str, Any], context: Any) -> AgentExecution:
        """Ejecuta un agente específico"""
        
        agent = self.agents.get(step.agent_name)
        if not agent:
            return AgentExecution(
                agent_name=step.agent_name,
                agent_instance=None,
                status=AgentStatus.FAILED,
                error=f"Agent {step.agent_name} not found"
            )
        
        execution = AgentExecution(
            agent_name=step.agent_name,
            agent_instance=agent,
            status=AgentStatus.RUNNING,
            start_time=datetime.now()
        )
        
        try:
            # Establecer contexto si es AgentBase
            if hasattr(agent, 'set_context') and context:
                agent.set_context(context)
            
            # Ejecutar agente
            if step.agent_name == 'spec_enforcer':
                execution.result = agent.execute(request_data)
            elif step.agent_name == 'workflow_agent':
                # Obtener datos del paso anterior si es necesario
                step_data = request_data
                if 'spec_file' in context.shared_data:
                    step_data['spec_file'] = context.shared_data['spec_file']
                execution.result = agent.execute(step_data)
            elif step.agent_name == 'decision_agent':
                # Obtener datos del workflow agent
                step_data = {'audit_type': 'business_logic'}
                if 'workflow_result' in context.shared_data:
                    step_data.update(context.shared_data['workflow_result'])
                execution.result = agent.execute(step_data)
            elif step.agent_name == 'integration_agent':
                # Obtener datos del decision agent
                step_data = {'task_type': 'sync_check'}
                if 'decision_result' in context.shared_data:
                    step_data.update(context.shared_data['decision_result'])
                execution.result = agent.execute(step_data)
            elif step.agent_name == 'backend_specialist':
                # Obtener datos del paso anterior si es necesario
                step_data = request_data
                if 'spec_file' in context.shared_data:
                    step_data['spec_file'] = context.shared_data['spec_file']
                if 'integration_result' in context.shared_data:
                    step_data['integration_result'] = context.shared_data['integration_result']
                execution.result = agent.execute(step_data)
            else:
                raise ValueError(f"Unknown agent: {step.agent_name}")
            
            execution.status = AgentStatus.COMPLETED
            
        except Exception as e:
            execution.status = AgentStatus.FAILED
            execution.error = str(e)
        
        finally:
            execution.end_time = datetime.now()
        
        return execution
    
    def _get_project_state(self) -> Dict[str, Any]:
        """Obtiene estado actual del proyecto"""
        return {
            'rules_loaded': len(self.rules),
            'agents_connected': len(self.agents),
            'active_workflows': len(self.active_workflows),
            'shared_data_keys': list(self.shared_data.keys())
        }
    
    def handle_agent_event(self, agent_name: str, event_type: str, data: Dict[str, Any]):
        """Maneja eventos de agentes"""
        
        event = {
            'timestamp': datetime.now(),
            'agent_name': agent_name,
            'event_type': event_type,
            'data': data
        }
        
        self.agent_events.append(event)
        
        print(f"📢 Event from {agent_name}: {event_type}")
    
    def get_system_status(self) -> Dict[str, Any]:
        """Obtiene estado del sistema"""
        
        return {
            'orchestrator': {
                'status': 'running',
                'rules_loaded': len(self.rules),
                'agents_connected': len(self.agents),
                'active_workflows': len(self.active_workflows)
            },
            'rules': {
                rule_type: {
                    'loaded': True,
                    'file_path': rule_data['file_path']
                }
                for rule_type, rule_data in self.rules.items()
            },
            'agents': {
                agent_name: agent.get_agent_status()
                for agent_name, agent in self.agents.items()
            }
        }

# Ejemplo de uso
if __name__ == "__main__":
    orchestrator = Orchestrator()
    
    # Inicializar agentes
    agents = orchestrator._initialize_agents()
    print(f"📊 Total agents initialized: {len(agents)}")
    print(f"📋 Agent names: {list(agents.keys())}")
    
    # Ejemplo de request
    example_request = {
        'rfc_content': {
            'module_name': 'product-management',
            'title': 'Product Management Module',
            'description': 'Module for managing products',
            'requirements': ['CRUD operations', 'Validation', 'Security']
        }
    }
    
    # Ejecutar workflow
    result = orchestrator.execute_sdd_workflow(example_request)
    
    print(f"\n📊 Result:")
    print(f"Success: {result['success']}")
    print(f"Workflow ID: {result.get('workflow_id')}")
    
    # Mostrar estado
    status = orchestrator.get_system_status()
    print(f"\n🔧 System Status:")
    print(f"Rules loaded: {status['orchestrator']['rules_loaded']}")
    print(f"Agents connected: {status['orchestrator']['agents_connected']}")
