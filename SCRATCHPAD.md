# 📝 SCRATCHPAD - ERP FRUTOS SECOS

**Estado Actual:** Fase 0 - Infraestructura completa
**Última Acción:** Docker Stack levantado, ERPNext instalado, Frontend funcionando
**Próximo Paso:** Crear SPEC.md para módulo de importación CSV

## 📋 Hitos Alcanzados
- ✅ Docker Compose creado y funcionando
- ✅ ERPNext site: frutossecos.erp creado
- ✅ Frontend Next.js visible en http://localhost:3001
- ✅ BFF NestJS corriendo en http://localhost:3000
- ✅ Arquitectura documentada permanentemente

## 🗂️ Archivos de Arquitectura Seguros
- `PROJECT_CONTEXT.md` - Contexto vivo
- `AGENTS.md` - Roster de 13 agentes
- `README.md` - Vista general
- `.cursor/rules/architecture.md` - Reglas permanentes
- `docker-compose.yml` - Stack completo

## 🎯 Recordatorio de Arquitectura
Specs → Orchestrator → Workflow/Decision/Integration → NestJS BFF → ERPNext → Event Bus → Reactive

---
*Memory Agent actualiza este archivo tras cada milestone*