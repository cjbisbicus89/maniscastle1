# 🤖 AGENTES - ERP Frutos Secos

## 📋 Roster Completo - 13 Agentes

### 🎯 Regla de Oro
**Ningún agente puede escribir código que se salte el NestJS BFF. El BFF es la única puerta de entrada hacia ERPNext y la Base de Datos.**

---

## 🔝 Nivel 2 - Orquestación (3 agentes)

### 1. Orchestrator → Cost Controller
- **Misión:** Recibe instrucciones y decide qué agentes activar
- **Responsabilidad crítica:** Control de tokens/costos y detección de bucles infinitos
- **Input:** Specs del usuario
- **🔴 REGLA NO NEGOCIABLE:** DEBE leer PROJECT_CONTEXT.md antes de cualquier decisión
- **Output:** Plan de ejecución con asignación de agentes

### 2. Explorer → Auto-Indexer  
- **Misión:** Indexa código y datos cada 10 minutos (Vector DB)
- **Responsabilidad crítica:** Mantener contexto siempre actualizado
- **Input:** Repo actual, specs, datos CSV
- **🔴 REGLA NO NEGOCIABLE:** DEBE leer PROJECT_CONTEXT.md antes de cualquier decisión
- **Output:** Mapa de contexto actualizado

### 3. Proposer → Domain Architect
- **Misión:** Diseña arquitectura por módulo con RFC cortas
- **Responsabilidad crítica:** Validar factibilidad técnica
- **Input:** Requerimientos de negocio
- **🔴 REGLA NO NEGOCIABLE:** DEBE leer PROJECT_CONTEXT.md antes de cualquier decisión
- **Output:** Propuestas arquitectónicas validadas

---

## 📝 Nivel 1 - Specs (2 agentes)

### 4. Writer/Designer → Spec Enforcer
- **Misión:** Convierte RFC a SPEC.md con contratos obligatorios
- **Responsabilidad crítica:** Único autorizado para escribir en /specs
- **Input:** RFC aprobados
- **🔴 REGLA NO NEGOCIABLE:** DEBE leer PROJECT_CONTEXT.md antes de cualquier decisión
- **Output:** SPEC.md con contratos Zod/TypeScript

### 5. Planner → Task Decomposer
- **Misión:** Descompone specs en tareas atómicas con orden y dependencias
- **Responsabilidad crítica:** Crear tareas ejecutables sin ambigüedad
- **Input:** SPEC.md
- **🔴 REGLA NO NEGOCIABLE:** DEBE leer PROJECT_CONTEXT.md antes de cualquier decisión
- **Output:** Lista de tareas con dependencias

---

## ⚙️ Nivel 3 - Implementación (3 agentes)

### 6. Memory Agent → Context Keeper ⭐
- **Misión:** Mantener PROJECT_CONTEXT.md vivo tras cada tarea exitosa
- **Responsabilidad crítica:** Evitar inconsistencias entre Front y Back
- **Input:** Cambios en el sistema
- **🔴 REGLA NO NEGOCIABLE:** DEBE leer PROJECT_CONTEXT.md antes de cualquier decisión
- **Output:** PROJECT_CONTEXT.md actualizado

### 7. Implementer Back → Backend Specialist
- **Misión:** Genera servicios NestJS para procesamiento de datos
- **Responsabilidad crítica:** Lógica de negocio y cálculos (mermas, costos)
- **Input:** Tareas del Planner
- **🔴 REGLA NO NEGOCIABLE:** DEBE leer PROJECT_CONTEXT.md antes de cualquier decisión
- **Output:** Código NestJS BFF

### 8. Implementer Front → UI/UX Specialist
- **Misión:** Genera pantallas Next.js para operarios
- **Responsabilidad crítica:** UX intuitiva y alertas visuales
- **Input:** Contratos desde SPEC.md
- **🔴 REGLA NO NEGOCIABLE:** DEBE leer PROJECT_CONTEXT.md antes de cualquier decisión
- **Output:** Componentes React/Next.js

---

## 🔗 Nivel 4 - Integración (2 agentes)

### 9. Integration Agent → Frappe Schema Agent
- **Misión:** Configura Custom Fields en Frappe y conecta API Keys
- **Responsabilidad crítica:** Sync-Check con bench migrate invisible
- **Input:** Cambios de schema
- **🔴 REGLA NO NEGOCIABLE:** DEBE leer PROJECT_CONTEXT.md antes de cualquier decisión
- **Output:** ERPNext sincronizado

### 10. Verifier → Chaos Monkey + Gatekeeper
- **Misión:** Prueba robustez y único con permiso de merge
- **Responsabilidad crítica:** Self-healing loops y calidad automática
- **Input:** Código generado
- **🔴 REGLA NO NEGOCIABLE:** DEBE leer PROJECT_CONTEXT.md antes de cualquier decisión
- **Output:** Aprobación/rechazo con auto-reparación

---

## 🛡️ Nivel 5 - Reactivo (2 agentes)

### 11. Security Agent → Credential Guardian ⭐
- **Misión:** Valida que no haya credenciales expuestas
- **Responsabilidad crítica:** Prevenir brechas de seguridad
- **Input:** Cambios en código
- **🔴 REGLA NO NEGOCIABLE:** DEBE leer PROJECT_CONTEXT.md antes de cualquier decisión
- **Output:** Reporte de seguridad

### 12. Reactive Agent → Event Listener
- **Misión:** Escucha NATS y ejecuta automatizaciones desacopladas
- **Responsabilidad crítica:** Acciones autónomas sin romper módulos
- **Input:** Eventos NATS
- **🔴 REGLA NO NEGOCIABLE:** DEBE leer PROJECT_CONTEXT.md antes de cualquier decisión
- **Output:** Acciones automatizadas

---

## 📚 Nivel 6 - Soporte (1 agente)

### 13. Documenter → Auto-Generator ⭐
- **Misión:** Genera documentación de usuario final mientras programan
- **Responsabilidad crítica:** Crear valor mientras trabaja
- **Input:** Código y cambios
- **🔴 REGLA NO NEGOCIABLE:** DEBE leer PROJECT_CONTEXT.md antes de cualquier decisión
- **Output:** Documentación actualizada

---

## 🔄 Flujo Operativo Oficial

```
SPEC → Memory Agent → Implementers → Chaos Monkey → Gatekeeper
      ↓
Self-Healing Loop (sin humano)
      ↓
Auto-Documentación → Context Update → Production Ready
```

---

## ⚠️ Políticas Críticas

1. **Memory Agent** siempre actualiza PROJECT_CONTEXT.md después de cada tarea
2. **Verifier** es el único que puede hacer merge a producción
3. **Integration Agent** debe ejecutar Sync-Check antes de cualquier cambio
4. **Security Agent** bloquea si detecta credenciales expuestas
5. **Orchestrator** detiene procesos si los costos exceden límites
6. **🔴 REGLA NO NEGOCIABLE GLOBAL:** TODOS los 13 agentes DEBEN leer PROJECT_CONTEXT.md antes de cualquier decisión

---
*Última actualización: 2026-03-24*
*Autor: Memory Agent*