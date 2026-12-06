# 📋 CODE REVIEW CHECKLIST 2026

**Prioridad:** CRÍTICA  
**Aplicable a:** TODOS LOS AGENTES  
**Score mínimo:** 85%

---

## 🔐 **Security Checklist (Score -100% si falla)**

- [ ] **No credenciales expuestas** en código
- [ ] **No hardcoded secrets** o API keys
- [ ] **JWT con firma criptográfica** (no base64)
- [ ] **Variables de entorno** para configuración sensible
- [ ] **Input validation** en todos los endpoints
- [ ] **Sanitización de datos** de usuario

---

## 🏗️ **Architecture Checklist (Score -30% si falla)**

### SOLID Principles
- [ ] **Single Responsibility:** Cada clase < 20 líneas, una responsabilidad
- [ ] **Open/Closed:** Estrategias extensibles sin modificación
- [ ] **Interface Segregation:** Interfaces específicas y cohesivas
- [ ] **Dependency Inversion:** Solo dependencias de interfaces

### Clean Architecture
- [ ] **Domain Layer:** Entidades puras sin dependencias
- [ ] **Application Layer:** Casos de uso con orquestación
- [ ] **Infrastructure Layer:** Implementaciones concretas
- [ ] **Presentation Layer:** Interfaces externas

---

## 📝 **Code Quality Checklist (Score -20% si falla)**

### TypeScript Standards
- [ ] **Tipado estricto:** `noImplicitAny: true`
- [ ] **Interfaces:** Tipos bien definidos
- [ ] **Constants:** `const` para valores inmutables
- [ ] **Enums:** Para conjuntos fijos de valores

### Code Style
- [ ] **Idioma consistente:** TODO en inglés (comentarios, variables, mensajes)
- [ ] **Nomenclatura:** camelCase para variables, PascalCase para clases
- [ ] **Magic numbers:** Extraídos a constantes con nombres descriptivos
- [ ] **Error handling:** Try-catch con logging específico

---

## 🔧 **Implementation Checklist (Score -15% si falla)**

### Performance
- [ ] **Timeouts:** Configurados en llamadas externas
- [ ] **Caching:** Estrategia definida para datos frecuentes
- [ ] **Lazy loading:** Donde sea aplicable
- [ ] **Resource cleanup:** Conexiones cerradas correctamente

### Testing
- [ ] **Unit tests:** Cobertura > 80%
- [ ] **Integration tests:** Flujo completo
- [ ] **Mocking:** Dependencias externas mockeadas
- [ ] **Edge cases:** Escenarios límite cubiertos

---

## 🌐 **API Standards Checklist (Score -25% si falla)**

### RESTful Design
- [ ] **HTTP verbs correctos:** GET/POST/PUT/DELETE según semántica
- [ ] **Status codes:** 200, 201, 400, 401, 404, 500 apropiados
- [ ] **Response format:** Consistente en todos los endpoints
- [ ] **Error handling:** Mensajes estructurados

### Documentation
- [ ] **Swagger/OpenAPI:** Documentación completa
- [ ] **Examples:** Request/response samples
- [ ] **Type definitions:** Contratos claros
- [ ] **API versioning:** Estrategia definida

---

## 📊 **Scoring Matrix**

| Categoría | Peso | Requerido | Score Actual |
|-----------|------|-----------|--------------|
| Security | 40% | 100% | [ ] |
| Architecture | 25% | 85% | [ ] |
| Code Quality | 20% | 85% | [ ] |
| Implementation | 10% | 80% | [ ] |
| API Standards | 5% | 90% | [ ] |
| **TOTAL** | **100%** | **85%** | **[ ]** |

---

## 🚨 **Blockers Automáticos**

**RECHAZO INMEDIATO (Score 0%):**
- Credenciales expuestas
- Tokens sin firma criptográfica
- Conexión directa a ERPNext (sin BFF)
- Violación de diagrama de arquitectura

**RECHAZO (Score < 85%):**
- Más de 3 violaciones de checklist
- Anti-patrones críticos detectados
- Tests con cobertura < 50%

---

## ✅ **Approval Criteria**

**PARA MERGE:**
- [ ] Score total ≥ 85%
- [ ] Security 100%
- [ ] Architecture ≥ 85%
- [ ] Todos los blockers resueltos
- [ ] Tests aprobados
- [ ] Documentación completa

---

*Última actualización: 2026-03-27*  
*Aplicable a: TODOS LOS AGENTES*  
*Prioridad: CRÍTICA*
