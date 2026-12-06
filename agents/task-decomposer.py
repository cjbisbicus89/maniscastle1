#!/usr/bin/env python3
"""
📋 Planner → Task Decomposer (Agente 5)
Misión: Descompone specs en tareas atómicas con orden y dependencias
Responsabilidad crítica: Crear tareas ejecutables sin ambigüedad
"""

import os
import json
import yaml
from typing import Dict, List, Any, Optional, Set
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
import re

class TaskType(Enum):
    INTEGRATION = "integration"
    CORE = "core"
    API = "api"
    UI = "ui"
    TEST = "test"
    DEPLOY = "deploy"

class TaskStatus(Enum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    BLOCKED = "blocked"

@dataclass
class Task:
    """Tarea atómica ejecutable"""
    id: str
    title: str
    description: str
    type: TaskType
    priority: int  # 1-10, 1 = highest
    estimated_hours: float
    dependencies: Set[str] = field(default_factory=set)
    agent_assigned: Optional[str] = None
    status: TaskStatus = TaskStatus.PENDING
    files_to_create: List[str] = field(default_factory=list)
    validation_criteria: List[str] = field(default_factory=list)
    created_at: datetime = field(default_factory=datetime.now)

class TaskDecomposer:
    """Agente que descompone SPEC.md en tareas atómicas"""
    
    def __init__(self, tasks_dir: str = "tasks"):
        self.tasks_dir = tasks_dir
        self.ensure_tasks_directory()
        
    def ensure_tasks_directory(self):
        """Asegura que el directorio /tasks exista"""
        if not os.path.exists(self.tasks_dir):
            os.makedirs(self.tasks_dir)
            
    def decompose_spec(self, spec_path: str) -> List[Task]:
        """Descompone un SPEC.md en tareas atómicas"""
        
        # Leer SPEC.md
        spec_content = self._read_spec(spec_path)
        
        # Extraer información del SPEC
        module_info = self._extract_module_info(spec_content)
        
        # Generar tareas por categoría
        tasks = []
        
        # Tareas de Integración (Frappe DocTypes)
        tasks.extend(self._create_integration_tasks(module_info))
        
        # Tareas Core (NestJS Services/Entities)
        tasks.extend(self._create_core_tasks(module_info))
        
        # Tareas API (NestJS Controllers/DTOs)
        tasks.extend(self._create_api_tasks(module_info))
        
        # Tareas UI (Next.js Components)
        tasks.extend(self._create_ui_tasks(module_info))
        
        # Tareas de Testing
        tasks.extend(self._create_test_tasks(module_info))
        
        # Establecer dependencias
        self._establish_dependencies(tasks)
        
        # Guardar tareas
        self._save_tasks(tasks, module_info['module_name'])
        
        return tasks
        
    def _read_spec(self, spec_path: str) -> str:
        """Lee el contenido del SPEC.md"""
        with open(spec_path, 'r', encoding='utf-8') as f:
            return f.read()
            
    def _extract_module_info(self, spec_content: str) -> Dict[str, Any]:
        """Extrae información estructurada del SPEC.md"""
        
        module_info = {
            'module_name': self._extract_module_name(spec_content),
            'endpoints': self._extract_endpoints_from_spec(spec_content),
            'data_models': self._extract_data_models_from_spec(spec_content),
            'business_rules': self._extract_business_rules_from_spec(spec_content)
        }
        
        return module_info
        
    def _extract_module_name(self, spec_content: str) -> str:
        """Extrae el nombre del módulo del SPEC.md"""
        match = re.search(r'# 📋 SPEC: (.+)', spec_content)
        return match.group(1) if match else "UnknownModule"
        
    def _extract_endpoints_from_spec(self, spec_content: str) -> List[Dict[str, Any]]:
        """Extrae endpoints del SPEC.md"""
        endpoints = []
        
        # Buscar secciones de endpoints
        endpoint_pattern = r'### (GET|POST|PUT|DELETE) (.+?)\n.*?\*\*Descripción:\*\* (.+?)(?=\n###|\n---|\n##|$)'
        matches = re.findall(endpoint_pattern, spec_content, re.DOTALL)
        
        for method, path, description in matches:
            endpoints.append({
                'method': method,
                'path': path.strip(),
                'description': description.strip()
            })
            
        return endpoints
        
    def _extract_data_models_from_spec(self, spec_content: str) -> List[Dict[str, Any]]:
        """Extrae modelos de datos del SPEC.md"""
        models = []
        
        # Buscar secciones de modelos
        model_pattern = r'### (.+?)\n\*\*Tabla:\*\* `(.+?)`.*?\n(.+?)(?=\n###|\n---|\n##|$)'
        matches = re.findall(model_pattern, spec_content, re.DOTALL)
        
        for name, table, table_content in matches:
            # Extraer campos de la tabla
            fields = []
            field_pattern = r'\| (.+?) \| (.+?) \| (.+?) \| (.+?) \| (.+?) \| (.+?) \|'
            field_matches = re.findall(field_pattern, table_content)
            
            for field_name, field_type, required, nullable, default, description in field_matches:
                if field_name != 'Campo':  # Skip header
                    fields.append({
                        'name': field_name,
                        'type': field_type,
                        'required': '✅' in required,
                        'nullable': '✅' in nullable,
                        'default': default if default != '-' else None,
                        'description': description
                    })
                    
            models.append({
                'name': name,
                'table': table,
                'fields': fields
            })
            
        return models
        
    def _extract_business_rules_from_spec(self, spec_content: str) -> List[str]:
        """Extrae reglas de negocio del SPEC.md"""
        rules = []
        
        # Buscar sección de reglas de negocio
        rules_pattern = r'## 🏛️ Reglas de Negocio\n\n(.+?)(?=\n---|\n##|$)'
        match = re.search(rules_pattern, spec_content, re.DOTALL)
        
        if match:
            rules_text = match.group(1).strip()
            rules = [rule.strip() for rule in rules_text.split('\n') if rule.strip()]
            
        return rules
        
    def _create_integration_tasks(self, module_info: Dict[str, Any]) -> List[Task]:
        """Crea tareas de integración con Frappe"""
        tasks = []
        module_name = module_info['module_name']
        
        # Task: Configurar Custom Fields en ERPNext
        task = Task(
            id=f"{module_name.lower()}-integration-001",
            title=f"Configurar Custom Fields en ERPNext para {module_name}",
            description=f"Crear y configurar campos personalizados en Frappe para el módulo {module_name}",
            type=TaskType.INTEGRATION,
            priority=1,
            estimated_hours=2.0,
            agent_assigned="Integration Agent",
            files_to_create=[
                f"bench/custom-app/{module_name.lower()}/custom_fields.json",
                f"bench/custom-app/{module_name.lower()}/hooks.py"
            ],
            validation_criteria=[
                "Custom fields creados correctamente",
                "bench migrate ejecutado sin errores",
                "Campos visibles en UI de ERPNext"
            ]
        )
        tasks.append(task)
        
        # Task: Configurar API Keys
        task = Task(
            id=f"{module_name.lower()}-integration-002",
            title=f"Generar API Keys para {module_name}",
            description=f"Crear API Keys en ERPNext para que el BFF pueda acceder al módulo {module_name}",
            type=TaskType.INTEGRATION,
            priority=1,
            estimated_hours=0.5,
            agent_assigned="Integration Agent",
            files_to_create=[
                f"config/api_keys/{module_name.lower()}.env"
            ],
            validation_criteria=[
                "API Key generada",
                "API Secret generado",
                "Permisos configurados correctamente"
            ]
        )
        tasks.append(task)
        
        return tasks
        
    def _create_core_tasks(self, module_info: Dict[str, Any]) -> List[Task]:
        """Crea tareas core de NestJS"""
        tasks = []
        module_name = module_info['module_name']
        
        # Task: Crear Entidades
        for model in module_info['data_models']:
            task = Task(
                id=f"{module_name.lower()}-core-{model['name'].lower()}-001",
                title=f"Crear Entidad {model['name']} en NestJS",
                description=f"Implementar entidad TypeScript para {model['name']} con decoradores TypeORM",
                type=TaskType.CORE,
                priority=2,
                estimated_hours=1.5,
                agent_assigned="Implementer Back",
                files_to_create=[
                    f"apps/bff-nestjs/src/entities/{model['name'].lower()}.entity.ts"
                ],
                validation_criteria=[
                    "Entidad con decoradores @Entity",
                    "Campos mapeados correctamente",
                    "Relaciones definidas si aplica"
                ]
            )
            tasks.append(task)
            
        # Task: Crear Servicio
        task = Task(
            id=f"{module_name.lower()}-core-001",
            title=f"Crear Servicio {module_name} en NestJS",
            description=f"Implementar lógica de negocio para el módulo {module_name}",
            type=TaskType.CORE,
            priority=2,
            estimated_hours=3.0,
            agent_assigned="Implementer Back",
            files_to_create=[
                f"apps/bff-nestjs/src/services/{module_name.lower()}.service.ts",
                f"apps/bff-nestjs/src/interfaces/{module_name.lower()}.interface.ts"
            ],
            validation_criteria=[
                "Servicio inyectable con @Injectable",
                "Métodos CRUD implementados",
                "Validación de reglas de negocio"
            ]
        )
        tasks.append(task)
        
        return tasks
        
    def _create_api_tasks(self, module_info: Dict[str, Any]) -> List[Task]:
        """Crea tareas API de NestJS"""
        tasks = []
        module_name = module_info['module_name']
        
        # Task: Crear Controller
        task = Task(
            id=f"{module_name.lower()}-api-001",
            title=f"Crear Controller {module_name} en NestJS",
            description=f"Implementar endpoints REST para el módulo {module_name}",
            type=TaskType.API,
            priority=2,
            estimated_hours=2.5,
            agent_assigned="Implementer Back",
            files_to_create=[
                f"apps/bff-nestjs/src/controllers/{module_name.lower()}.controller.ts"
            ],
            validation_criteria=[
                "Controller con decorador @Controller",
                "Todos los endpoints del SPEC implementados",
                "DTOs para request/response"
            ]
        )
        tasks.append(task)
        
        # Task: Crear DTOs
        for endpoint in module_info['endpoints']:
            task = Task(
                id=f"{module_name.lower()}-api-dto-{endpoint['method'].lower()}{endpoint['path'].replace('/', '-')}-001",
                title=f"Crear DTO para {endpoint['method']} {endpoint['path']}",
                description=f"Implementar DTOs con class-validator para el endpoint",
                type=TaskType.API,
                priority=3,
                estimated_hours=1.0,
                agent_assigned="Implementer Back",
                files_to_create=[
                    f"apps/bff-nestjs/src/dto/{module_name.lower()}/{endpoint['method'].lower()}{endpoint['path'].replace('/', '-')}.dto.ts"
                ],
                validation_criteria=[
                    "DTO con decoradores de validación",
                    "Transformación de datos incluida",
                    "Documentación con Swagger"
                ]
            )
            tasks.append(task)
            
        return tasks
        
    def _create_ui_tasks(self, module_info: Dict[str, Any]) -> List[Task]:
        """Crea tareas UI de Next.js"""
        tasks = []
        module_name = module_info['module_name']
        
        # Task: Crear página principal
        task = Task(
            id=f"{module_name.lower()}-ui-001",
            title=f"Crear página principal de {module_name}",
            description=f"Implementar página principal para el módulo {module_name} en Next.js",
            type=TaskType.UI,
            priority=3,
            estimated_hours=4.0,
            agent_assigned="Implementer Front",
            files_to_create=[
                f"apps/web-nextjs/src/app/{module_name.lower()}/page.tsx",
                f"apps/web-nextjs/src/components/{module_name.lower()}/index.ts"
            ],
            validation_criteria=[
                "Server Component por defecto",
                "Validación de props con Zod",
                "Diseño responsive implementado"
            ]
        )
        tasks.append(task)
        
        # Task: Crear componentes específicos
        for model in module_info['data_models']:
            task = Task(
                id=f"{module_name.lower()}-ui-{model['name'].lower()}-001",
                title=f"Crear componente {model['name']}Form",
                description=f"Implementar formulario para {model['name']} con validación",
                type=TaskType.UI,
                priority=3,
                estimated_hours=3.0,
                agent_assigned="Implementer Front",
                files_to_create=[
                    f"apps/web-nextjs/src/components/{module_name.lower()}/{model['name'].lower()}-form.tsx",
                    f"apps/web-nextjs/src/components/{module_name.lower()}/{model['name'].lower()}-list.tsx"
                ],
                validation_criteria=[
                    "Formulario controlado",
                    "Validación en tiempo real",
                    "Manejo de errores implementado"
                ]
            )
            tasks.append(task)
            
        return tasks
        
    def _create_test_tasks(self, module_info: Dict[str, Any]) -> List[Task]:
        """Crea tareas de testing"""
        tasks = []
        module_name = module_info['module_name']
        
        # Task: Tests unitarios del servicio
        task = Task(
            id=f"{module_name.lower()}-test-service-001",
            title=f"Crear tests unitarios para servicio {module_name}",
            description=f"Implementar tests unitarios para el servicio del módulo {module_name}",
            type=TaskType.TEST,
            priority=4,
            estimated_hours=2.0,
            agent_assigned="Verifier",
            files_to_create=[
                f"apps/bff-nestjs/test/services/{module_name.lower()}.service.spec.ts"
            ],
            validation_criteria=[
                "Coverage > 80%",
                "Todos los métodos testeados",
                "Mock de dependencias correcto"
            ]
        )
        tasks.append(task)
        
        # Task: Tests de integración
        task = Task(
            id=f"{module_name.lower()}-test-integration-001",
            title=f"Crear tests de integración para {module_name}",
            description=f"Implementar tests de integración con ERPNext",
            type=TaskType.TEST,
            priority=4,
            estimated_hours=3.0,
            agent_assigned="Verifier",
            files_to_create=[
                f"apps/bff-nestjs/test/integration/{module_name.lower()}.e2e-spec.ts"
            ],
            validation_criteria=[
                "Tests con base de datos real",
                "API de ERPNext mockeada",
                "Escenarios edge case cubiertos"
            ]
        )
        tasks.append(task)
        
        return tasks
        
    def _establish_dependencies(self, tasks: List[Task]):
        """Establece dependencias entre tareas"""
        
        # Mapeo de tareas por ID
        task_map = {task.id: task for task in tasks}
        
        # Lógica de dependencias
        for task in tasks:
            if task.type == TaskType.API:
                # Las tareas API dependen de las tareas CORE
                core_tasks = [t for t in tasks if t.type == TaskType.CORE and t.agent_assigned == task.agent_assigned]
                for core_task in core_tasks:
                    task.dependencies.add(core_task.id)
                    
            elif task.type == TaskType.UI:
                # Las tareas UI dependen de las tareas API
                api_tasks = [t for t in tasks if t.type == TaskType.API]
                for api_task in api_tasks:
                    task.dependencies.add(api_task.id)
                    
            elif task.type == TaskType.TEST:
                # Las tareas TEST dependen de las tareas que testean
                if "service" in task.id:
                    service_tasks = [t for t in tasks if t.type == TaskType.CORE and "service" in t.id]
                    for service_task in service_tasks:
                        task.dependencies.add(service_task.id)
                elif "integration" in task.id:
                    api_tasks = [t for t in tasks if t.type == TaskType.API]
                    for api_task in api_tasks:
                        task.dependencies.add(api_task.id)
                        
    def _save_tasks(self, tasks: List[Task], module_name: str):
        """Guarda las tareas en archivos JSON"""
        
        # Crear directorio del módulo
        module_dir = os.path.join(self.tasks_dir, module_name.lower())
        os.makedirs(module_dir, exist_ok=True)
        
        # Guardar tareas individuales
        for task in tasks:
            task_file = os.path.join(module_dir, f"{task.id}.json")
            task_data = {
                'id': task.id,
                'title': task.title,
                'description': task.description,
                'type': task.type.value,
                'priority': task.priority,
                'estimated_hours': task.estimated_hours,
                'dependencies': list(task.dependencies),
                'agent_assigned': task.agent_assigned,
                'status': task.status.value,
                'files_to_create': task.files_to_create,
                'validation_criteria': task.validation_criteria,
                'created_at': task.created_at.isoformat()
            }
            
            with open(task_file, 'w', encoding='utf-8') as f:
                json.dump(task_data, f, indent=2, ensure_ascii=False)
                
        # Guardar lista completa de tareas
        tasks_list_file = os.path.join(module_dir, "tasks.json")
        tasks_data = {
            'module_name': module_name,
            'total_tasks': len(tasks),
            'tasks': [
                {
                    'id': task.id,
                    'title': task.title,
                    'type': task.type.value,
                    'priority': task.priority,
                    'status': task.status.value,
                    'agent_assigned': task.agent_assigned,
                    'dependencies': list(task.dependencies)
                }
                for task in tasks
            ],
            'created_at': datetime.now().isoformat()
        }
        
        with open(tasks_list_file, 'w', encoding='utf-8') as f:
            json.dump(tasks_data, f, indent=2, ensure_ascii=False)
            
    def get_execution_plan(self, module_name: str) -> List[Task]:
        """Genera plan de ejecución ordenado por dependencias"""
        
        module_dir = os.path.join(self.tasks_dir, module_name.lower())
        tasks_list_file = os.path.join(module_dir, "tasks.json")
        
        if not os.path.exists(tasks_list_file):
            return []
            
        with open(tasks_list_file, 'r', encoding='utf-8') as f:
            data = json.load(f)
            
        # Reconstruir tareas
        tasks = []
        for task_info in data['tasks']:
            task_file = os.path.join(module_dir, f"{task_info['id']}.json")
            if os.path.exists(task_file):
                with open(task_file, 'r', encoding='utf-8') as f:
                    task_data = json.load(f)
                    
                task = Task(
                    id=task_data['id'],
                    title=task_data['title'],
                    description=task_data['description'],
                    type=TaskType(task_data['type']),
                    priority=task_data['priority'],
                    estimated_hours=task_data['estimated_hours'],
                    dependencies=set(task_data['dependencies']),
                    agent_assigned=task_data['agent_assigned'],
                    status=TaskStatus(task_data['status']),
                    files_to_create=task_data['files_to_create'],
                    validation_criteria=task_data['validation_criteria']
                )
                tasks.append(task)
                
        # Ordenar por dependencias (topological sort)
        return self._topological_sort(tasks)
        
    def _topological_sort(self, tasks: List[Task]) -> List[Task]:
        """Ordenamiento topológico de tareas por dependencias"""
        
        # Crear mapa de tareas
        task_map = {task.id: task for task in tasks}
        in_degree = {task.id: 0 for task in tasks}
        
        # Calcular in-degree
        for task in tasks:
            for dep in task.dependencies:
                if dep in in_degree:
                    in_degree[task.id] += 1
                    
        # Queue para tareas sin dependencias
        queue = [task_id for task_id, degree in in_degree.items() if degree == 0]
        result = []
        
        while queue:
            # Ordenar por prioridad
            queue.sort(key=lambda x: task_map[x].priority)
            current_id = queue.pop(0)
            result.append(task_map[current_id])
            
            # Actualizar dependencias
            for task in tasks:
                if current_id in task.dependencies:
                    in_degree[task.id] -= 1
                    if in_degree[task.id] == 0:
                        queue.append(task.id)
                        
        return result

# Ejemplo de uso
if __name__ == "__main__":
    decomposer = TaskDecomposer()
    
    # Ejemplo con un SPEC existente
    spec_path = "specs/csvimport-spec.md"
    if os.path.exists(spec_path):
        tasks = decomposer.decompose_spec(spec_path)
        print(f"Tareas creadas: {len(tasks)}")
        
        # Mostrar plan de ejecución
        execution_plan = decomposer.get_execution_plan("CSVImport")
        print(f"\nPlan de ejecución ({len(execution_plan)} tareas):")
        for i, task in enumerate(execution_plan, 1):
            print(f"{i}. [{task.type.value.upper()}] {task.title} (Priority: {task.priority})")
    else:
        print(f"SPEC no encontrado: {spec_path}")
