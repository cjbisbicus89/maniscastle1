# 🥜 ERP Frutos Secos

## 📋 Arquitectura del Sistema

### 🏗️ Stack Tecnológico
```
Frontend: Next.js + TailwindCSS
   ↓
Backend BFF: NestJS + TypeScript + Zod
   ↓
ERP Core: ERPNext/Frappe API
   ↓
Databases: PostgreSQL (BFF) + MariaDB (ERPNext)
   ↓
Event Bus: NATS
```

### 🤖 Arquitectura de Agentes (13 totales)
Ver `AGENTS.md` para el roster completo

### 📁 Estructura del Proyecto
```
c:\ERP\
├── 📋 README.md                 # Este archivo
├── 🗂️ PROJECT_CONTEXT.md       # Contexto vivo del proyecto
├── 🤖 AGENTS.md               # Roster y reglas de agentes
├── 🐳 docker-compose.yml       # Stack completo
├── 🔧 .env.example            # Variables de entorno
├── 📦 bff/                   # NestJS Backend
│   ├── 📄 package.json
│   ├── 🐳 Dockerfile
│   └── 📝 tsconfig.json
├── 🎨 frontend/              # Next.js Frontend
│   ├── 📄 package.json
│   ├── 🐳 Dockerfile
│   ├── 📝 next.config.js
│   └── 📁 src/app/
├── 📊 documentation/         # Datos CSV existentes
│   ├── CONTROL DE ALISTAMIENTO 10 DE FEBRERO .csv
│   ├── Inventario MP .csv
│   ├── Inventario Stock.csv
│   └── Salidas-FEB-09.csv
└── 📁 specs/                # SPEC.md por módulo (por crear)
```

## 🚀 Servicios Activos

### 🌐 Acceso Web
- **Frontend:** http://localhost:3001
- **ERPNext:** http://localhost:8000
- **BFF API:** http://localhost:3000

### 🔑 Credenciales
- **ERPNext Admin:** admin@frutossecos.erp / admin_password_123
- **BFF:** Variables en .env

### 📊 Estado Actual
- ✅ Docker Stack levantado
- ✅ ERPNext instalado y configurado
- ✅ Frontend Next.js funcionando
- ✅ BFF NestJS corriendo
- 🔄 Integración BFF ↔ ERPNext pendiente

## 🎯 Próximos Pasos

1. **Configurar BFF** para conectar con ERPNext
2. **Crear módulos** para importación CSV
3. **Implementar agentes** de la arquitectura
4. **Importar datos** de los CSVs existentes

---
*Última actualización: 2026-03-24*
