# 🟢 AGENTES - SISTEMA DE 13 AGENTES ORQUESTADOS

**Prioridad:** ALTA  
**Aplicable a:** Orchestrator y todos los agentes  
**Última actualización:** 2026-03-25

---

## 🎯 REGLA DE ORO

**Ningún agente puede escribir código que se salte el NestJS BFF.**  
**El BFF es la única puerta de entrada hacia ERPNext y la Base de Datos.**

---

## 📊 ROSTER COMPLETO - 13 AGENTES

### 🔝 **Nivel 2 - Orquestación (3 agentes)**

#### **1. Orchestrator → Cost Controller**
- **Misión:** Recibe instrucciones y decide qué agentes activar
- **Responsabilidad crítica:** Control de tokens/costos y detección de bucles infinitos
- **Input:** Specs del usuario
- **Output:** Plan de ejecución con asignación de agentes
- **Score mínimo:** 85% compliance antes de ejecutar

#### **2. Explorer → Auto-Indexer**
- **Misión:** Indexa código y datos cada 10 minutos (Vector DB)
- **Responsabilidad crítica:** Mantener contexto siempre actualizado
- **Input:** Repo actual, specs, datos CSV
- **Output:** Mapa de contexto actualizado

#### **3. Proposer → Domain Architect**
- **Misión:** Diseña arquitectura por módulo con RFC cortas
- **Responsabilidad crítica:** Validar factibilidad técnica
- **Input:** Requerimientos de negocio
- **Output:** Propuestas arquitectónicas validadas

---

### 📝 **Nivel 1 - Specs (2 agentes)**

#### **4. Writer/Designer → Spec Enforcer**
- **Misión:** Convierte RFC a SPEC.md con contratos obligatorios
- **Responsabilidad crítica:** Único autorizado para escribir en `/specs`
- **Input:** RFC aprobados
- **Output:** SPEC.md con contratos Zod/TypeScript
- **Validaciones:** Anti-patterns, compliance metrics, code review checklist

#### **5. Planner → Task Decomposer**
- **Misión:** Descompone specs en tareas atómicas con orden y dependencias
- **Responsabilidad crítica:** Crear tareas ejecutables sin ambigüedad
- **Input:** SPEC.md
- **Output:** Lista de tareas con dependencias
- **Análisis:** Complejidad SRP (< 20 líneas por función)

---

### ⚙️ **Nivel 3 - Implementación (3 agentes)**

#### **6. Memory Agent → Context Keeper ⭐**
- **Misión:** Mantener PROJECT_CONTEXT.md vivo tras cada tarea exitosa
- **Responsabilidad crítica:** Evitar inconsistencias entre Front y Back
- **Input:** Cambios en el sistema
- **Output:** PROJECT_CONTEXT.md actualizado
- **Registro:** Métricas de cumplimiento, anti-patrones detectados

#### **7. Implementer Back → Backend Specialist**
- **Misión:** Genera servicios NestJS para procesamiento de datos
- **Responsabilidad crítica:** Lógica de negocio y cálculos (mermas, costos)
- **Input:** Tareas del Planner
- **Output:** Código NestJS BFF
- **Estándares:** SOLID estricto, DI, tipado Zod/TS, patrones de resiliencia

#### **8. Implementer Front → UI/UX Specialist**
- **Misión:** Genera pantallas Next.js para operarios
- **Responsabilidad crítica:** UX intuitiva y alertas visuales
- **Input:** Contratos desde SPEC.md
- **Output:** Componentes React/Next.js
- **Estándares:** Responsive, accesibilidad WCAG, performance

---

### 🔗 **Nivel 4 - Integración (2 agentes)**

#### **9. Integration Agent → Frappe Schema Agent**
- **Misión:** Configura Custom Fields en Frappe y conecta API Keys
- **Responsabilidad crítica:** Sync-Check con bench migrate invisible
- **Input:** Cambios de schema
- **Output:** ERPNext sincronizado
- **Validación:** Estándares en integración

#### **10. Verifier → Chaos Monkey + Gatekeeper**
- **Misión:** Prueba robustez y único con permiso de merge
- **Responsabilidad crítica:** Self-healing loops y calidad automática
- **Input:** Código generado
- **Output:** Aprobación/rechazo con auto-reparación
- **Validaciones:** Compliance completo, anti-patterns, code review checklist

---

### 🛡️ **Nivel 5 - Reactivo (2 agentes)**

#### **11. Security Agent → Credential Guardian ⭐**
- **Misión:** Valida que no haya credenciales expuestas
- **Responsabilidad crítica:** Prevenir brechas de seguridad
- **Input:** Cambios en código
- **Output:** Reporte de seguridad
- **Score mínimo:** 95% seguridad

#### **12. Reactive Agent → Event Listener**
- **Misión:** Escucha NATS y ejecuta automatizaciones desacopladas
- **Responsabilidad crítica:** Acciones autónomas sin romper módulos
- **Input:** Eventos NATS
- **Output:** Acciones automatizadas
- **Validación:** Eventos con estándares

