#!/usr/bin/env python3
"""
🧠 Memory Agent → Context Keeper (Agente 6)
Misión: Mantener PROJECT_CONTEXT.md vivo tras cada tarea exitosa
Responsabilidad crítica: Evitar inconsistencias entre Front y Back
"""

import os
import json
from typing import Dict, List, Any, Optional
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

from agent_base import AgentBase

@dataclass
class ContextUpdate:
    """Actualización de contexto"""
    timestamp: datetime
    agent_name: str
    action: str
    details: Dict[str, Any]
    impact: str

class MemoryAgent(AgentBase):
    """Memory Agent - Context Keeper"""
    
    def __init__(self):
        super().__init__()
        self.agent_name = "Memory Agent"
        self.agent_type = "memory"
        self.context_file = Path("c:/ERP/PROJECT_CONTEXT.md")
        self.scratchpad_file = Path("c:/ERP/SCRATCHPAD.md")
        self.context_history = []
        
    def execute(self, input_data: Dict[str, Any]) -> Dict[str, Any]:
        """Ejecuta actualización de contexto"""
        
        try:
            action = input_data.get('action', 'update_context')
            
            if action == 'update_context':
                return self._update_context(input_data)
            elif action == 'validate_context':
                return self._validate_context()
            elif action == 'sync_scratchpad':
                return self._sync_scratchpad(input_data)
            else:
                raise ValueError(f"Unknown action: {action}")
                
        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'message': 'Memory Agent execution failed'
            }
    
    def _update_context(self, input_data: Dict[str, Any]) -> Dict[str, Any]:
        """Actualiza PROJECT_CONTEXT.md"""
        
        try:
            # Leer contexto actual
            current_context = self._read_context_file()
            
            # Crear actualización
            update = ContextUpdate(
                timestamp=datetime.now(),
                agent_name=input_data.get('agent_name', 'Unknown'),
                action=input_data.get('action', 'Generic update'),
                details=input_data.get('details', {}),
                impact=input_data.get('impact', 'medium')
            )
            
            # Agregar al historial
            self.context_history.append(update)
            
            # Actualizar archivo
            self._write_context_update(update)
            
            return {
                'success': True,
                'update_id': len(self.context_history),
                'timestamp': update.timestamp.isoformat(),
                'message': f'Context updated by {update.agent_name}'
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'message': 'Failed to update context'
            }
    
    def _validate_context(self) -> Dict[str, Any]:
        """Valida consistencia del contexto"""
        
        try:
            # Verificar que PROJECT_CONTEXT.md exista
            if not self.context_file.exists():
                return {
                    'success': False,
                    'error': 'PROJECT_CONTEXT.md not found',
                    'message': 'Context file missing'
                }
            
            # Verificar que SCRATCHPAD.md exista
            if not self.scratchpad_file.exists():
                return {
                    'success': False,
                    'error': 'SCRATCHPAD.md not found',
                    'message': 'Scratchpad file missing'
                }
            
            # Validar contenido básico
            context_content = self.context_file.read_text(encoding='utf-8')
            
            required_sections = [
                'DIAGRAMA DE VERDAD',
                'Estado Actual',
                'Agentes Operativos',
                'Servicios Docker'
            ]
            
            missing_sections = []
            for section in required_sections:
                if section not in context_content:
                    missing_sections.append(section)
            
            if missing_sections:
                return {
                    'success': False,
                    'error': 'Missing context sections',
                    'missing_sections': missing_sections,
                    'message': 'Context validation failed'
                }
            
            return {
                'success': True,
                'validation_score': 100,
                'message': 'Context validation passed'
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'message': 'Context validation failed'
            }
    
    def _sync_scratchpad(self, input_data: Dict[str, Any]) -> Dict[str, Any]:
        """Sincroniza SCRATCHPAD.md con contexto actual"""
        
        try:
            # Leer scratchpad actual
            scratchpad_content = self.scratchpad_file.read_text(encoding='utf-8')
            
            # Actualizar con nueva información
            current_time = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            
            # Buscar línea de última actualización
            lines = scratchpad_content.split('\n')
            updated_lines = []
            
            for line in lines:
                if '*Memory Agent actualiza este archivo tras cada milestone*' in line:
                    updated_lines.append(f'*Memory Agent actualiza este archivo tras cada milestone*')
                    updated_lines.append(f'Última sincronización: {current_time}')
                else:
                    updated_lines.append(line)
            
            # Escribir scratchpad actualizado
            self.scratchpad_file.write_text('\n'.join(updated_lines), encoding='utf-8')
            
            return {
                'success': True,
                'sync_time': current_time,
                'message': 'Scratchpad synchronized successfully'
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'message': 'Failed to sync scratchpad'
            }
    
    def _read_context_file(self) -> str:
        """Lee el archivo de contexto"""
        if not self.context_file.exists():
            raise FileNotFoundError("PROJECT_CONTEXT.md not found")
        return self.context_file.read_text(encoding='utf-8')
    
    def _write_context_update(self, update: ContextUpdate):
        """Escribe actualización en el contexto"""
        
        # Por ahora, solo actualizamos la línea de última actualización
        context_content = self._read_context_file()
        lines = context_content.split('\n')
        
        updated_lines = []
        for line in lines:
            if '*Última actualización:' in line:
                updated_lines.append(f'*Última actualización: {update.timestamp.strftime("%Y-%m-%d")} por Memory Agent*')
            else:
                updated_lines.append(line)
        
        self.context_file.write_text('\n'.join(updated_lines), encoding='utf-8')
    
    def get_agent_status(self) -> Dict[str, Any]:
        """Obtiene estado del agente"""
        return {
            'agent_name': self.agent_name,
            'agent_type': self.agent_type,
            'context_file_exists': self.context_file.exists(),
            'scratchpad_file_exists': self.scratchpad_file.exists(),
            'context_updates': len(self.context_history),
            'status': 'running'
        }
    
    def get_context_history(self, limit: int = 10) -> List[Dict[str, Any]]:
        """Obtiene historial de actualizaciones de contexto"""
        
        recent_updates = self.context_history[-limit:] if len(self.context_history) > limit else self.context_history
        
        return [
            {
                'timestamp': update.timestamp.isoformat(),
                'agent_name': update.agent_name,
                'action': update.action,
                'impact': update.impact,
                'details': update.details
            }
            for update in recent_updates
        ]

# Ejemplo de uso
if __name__ == "__main__":
    memory_agent = MemoryAgent()
    
    # Ejemplo de actualización de contexto
    input_data = {
        'action': 'update_context',
        'agent_name': 'Backend Specialist',
        'details': {'module': 'products', 'status': 'completed'},
        'impact': 'high'
    }
    
    result = memory_agent.execute(input_data)
    print(f"Memory Agent result: {result}")
