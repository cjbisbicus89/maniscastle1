#!/usr/bin/env python3
"""
🏗️ Proposer → Domain Architect (Agente 3)
Misión: Diseña arquitectura por módulo con RFC cortas
Responsabilidad crítica: Validar factibilidad técnica
"""

import os
import json
from typing import Dict, List, Any, Optional, Tuple
from dataclasses import dataclass, asdict
from datetime import datetime
from enum import Enum
import re

class ComplexityLevel(Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"

class RiskLevel(Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"

@dataclass
class TechnicalRisk:
    """Riesgo técnico identificado"""
    id: str
    description: str
    impact: str
    probability: str
    mitigation: str
    level: RiskLevel

@dataclass
class ArchitectureDecision:
    """Decisión de arquitectura (ADR)"""
    id: str
    title: str
    status: str
    context: str
    decision: str
    consequences: List[str]
    alternatives_considered: List[str]

@dataclass
class ModuleArchitecture:
    """Arquitectura de un módulo específico"""
    module_name: str
    complexity: ComplexityLevel
    estimated_effort: Dict[str, float]  # hours by category
    technical_risks: List[TechnicalRisk]
    architecture_decisions: List[ArchitectureDecision]
    dependencies: List[str]
    integration_points: List[str]
    data_flow: Dict[str, Any]
    scalability_considerations: List[str]
    security_requirements: List[str]
    monitoring_requirements: List[str]

class DomainArchitect:
    """Agente que diseña arquitectura y valida factibilidad técnica"""
    
    def __init__(self, rfcs_dir: str = "rfcs"):
        self.rfcs_dir = rfcs_dir
        self.ensure_rfcs_directory()
        
        # Patrones arquitectónicos predefinidos
        self.architecture_patterns = {
            'crud': {
                'complexity': ComplexityLevel.LOW,
                'base_effort': {'backend': 8, 'frontend': 12, 'integration': 4, 'testing': 6},
                'common_risks': ['data_validation', 'performance_under_load'],
                'integration_points': ['erpnext_api', 'database', 'cache']
            },
            'import_export': {
                'complexity': ComplexityLevel.MEDIUM,
                'base_effort': {'backend': 16, 'frontend': 20, 'integration': 8, 'testing': 12},
                'common_risks': ['file_processing', 'memory_usage', 'error_handling'],
                'integration_points': ['erpnext_api', 'file_storage', 'queue_system']
            },
            'real_time': {
                'complexity': ComplexityLevel.HIGH,
                'base_effort': {'backend': 24, 'frontend': 18, 'integration': 12, 'testing': 16},
                'common_risks': ['connection_stability', 'data_consistency', 'scalability'],
                'integration_points': ['erpnext_api', 'websocket', 'nats', 'cache']
            },
            'analytics': {
                'complexity': ComplexityLevel.HIGH,
                'base_effort': {'backend': 20, 'frontend': 16, 'integration': 10, 'testing': 14},
                'common_risks': ['query_performance', 'data_volume', 'accuracy'],
                'integration_points': ['erpnext_api', 'data_warehouse', 'cache']
            }
        }
        
    def ensure_rfcs_directory(self):
        """Asegura que el directorio /rfcs exista"""
        if not os.path.exists(self.rfcs_dir):
            os.makedirs(self.rfcs_dir)
            
    def design_module_architecture(self, requirements: Dict[str, Any]) -> ModuleArchitecture:
        """Diseña arquitectura para un módulo basado en requerimientos"""
        
        module_name = requirements.get('module_name', 'UnknownModule')
        
        # Analizar complejidad
        complexity = self._analyze_complexity(requirements)
        
        # Estimar esfuerzo
        effort = self._estimate_effort(requirements, complexity)
        
        # Identificar riesgos técnicos
        risks = self._identify_technical_risks(requirements, complexity)
        
        # Generar decisiones de arquitectura
        decisions = self._generate_architecture_decisions(requirements, complexity)
        
        # Identificar dependencias
        dependencies = self._identify_dependencies(requirements)
        
        # Definir puntos de integración
        integration_points = self._define_integration_points(requirements)
        
        # Diseñar flujo de datos
        data_flow = self._design_data_flow(requirements)
        
        # Consideraciones de escalabilidad
        scalability = self._analyze_scalability(requirements, complexity)
        
        # Requerimientos de seguridad
        security = self._analyze_security_requirements(requirements)
        
        # Requerimientos de monitoreo
        monitoring = self._analyze_monitoring_requirements(requirements)
        
        return ModuleArchitecture(
            module_name=module_name,
            complexity=complexity,
            estimated_effort=effort,
            technical_risks=risks,
            architecture_decisions=decisions,
            dependencies=dependencies,
            integration_points=integration_points,
            data_flow=data_flow,
            scalability_considerations=scalability,
            security_requirements=security,
            monitoring_requirements=monitoring
        )
        
    def _analyze_complexity(self, requirements: Dict[str, Any]) -> ComplexityLevel:
        """Analiza la complejidad del módulo"""
        
        complexity_score = 0
        
        # Factores de complejidad
        factors = {
            'endpoints_count': len(requirements.get('endpoints', [])),
            'data_models_count': len(requirements.get('data_models', [])),
            'business_rules_count': len(requirements.get('business_rules', [])),
            'real_time_requirements': 'real_time' in requirements.get('requirements', []),
            'file_processing': 'file' in str(requirements).lower(),
            'external_integrations': len(requirements.get('external_apis', [])),
            'complex_business_logic': 'calculation' in str(requirements).lower() or 'algorithm' in str(requirements).lower()
        }
        
        # Calcular puntaje
        if factors['endpoints_count'] > 10:
            complexity_score += 2
        elif factors['endpoints_count'] > 5:
            complexity_score += 1
            
        if factors['data_models_count'] > 5:
            complexity_score += 2
        elif factors['data_models_count'] > 2:
            complexity_score += 1
            
        if factors['business_rules_count'] > 10:
            complexity_score += 2
        elif factors['business_rules_count'] > 5:
            complexity_score += 1
            
        if factors['real_time_requirements']:
            complexity_score += 3
            
        if factors['file_processing']:
            complexity_score += 2
            
        if factors['external_integrations'] > 2:
            complexity_score += 2
        elif factors['external_integrations'] > 0:
            complexity_score += 1
            
        if factors['complex_business_logic']:
            complexity_score += 2
            
        # Mapear puntaje a nivel de complejidad
        if complexity_score >= 8:
            return ComplexityLevel.CRITICAL
        elif complexity_score >= 6:
            return ComplexityLevel.HIGH
        elif complexity_score >= 3:
            return ComplexityLevel.MEDIUM
        else:
            return ComplexityLevel.LOW
            
    def _estimate_effort(self, requirements: Dict[str, Any], complexity: ComplexityLevel) -> Dict[str, float]:
        """Estima esfuerzo por categoría"""
        
        # Identificar patrón arquitectónico principal
        pattern = self._identify_pattern(requirements)
        base_effort = self.architecture_patterns[pattern]['base_effort']
        
        # Ajustar por complejidad
        complexity_multipliers = {
            ComplexityLevel.LOW: 1.0,
            ComplexityLevel.MEDIUM: 1.5,
            ComplexityLevel.HIGH: 2.0,
            ComplexityLevel.CRITICAL: 2.5
        }
        
        multiplier = complexity_multipliers[complexity]
        
        # Ajustar por factores específicos
        adjustments = 1.0
        
        # Ajuste por cantidad de endpoints
        endpoints_count = len(requirements.get('endpoints', []))
        if endpoints_count > 10:
            adjustments *= 1.3
        elif endpoints_count > 5:
            adjustments *= 1.1
            
        # Ajuste por complejidad de datos
        data_models = requirements.get('data_models', [])
        complex_fields = sum(1 for model in data_models for field in model.get('fields', []) 
                           if field.get('type') in ['json', 'text', 'blob'])
        if complex_fields > 5:
            adjustments *= 1.2
            
        # Aplicar ajustes
        final_effort = {}
        for category, hours in base_effort.items():
            final_effort[category] = hours * multiplier * adjustments
            
        return final_effort
        
    def _identify_pattern(self, requirements: Dict[str, Any]) -> str:
        """Identifica el patrón arquitectónico principal"""
        
        requirements_str = str(requirements).lower()
        
        if 'real' in requirements_str and 'time' in requirements_str:
            return 'real_time'
        elif 'import' in requirements_str or 'export' in requirements_str or 'csv' in requirements_str or 'file' in requirements_str:
            return 'import_export'
        elif 'analytics' in requirements_str or 'report' in requirements_str or 'dashboard' in requirements_str:
            return 'analytics'
        else:
            return 'crud'
            
    def _identify_technical_risks(self, requirements: Dict[str, Any], complexity: ComplexityLevel) -> List[TechnicalRisk]:
        """Identifica riesgos técnicos"""
        
        risks = []
        risk_id = 1
        
        # Riesgos basados en patrón
        pattern = self._identify_pattern(requirements)
        common_risks = self.architecture_patterns[pattern]['common_risks']
        
        for risk_desc in common_risks:
            risk = TechnicalRisk(
                id=f"RISK-{risk_id:03d}",
                description=risk_desc.replace('_', ' ').title(),
                impact=self._assess_risk_impact(risk_desc, complexity),
                probability=self._assess_risk_probability(risk_desc, complexity),
                mitigation=self._suggest_mitigation(risk_desc),
                level=self._calculate_risk_level(risk_desc, complexity)
            )
            risks.append(risk)
            risk_id += 1
            
        # Riesgos específicos del proyecto
        project_risks = self._identify_project_specific_risks(requirements)
        for risk_desc in project_risks:
            risk = TechnicalRisk(
                id=f"RISK-{risk_id:03d}",
                description=risk_desc,
                impact="Medium",
                probability="Medium",
                mitigation=self._suggest_mitigation(risk_desc),
                level=RiskLevel.MEDIUM
            )
            risks.append(risk)
            risk_id += 1
            
        return risks
        
    def _assess_risk_impact(self, risk: str, complexity: ComplexityLevel) -> str:
        """Evalúa el impacto de un riesgo"""
        
        high_impact_risks = ['data_consistency', 'connection_stability', 'security_breach']
        medium_impact_risks = ['performance_under_load', 'memory_usage', 'error_handling']
        
        if risk in high_impact_risks:
            return "High" if complexity != ComplexityLevel.LOW else "Medium"
        elif risk in medium_impact_risks:
            return "Medium"
        else:
            return "Low"
            
    def _assess_risk_probability(self, risk: str, complexity: ComplexityLevel) -> str:
        """Evalúa la probabilidad de un riesgo"""
        
        if complexity in [ComplexityLevel.HIGH, ComplexityLevel.CRITICAL]:
            return "High"
        elif complexity == ComplexityLevel.MEDIUM:
            return "Medium"
        else:
            return "Low"
            
    def _suggest_mitigation(self, risk: str) -> str:
        """Sugiere mitigación para un riesgo"""
        
        mitigations = {
            'data_validation': 'Implement comprehensive validation with Zod schemas and database constraints',
            'performance_under_load': 'Add caching layer, implement pagination, and use connection pooling',
            'file_processing': 'Use streaming for large files, implement file size limits, and add progress indicators',
            'memory_usage': 'Implement memory monitoring, use streaming processing, and optimize data structures',
            'error_handling': 'Implement global exception filters, structured logging, and retry mechanisms',
            'connection_stability': 'Add connection pooling, implement exponential backoff, and health checks',
            'data_consistency': 'Use database transactions, implement optimistic locking, and add data validation',
            'scalability': 'Design for horizontal scaling, use load balancers, and implement microservices patterns',
            'query_performance': 'Add database indexes, optimize queries, and implement query caching',
            'accuracy': 'Implement data validation, add audit trails, and use precision arithmetic'
        }
        
        return mitigations.get(risk, 'Conduct thorough testing and monitoring')
        
    def _calculate_risk_level(self, risk: str, complexity: ComplexityLevel) -> RiskLevel:
        """Calcula el nivel de riesgo"""
        
        impact = self._assess_risk_impact(risk, complexity)
        probability = self._assess_risk_probability(risk, complexity)
        
        if impact == "High" and probability == "High":
            return RiskLevel.CRITICAL
        elif impact == "High" or probability == "High":
            return RiskLevel.HIGH
        elif impact == "Medium" and probability == "Medium":
            return RiskLevel.MEDIUM
        else:
            return RiskLevel.LOW
            
    def _identify_project_specific_risks(self, requirements: Dict[str, Any]) -> List[str]:
        """Identifica riesgos específicos del proyecto"""
        
        risks = []
        
        # Verificar integraciones externas
        if 'erpnext' in str(requirements).lower():
            risks.append("ERPNext API rate limiting and version compatibility")
            
        # Verificar procesamiento de archivos
        if 'csv' in str(requirements).lower() or 'excel' in str(requirements).lower():
            risks.append("Large file processing and memory exhaustion")
            
        # Verificar requerimientos de tiempo real
        if 'real' in str(requirements).lower() and 'time' in str(requirements).lower():
            risks.append("WebSocket connection management under high load")
            
        # Verificar cálculos complejos
        if 'calculation' in str(requirements).lower() or 'formula' in str(requirements).lower():
            risks.append("Precision errors in financial calculations")
            
        return risks
        
    def _generate_architecture_decisions(self, requirements: Dict[str, Any], complexity: ComplexityLevel) -> List[ArchitectureDecision]:
        """Genera decisiones de arquitectura (ADRs)"""
        
        decisions = []
        adr_id = 1
        
        # ADR 1: Patrón de arquitectura
        pattern = self._identify_pattern(requirements)
        decision = ArchitectureDecision(
            id=f"ADR-{adr_id:03d}",
            title=f"Use {pattern.replace('_', ' ').title()} Pattern for {requirements.get('module_name', 'Module')}",
            status="Accepted",
            context=f"The module needs to handle {pattern.replace('_', ' ')} operations with {complexity.value} complexity.",
            decision=f"Implement the module using the {pattern} architectural pattern.",
            consequences=[
                "Clear separation of concerns",
                "Easier testing and maintenance",
                "Well-defined integration points"
            ],
            alternatives_considered=["Monolithic approach", "Microservices pattern"]
        )
        decisions.append(decision)
        adr_id += 1
        
        # ADR 2: Gestión de datos
        if complexity in [ComplexityLevel.HIGH, ComplexityLevel.CRITICAL]:
            decision = ArchitectureDecision(
                id=f"ADR-{adr_id:03d}",
                title="Use CQRS Pattern for Data Management",
                status="Accepted",
                context=f"High complexity module requires separate read and write operations for optimal performance.",
                decision="Implement Command Query Responsibility Segregation pattern.",
                consequences=[
                    "Improved performance for read operations",
                    "Better scalability",
                    "Increased complexity in development"
                ],
                alternatives_considered=["Traditional CRUD", "Event Sourcing"]
            )
            decisions.append(decision)
            adr_id += 1
            
        # ADR 3: Caching strategy
        decision = ArchitectureDecision(
            id=f"ADR-{adr_id:03d}",
            title="Implement Multi-Level Caching Strategy",
            status="Accepted",
            context="Module requires high performance and reduced database load.",
            decision="Use Redis for distributed caching with application-level cache.",
            consequences=[
                "Improved response times",
                "Reduced database load",
                "Cache invalidation complexity"
            ],
            alternatives_considered=["No caching", "Database-only caching"]
        )
        decisions.append(decision)
        
        return decisions
        
    def _identify_dependencies(self, requirements: Dict[str, Any]) -> List[str]:
        """Identifica dependencias del módulo"""
        
        dependencies = []
        
        # Dependencias estándar
        dependencies.extend([
            "@nestjs/common",
            "@nestjs/core",
            "@nestjs/platform-express",
            "@nestjs/config",
            "class-validator",
            "class-transformer",
            "typeorm",
            "pg",
            "redis"
        ])
        
        # Dependencias específicas
        requirements_str = str(requirements).lower()
        
        if 'csv' in requirements_str or 'file' in requirements_str:
            dependencies.extend(["multer", "csv-parser", "xlsx"])
            
        if 'real' in requirements_str and 'time' in requirements_str:
            dependencies.extend(["@nestjs/websockets", "socket.io"])
            
        if 'calculation' in requirements_str or 'formula' in requirements_str:
            dependencies.extend(["decimal.js", "big.js"])
            
        if 'erpnext' in requirements_str:
            dependencies.extend(["axios", "@nestjs/axios"])
            
        return list(set(dependencies))
        
    def _define_integration_points(self, requirements: Dict[str, Any]) -> List[str]:
        """Define puntos de integración"""
        
        integration_points = [
            "ERPNext REST API",
            "PostgreSQL Database",
            "Redis Cache",
            "NATS Event Bus"
        ]
        
        # Puntos específicos
        if 'file' in str(requirements).lower():
            integration_points.append("File Storage System")
            
        if 'email' in str(requirements).lower():
            integration_points.append("Email Service")
            
        if 'notification' in str(requirements).lower():
            integration_points.append("Notification Service")
            
        return integration_points
        
    def _design_data_flow(self, requirements: Dict[str, Any]) -> Dict[str, Any]:
        """Diseña el flujo de datos"""
        
        pattern = self._identify_pattern(requirements)
        
        data_flows = {
            'crud': {
                'flow': 'Client → API Gateway → NestJS BFF → PostgreSQL → ERPNext',
                'components': ['Validation', 'Authentication', 'Business Logic', 'Data Persistence'],
                'caching_strategy': 'Read-through cache for frequently accessed data'
            },
            'import_export': {
                'flow': 'Client → File Upload → Processing Queue → Validation → Database → ERPNext',
                'components': ['File Parser', 'Validator', 'Transformer', 'Batch Processor'],
                'caching_strategy': 'No caching for file processing, cache validation rules'
            },
            'real_time': {
                'flow': 'Client → WebSocket → NATS → Multiple Services → Database → Broadcast',
                'components': ['Connection Manager', 'Event Processor', 'State Manager', 'Broadcaster'],
                'caching_strategy': 'Real-time data in Redis, pub/sub for updates'
            },
            'analytics': {
                'flow': 'Client → API Gateway → Query Builder → Data Warehouse → Cache → Response',
                'components': ['Query Optimizer', 'Aggregation Engine', 'Cache Manager'],
                'caching_strategy': 'Aggressive caching for computed results'
            }
        }
        
        return data_flows.get(pattern, data_flows['crud'])
        
    def _analyze_scalability(self, requirements: Dict[str, Any], complexity: ComplexityLevel) -> List[str]:
        """Analiza consideraciones de escalabilidad"""
        
        considerations = [
            "Design for horizontal scaling with stateless services",
            "Implement database connection pooling",
            "Use Redis for session storage and caching",
            "Implement proper indexing strategy for database queries"
        ]
        
        if complexity in [ComplexityLevel.HIGH, ComplexityLevel.CRITICAL]:
            considerations.extend([
                "Consider microservices decomposition for independent scaling",
                "Implement circuit breakers for external service calls",
                "Use message queues for async processing",
                "Implement auto-scaling policies based on metrics"
            ])
            
        # Consideraciones específicas
        if 'file' in str(requirements).lower():
            considerations.append("Use distributed file storage for large files")
            
        if 'real' in str(requirements).lower() and 'time' in str(requirements).lower():
            considerations.append("Implement connection pooling for WebSocket connections")
            
        return considerations
        
    def _analyze_security_requirements(self, requirements: Dict[str, Any]) -> List[str]:
        """Analiza requerimientos de seguridad"""
        
        security_requirements = [
            "Implement JWT-based authentication",
            "Use role-based access control (RBAC)",
            "Validate all input data with Zod schemas",
            "Implement rate limiting for API endpoints",
            "Use HTTPS for all communications",
            "Sanitize all data before database operations"
        ]
        
        # Requerimientos específicos
        if 'file' in str(requirements).lower():
            security_requirements.extend([
                "Validate file types and sizes",
                "Scan uploaded files for malware",
                "Store files in secure storage with proper permissions"
            ])
            
        if 'financial' in str(requirements).lower() or 'payment' in str(requirements).lower():
            security_requirements.extend([
                "Implement audit logging for all financial operations",
                "Use encryption for sensitive data",
                "Implement transaction integrity checks"
            ])
            
        return security_requirements
        
    def _analyze_monitoring_requirements(self, requirements: Dict[str, Any]) -> List[str]:
        """Analiza requerimientos de monitoreo"""
        
        monitoring_requirements = [
            "Implement structured logging with correlation IDs",
            "Add metrics for response times and error rates",
            "Monitor database connection pool usage",
            "Track cache hit/miss ratios",
            "Implement health check endpoints"
        ]
        
        if complexity in [ComplexityLevel.HIGH, ComplexityLevel.CRITICAL]:
            monitoring_requirements.extend([
                "Implement distributed tracing",
                "Add custom business metrics",
                "Monitor queue depths and processing times",
                "Set up alerts for critical failures"
            ])
            
        # Requerimientos específicos
        if 'file' in str(requirements).lower():
            monitoring_requirements.append("Monitor file processing progress and failures")
            
        if 'real' in str(requirements).lower() and 'time' in str(requirements).lower():
            monitoring_requirements.append("Monitor WebSocket connection counts and message rates")
            
        return monitoring_requirements
        
    def create_rfc(self, architecture: ModuleArchitecture) -> str:
        """Crea RFC completo para el módulo"""
        
        rfc_content = f"""# RFC: {architecture.module_name} Architecture

**Status:** Proposed  
**Date:** {datetime.now().strftime('%Y-%m-%d')}  
**Author:** Domain Architect Agent  

---

## 🎯 Overview

This RFC outlines the proposed architecture for the `{architecture.module_name}` module.

**Complexity Level:** {architecture.complexity.value.upper()}  
**Estimated Total Effort:** {sum(architecture.estimated_effort.values()):.1f} hours

---

## 📊 Effort Estimation

| Category | Hours | Description |
|----------|-------|-------------|
"""
        
        for category, hours in architecture.estimated_effort.items():
            rfc_content += f"| {category.title()} | {hours:.1f} | Development and implementation |\n"
            
        rfc_content += f"""
| **Total** | **{sum(architecture.estimated_effort.values()):.1f}** | **Complete module implementation** |

---

## ⚠️ Technical Risks

"""
        
        for risk in architecture.technical_risks:
            rfc_content += f"""
### {risk.id}: {risk.description}

- **Impact:** {risk.impact}
- **Probability:** {risk.probability}
- **Level:** {risk.level.value.upper()}
- **Mitigation:** {risk.mitigation}

"""
            
        rfc_content += "---\n\n## 🏗️ Architecture Decisions\n\n"
        
        for decision in architecture.architecture_decisions:
            rfc_content += f"""
### {decision.id}: {decision.title}

**Status:** {decision.status}

**Context:**
{decision.context}

**Decision:**
{decision.decision}

**Consequences:**
"""
            
            for consequence in decision.consequences:
                rfc_content += f"- {consequence}\n"
                
            rfc_content += "\n**Alternatives Considered:**\n"
            for alternative in decision.alternatives_considered:
                rfc_content += f"- {alternative}\n"
                
            rfc_content += "\n"
            
        rfc_content += "---\n\n## 🔗 Dependencies\n\n"
        for dep in architecture.dependencies:
            rfc_content += f"- `{dep}`\n"
            
        rfc_content += "\n---\n\n## 🔌 Integration Points\n\n"
        for point in architecture.integration_points:
            rfc_content += f"- {point}\n"
            
        rfc_content += "\n---\n\n## 🌊 Data Flow\n\n"
        rfc_content += f"**Flow:** {architecture.data_flow['flow']}\n\n"
        rfc_content += f"**Components:**\n"
        for component in architecture.data_flow['components']:
            rfc_content += f"- {component}\n"
        rfc_content += f"\n**Caching Strategy:** {architecture.data_flow['caching_strategy']}\n"
        
        rfc_content += "\n---\n\n## 📈 Scalability Considerations\n\n"
        for consideration in architecture.scalability_considerations:
            rfc_content += f"- {consideration}\n"
            
        rfc_content += "\n---\n\n## 🛡️ Security Requirements\n\n"
        for requirement in architecture.security_requirements:
            rfc_content += f"- {requirement}\n"
            
        rfc_content += "\n---\n\n## 📊 Monitoring Requirements\n\n"
        for requirement in architecture.monitoring_requirements:
            rfc_content += f"- {requirement}\n"
            
        rfc_content += "\n---\n\n## ✅ Acceptance Criteria\n\n"
        rfc_content += "- [ ] All technical risks have mitigation plans\n"
        rfc_content += "- [ ] Architecture decisions are documented and reviewed\n"
        rfc_content += "- [ ] Security requirements are implemented\n"
        rfc_content += "- [ ] Monitoring is configured and operational\n"
        rfc_content += "- [ ] Performance meets requirements under load\n"
        rfc_content += "- [ ] All integration points are tested\n"
        
        # Guardar RFC
        rfc_path = os.path.join(self.rfcs_dir, f"{architecture.module_name.lower()}-architecture.md")
        with open(rfc_path, 'w', encoding='utf-8') as f:
            f.write(rfc_content)
            
        return rfc_path

# Ejemplo de uso
if __name__ == "__main__":
    architect = DomainArchitect()
    
    # Requerimientos de ejemplo
    example_requirements = {
        "module_name": "CSVImport",
        "description": "Module for importing CSV data into ERP system",
        "requirements": ["file_processing", "data_validation", "erpnext_integration"],
        "endpoints": [
            {"method": "POST", "path": "/api/csv/import"},
            {"method": "GET", "path": "/api/csv/status/:id"}
        ],
        "data_models": [
            {
                "name": "ImportRecord",
                "fields": [
                    {"name": "id", "type": "uuid"},
                    {"name": "file_name", "type": "string"},
                    {"name": "status", "type": "string"}
                ]
            }
        ],
        "business_rules": [
            "Only CSV files allowed",
            "Maximum file size 10MB",
            "Validate data structure"
        ]
    }
    
    # Diseñar arquitectura
    architecture = architect.design_module_architecture(example_requirements)
    
    # Crear RFC
    rfc_path = architect.create_rfc(architecture)
    print(f"RFC creado en: {rfc_path}")
    
    # Mostrar resumen
    print(f"\nResumen de Arquitectura:")
    print(f"Módulo: {architecture.module_name}")
    print(f"Complejidad: {architecture.complexity.value}")
    print(f"Esfuerzo total: {sum(architecture.estimated_effort.values()):.1f} horas")
    print(f"Riesgos: {len(architecture.technical_risks)}")
    print(f"Decisiones: {len(architecture.architecture_decisions)}")