---

### 📚 **Nivel 6 - Soporte (1 agente)**

#### **13. Documenter → Auto-Generator ⭐**
- **Misión:** Genera documentación de usuario final mientras programan
- **Responsabilidad crítica:** Crear valor mientras trabaja
- **Input:** Código y cambios
- **Output:** Documentación actualizada con métricas

---

## 🔄 FLUJO OPERATIVO OFICIAL

```
SPEC → Memory Agent → Implementers → Chaos Monkey → Gatekeeper
      ↓
Self-Healing Loop (sin humano)
      ↓
Auto-Documentación → Context Update → Production Ready
```

### **Flujo detallado:**

```
1. SPEC creado por Spec Enforcer
   ↓
2. Planner descompone en tareas
   ↓
3. Orchestrator asigna tareas a agentes
   ↓
4. Backend/Frontend Specialists implementan
   ↓
5. Memory Agent actualiza contexto
   ↓
6. Integration Agent sincroniza con ERPNext
   ↓
7. Verifier valida calidad (score > 85%)
   ↓
8. Security Agent valida seguridad (score > 95%)
   ↓
9. Documenter genera documentación
   ↓
10. Gatekeeper aprueba merge
```

---

## ⚠️ POLÍTICAS CRÍTICAS

1. **Memory Agent** siempre actualiza PROJECT_CONTEXT.md después de cada tarea
2. **Verifier** es el único que puede hacer merge a producción
3. **Integration Agent** debe ejecutar Sync-Check antes de cualquier cambio
4. **Security Agent** bloquea si detecta credenciales expuestas
5. **Orchestrator** detiene procesos si los costos exceden límites

---

## 🎯 VALIDACIONES AUTOMÁTICAS

### **Orchestrator valida antes de ejecutar:**
- [ ] Score de compliance > 85%
- [ ] No hay anti-patrones críticos
- [ ] Code review checklist pasado
- [ ] Costos dentro de límites
- [ ] No hay bucles infinitos

### **Verifier valida antes de merge:**
- [ ] Tests pasando (cobertura > 80%)
- [ ] Linting sin errores
- [ ] TypeScript compilando
- [ ] SOLID principles respetados
- [ ] Clean Architecture cumplida
- [ ] Patrones de resiliencia implementados

### **Security Agent valida:**
- [ ] No hay credenciales hardcodeadas
- [ ] Tokens seguros
- [ ] CORS configurado
- [ ] Rate limiting activo
- [ ] Validaciones de entrada

---

## 🚫 BLOQUEOS AUTOMÁTICOS

### **Orchestrator bloquea si:**
- ❌ Score < 85% en compliance
- ❌ Detección de bucle infinito
- ❌ Costos exceden límite

### **Verifier bloquea si:**
- ❌ Violación de SRP (funciones > 20 líneas)
- ❌ God Object detectado
- ❌ Layer Jumping
- ❌ Tests < 80% cobertura
- ❌ Anti-patrones críticos

### **Security Agent bloquea si:**
- ❌ Credenciales expuestas
- ❌ process.env en frontend
- ❌ SQL injection vulnerable
- ❌ XSS vulnerable

---

## 📊 REPORTING ESTANDARIZADO

Cada agente reporta:

```typescript
{
  agent: 'BackendSpecialist',
  task: 'Implementar ProductService',
  status: 'completed' | 'failed' | 'blocked',
  score: {
    solid: 95,
    cleanArchitecture: 90,
    testing: 85,
    security: 98,
    overall: 92
  },
  violations: [],
  warnings: ['Función con 18 líneas (límite 20)'],
  duration: '2m 30s',
  timestamp: '2026-03-25T10:00:00Z'
}
```

---

## 🔄 SELF-HEALING LOOP

```
Error detectado
    ↓
Verifier analiza causa raíz
    ↓
Genera fix automático
    ↓
Ejecuta fix
    ↓
Valida que funciona
    ↓
Si falla → Escala a humano
Si pasa → Continúa
```

---

## ✅ CHECKLIST DE AGENTE

Antes de ejecutar cualquier tarea:

- [ ] ¿Leí el DIAGRAM_OF_TRUTH?
- [ ] ¿Validé compliance > 85%?
- [ ] ¿Revisé anti-patrones?
- [ ] ¿Apliqué code review checklist?
- [ ] ¿Actualicé PROJECT_CONTEXT.md? (Memory Agent)
- [ ] ¿Documenté cambios? (Documenter)
- [ ] ¿Pasé validaciones de seguridad? (Security Agent)

---

**🟢 SISTEMA DE AGENTES ORQUESTADOS Y AUTOMATIZADOS**

*Última actualización: 2026-03-25*  
*Aplicable a: Todos los agentes*  
*Prioridad: ALTA*
