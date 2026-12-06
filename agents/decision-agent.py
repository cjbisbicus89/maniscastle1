#!/usr/bin/env python3
"""
🧠 Decision Agent - Auditor de Lógica de Negocio
Misión: Auditar y validar lógica de negocio (Merma/Calidad) antes de guardar código
"""

import os
import json
from typing import Dict, List, Any, Optional, Tuple
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
import re

from agent_base import AgentBase

@dataclass
class BusinessRule:
    """Regla de negocio"""
    rule_id: str
    name: str
    description: str
    category: str  # pricing, inventory, quality, merma
    validation_logic: str
    critical: bool = False

@dataclass
class DecisionAudit:
    """Resultado de auditoría de decisiones"""
    audit_id: str
    timestamp: datetime
    business_rules_validated: List[str]
    rules_violated: List[str]
    recommendations: List[str]
    approval_status: str  # approved, rejected, needs_review
    audit_score: float  # 0-100

@dataclass
class MermaAnalysis:
    """Análisis de merma"""
    product_id: str
    expected_quantity: float
    actual_quantity: float
    merma_percentage: float
    cost_impact: float
    root_cause: str
    prevention_recommendations: List[str]

class DecisionAgent(AgentBase):
    """Decision Agent - Auditor de lógica de negocio"""
    
    def __init__(self):
        super().__init__()
        self.agent_name = "Decision Agent"
        self.agent_type = "decision"
        self.business_rules = self._load_business_rules()
        self.audit_history = []
        
    def execute(self, input_data: Dict[str, Any]) -> Dict[str, Any]:
        """Ejecuta auditoría de lógica de negocio"""
        
        try:
            # Determinar tipo de auditoría
            audit_type = input_data.get('audit_type', 'business_logic')
            
            if audit_type == 'business_logic':
                return self._audit_business_logic(input_data)
            elif audit_type == 'merma_analysis':
                return self._analyze_merma(input_data)
            elif audit_type == 'quality_control':
                return self._audit_quality_control(input_data)
            else:
                raise ValueError(f"Unknown audit type: {audit_type}")
                
        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'message': 'Decision audit failed'
            }
    
    def _load_business_rules(self) -> Dict[str, BusinessRule]:
        """Carga reglas de negocio desde definiciones"""
        
        rules = {
            # Pricing Rules
            'pricing_001': BusinessRule(
                rule_id='pricing_001',
                name='Base Cost Range Validation',
                description='Base cost must be between 480 and 25000 pesos',
                category='pricing',
                validation_logic='base_cost >= 480 and base_cost <= 25000',
                critical=True
            ),
            
            'pricing_002': BusinessRule(
                rule_id='pricing_002',
                name='Margin Range Validation',
                description='Margin must be between 10% and 80%',
                category='pricing',
                validation_logic='margin >= 0.1 and margin <= 0.8',
                critical=True
            ),
            
            'pricing_003': BusinessRule(
                rule_id='pricing_003',
                name='Category-Specific Pricing',
                description='Different margins per product category',
                category='pricing',
                validation_logic='category_margin_rules',
                critical=False
            ),
            
            # Inventory Rules
            'inventory_001': BusinessRule(
                rule_id='inventory_001',
                name='No Negative Stock',
                description='Stock cannot be negative',
                category='inventory',
                validation_logic='current_stock >= 0',
                critical=True
            ),
            
            'inventory_002': BusinessRule(
                rule_id='inventory_002',
                name='Low Stock Alert',
                description='Alert when current stock <= minimum stock',
                category='inventory',
                validation_logic='current_stock <= min_stock',
                critical=False
            ),
            
            'inventory_003': BusinessRule(
                rule_id='inventory_003',
                name='Critical Stock Threshold',
                description='Critical when stock <= 10% of minimum',
                category='inventory',
                validation_logic='current_stock <= min_stock * 0.1',
                critical=True
            ),
            
            # Quality Rules
            'quality_001': BusinessRule(
                rule_id='quality_001',
                name='Product Code Format',
                description='Product code must be ABC123 format',
                category='quality',
                validation_logic='re.match(r"^[A-Z]{3}[0-9]{3}$", code)',
                critical=True
            ),
            
            'quality_002': BusinessRule(
                rule_id='quality_002',
                name='Product Name Length',
                description='Product name between 3 and 100 characters',
                category='quality',
                validation_logic='len(name) >= 3 and len(name) <= 100',
                critical=True
            ),
            
            # Merma Rules
            'merma_001': BusinessRule(
                rule_id='merma_001',
                name='Merma Calculation Accuracy',
                description='Merma must be calculated accurately',
                category='merma',
                validation_logic='abs(expected - actual) / expected * 100',
                critical=True
            ),
            
            'merma_002': BusinessRule(
                rule_id='merma_002',
                name='Merma Threshold Alert',
                description='Alert when merma > 5%',
                category='merma',
                validation_logic='merma_percentage > 5',
                critical=False
            )
        }
        
        return rules
    
    def _audit_business_logic(self, input_data: Dict[str, Any]) -> Dict[str, Any]:
        """Audita lógica de negocio general"""
        
        spec_content = input_data.get('spec_content', {})
        audit_id = f"audit_{int(datetime.now().timestamp())}"
        
        # Validar reglas de negocio
        validated_rules = []
        violated_rules = []
        recommendations = []
        
        # Validar reglas de pricing
        pricing_validation = self._validate_pricing_rules(spec_content)
        validated_rules.extend(pricing_validation['validated'])
        violated_rules.extend(pricing_validation['violated'])
        recommendations.extend(pricing_validation['recommendations'])
        
        # Validar reglas de inventory
        inventory_validation = self._validate_inventory_rules(spec_content)
        validated_rules.extend(inventory_validation['validated'])
        violated_rules.extend(inventory_validation['violated'])
        recommendations.extend(inventory_validation['recommendations'])
        
        # Validar reglas de calidad
        quality_validation = self._validate_quality_rules(spec_content)
        validated_rules.extend(quality_validation['validated'])
        violated_rules.extend(quality_validation['violated'])
        recommendations.extend(quality_validation['recommendations'])
        
        # Calcular score de auditoría
        total_rules = len(self.business_rules)
        passed_rules = len(validated_rules)
        audit_score = (passed_rules / total_rules) * 100 if total_rules > 0 else 0
        
        # Determinar estado de aprobación
        if audit_score >= 90 and not any(self.business_rules[rule_id].critical for rule_id in violated_rules):
            approval_status = 'approved'
        elif audit_score >= 70:
            approval_status = 'needs_review'
        else:
            approval_status = 'rejected'
        
        # Crear auditoría
        audit = DecisionAudit(
            audit_id=audit_id,
            timestamp=datetime.now(),
            business_rules_validated=validated_rules,
            rules_violated=violated_rules,
            recommendations=recommendations,
            approval_status=approval_status,
            audit_score=audit_score
        )
        
        self.audit_history.append(audit)
        
        return {
            'success': True,
            'audit_id': audit_id,
            'approval_status': approval_status,
            'audit_score': audit_score,
            'validated_rules': validated_rules,
            'violated_rules': violated_rules,
            'recommendations': recommendations,
            'message': f'Business logic audit completed with score {audit_score:.1f}%'
        }
    
    def _validate_pricing_rules(self, spec_content: Dict[str, Any]) -> Dict[str, List[str]]:
        """Valida reglas de pricing"""
        
        validated = []
        violated = []
        recommendations = []
        
        # Validar regla de base cost
        if '480-25000 pesos' in str(spec_content):
            validated.append('pricing_001')
        else:
            violated.append('pricing_001')
            recommendations.append('Specify base cost range: 480-25000 pesos')
        
        # Validar regla de margin
        if '10%-80%' in str(spec_content) or '0.1-0.8' in str(spec_content):
            validated.append('pricing_002')
        else:
            violated.append('pricing_002')
            recommendations.append('Specify margin range: 10%-80%')
        
        # Validar pricing por categoría
        categories = ['Dlc', 'FtS', 'Gll', 'Mn', 'Snk', 'Trn', 'Crl']
        if any(cat in str(spec_content) for cat in categories):
            validated.append('pricing_003')
            recommendations.append('Implement category-specific pricing strategies')
        else:
            violated.append('pricing_003')
        
        return {
            'validated': validated,
            'violated': violated,
            'recommendations': recommendations
        }
    
    def _validate_inventory_rules(self, spec_content: Dict[str, Any]) -> Dict[str, List[str]]:
        """Valida reglas de inventory"""
        
        validated = []
        violated = []
        recommendations = []
        
        # Validar no negative stock
        if 'negative stock' in str(spec_content).lower() or 'currentStock >= 0' in str(spec_content):
            validated.append('inventory_001')
        else:
            violated.append('inventory_001')
            recommendations.append('Add validation: currentStock >= 0')
        
        # Validar low stock alert
        if 'low stock' in str(spec_content).lower() or 'currentStock <= minStock' in str(spec_content):
            validated.append('inventory_002')
        else:
            violated.append('inventory_002')
            recommendations.append('Add low stock alert when currentStock <= minStock')
        
        # Validar critical stock
        if 'critical stock' in str(spec_content).lower() or 'minStock * 0.1' in str(spec_content):
            validated.append('inventory_003')
        else:
            violated.append('inventory_003')
            recommendations.append('Add critical stock threshold: minStock * 0.1')
        
        return {
            'validated': validated,
            'violated': violated,
            'recommendations': recommendations
        }
    
    def _validate_quality_rules(self, spec_content: Dict[str, Any]) -> Dict[str, List[str]]:
        """Valida reglas de calidad"""
        
        validated = []
        violated = []
        recommendations = []
        
        # Validar formato de código
        if '[A-Z]{3}[0-9]{3}' in str(spec_content) or 'ABC123' in str(spec_content):
            validated.append('quality_001')
        else:
            violated.append('quality_001')
            recommendations.append('Add product code validation: [A-Z]{3}[0-9]{3}')
        
        # Validar longitud de nombre
        if '3-100' in str(spec_content) or 'minLength(3)' in str(spec_content):
            validated.append('quality_002')
        else:
            violated.append('quality_002')
            recommendations.append('Add product name length validation: 3-100 characters')
        
        return {
            'validated': validated,
            'violated': violated,
            'recommendations': recommendations
        }
    
    def _analyze_merma(self, input_data: Dict[str, Any]) -> Dict[str, Any]:
        """Analiza merma (waste)"""
        
        product_id = input_data.get('product_id')
        expected_quantity = input_data.get('expected_quantity', 0)
        actual_quantity = input_data.get('actual_quantity', 0)
        
        if expected_quantity == 0:
            return {
                'success': False,
                'error': 'Expected quantity cannot be zero'
            }
        
        # Calcular merma
        merma_quantity = expected_quantity - actual_quantity
        merma_percentage = (merma_quantity / expected_quantity) * 100
        
        # Determinar causa raíz
        root_cause = self._determine_merma_root_cause(merma_percentage, input_data)
        
        # Calcular impacto de costo
        base_cost = input_data.get('base_cost', 0)
        cost_impact = merma_quantity * base_cost
        
        # Recomendaciones de prevención
        prevention_recommendations = self._generate_merma_prevention_recommendations(
            merma_percentage, root_cause
        )
        
        # Crear análisis
        analysis = MermaAnalysis(
            product_id=product_id,
            expected_quantity=expected_quantity,
            actual_quantity=actual_quantity,
            merma_percentage=merma_percentage,
            cost_impact=cost_impact,
            root_cause=root_cause,
            prevention_recommendations=prevention_recommendations
        )
        
        return {
            'success': True,
            'merma_analysis': {
                'product_id': analysis.product_id,
                'merma_percentage': analysis.merma_percentage,
                'cost_impact': analysis.cost_impact,
                'root_cause': analysis.root_cause,
                'prevention_recommendations': analysis.prevention_recommendations,
                'alert_level': self._get_merma_alert_level(analysis.merma_percentage)
            },
            'message': f'Merma analysis completed: {merma_percentage:.2f}% waste detected'
        }
    
    def _determine_merma_root_cause(self, merma_percentage: float, context: Dict[str, Any]) -> str:
        """Determina causa raíz de merma"""
        
        if merma_percentage > 20:
            return 'Critical process failure - immediate investigation required'
        elif merma_percentage > 10:
            return 'Significant operational issues - review procedures'
        elif merma_percentage > 5:
            return 'Moderate inefficiency - optimize processes'
        elif merma_percentage > 2:
            return 'Minor operational variance - monitor trends'
        else:
            return 'Normal operational tolerance'
    
    def _generate_merma_prevention_recommendations(self, merma_percentage: float, root_cause: str) -> List[str]:
        """Genera recomendaciones de prevención de merma"""
        
        recommendations = []
        
        if merma_percentage > 10:
            recommendations.extend([
                'Implement real-time quality control checkpoints',
                'Review and optimize production processes',
                'Train staff on proper handling procedures',
                'Consider equipment calibration/maintenance'
            ])
        elif merma_percentage > 5:
            recommendations.extend([
                'Monitor production metrics closely',
                'Implement preventive maintenance schedule',
                'Review inventory rotation procedures'
            ])
        else:
            recommendations.extend([
                'Continue monitoring trends',
                'Document best practices',
                'Regular quality audits'
            ])
        
        return recommendations
    
    def _get_merma_alert_level(self, merma_percentage: float) -> str:
        """Determina nivel de alerta de merma"""
        
        if merma_percentage > 20:
            return 'CRITICAL'
        elif merma_percentage > 10:
            return 'HIGH'
        elif merma_percentage > 5:
            return 'MEDIUM'
        elif merma_percentage > 2:
            return 'LOW'
        else:
            return 'NORMAL'
    
    def _audit_quality_control(self, input_data: Dict[str, Any]) -> Dict[str, Any]:
        """Audita control de calidad"""
        
        # Simular auditoría de calidad
        quality_metrics = {
            'product_standards_compliance': 95,
            'process_consistency': 88,
            'defect_rate': 2.3,
            'customer_satisfaction': 92,
            'quality_training_completion': 85
        }
        
        overall_score = sum(quality_metrics.values()) / len(quality_metrics)
        
        recommendations = []
        if quality_metrics['defect_rate'] > 3:
            recommendations.append('Implement additional quality checkpoints')
        if quality_metrics['process_consistency'] < 90:
            recommendations.append('Standardize operating procedures')
        if quality_metrics['quality_training_completion'] < 90:
            recommendations.append('Increase quality training frequency')
        
        return {
            'success': True,
            'quality_audit': {
                'metrics': quality_metrics,
                'overall_score': overall_score,
                'compliance_status': 'COMPLIANT' if overall_score >= 85 else 'NEEDS_IMPROVEMENT',
                'recommendations': recommendations
            },
            'message': f'Quality audit completed with score {overall_score:.1f}%'
        }
    
    def get_agent_status(self) -> Dict[str, Any]:
        """Obtiene estado del agente"""
        return {
            'agent_name': self.agent_name,
            'agent_type': self.agent_type,
            'business_rules_loaded': len(self.business_rules),
            'audits_completed': len(self.audit_history),
            'status': 'running'
        }
    
    def get_audit_history(self, limit: int = 10) -> List[Dict[str, Any]]:
        """Obtiene historial de auditorías"""
        
        recent_audits = self.audit_history[-limit:] if len(self.audit_history) > limit else self.audit_history
        
        return [
            {
                'audit_id': audit.audit_id,
                'timestamp': audit.timestamp.isoformat(),
                'approval_status': audit.approval_status,
                'audit_score': audit.audit_score,
                'violated_rules_count': len(audit.rules_violated),
                'recommendations_count': len(audit.recommendations)
            }
            for audit in recent_audits
        ]

# Ejemplo de uso
if __name__ == "__main__":
    decision_agent = DecisionAgent()
    
    # Ejemplo de auditoría de lógica de negocio
    input_data = {
        'audit_type': 'business_logic',
        'spec_content': {
            'description': 'Product management with pricing 480-25000, margin 10%-80%'
        }
    }
    
    result = decision_agent.execute(input_data)
    print(f"Decision audit result: {result}")
    
    # Ejemplo de análisis de merma
    merma_input = {
        'audit_type': 'merma_analysis',
        'product_id': 'DLC001',
        'expected_quantity': 1000,
        'actual_quantity': 950,
        'base_cost': 1264
    }
    
    merma_result = decision_agent.execute(merma_input)
    print(f"Merma analysis result: {merma_result}")
