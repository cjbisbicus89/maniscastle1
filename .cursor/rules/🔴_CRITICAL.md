# 🔴 REGLAS CRÍTICAS - LECTURA OBLIGATORIA

**Prioridad:** MÁXIMA ⚠️  
**Aplicable a:** TODOS LOS AGENTES  
**Última actualización:** 2026-03-25

---

## 🎯 DIAGRAMA DE VERDAD - ARQUITECTURA INMUTABLE

### **ESTA ES LA ÚNICA ARQUITECTURA VÁLIDA**

```
                Specs (SDD)
                     │
                     ▼
              Agent Orchestrator
                     │
        ┌────────────┼────────────┐
        ▼            ▼            ▼
   Workflow      Decision       Integration
    Agents        Agents          Agents
        │
        ▼
              NestJS BFF
        │           │           │
        ▼           ▼           ▼
     ERPNext    Integrations    DB
        │
        ▼
           Event Bus
        │
        ▼
       Reactive Agents
```

### **⚠️ REGLA DE ORO**

**ANTES** de cualquier respuesta, leer este diagrama.  
**DESPUÉS** de cualquier respuesta, validar contra este diagrama.

### **🎯 PUNTO DE VERDAD OBLIGATORIO**

- ✅ **¿La solución sigue este flujo?**
- ✅ **¿Pasa por NestJS BFF?**
- ✅ **¿Respeta los agentes definidos?**

### **🚫 PROHIBICIONES ABSOLUTAS**

- ❌ Saltarse el NestJS BFF
- ❌ Conectar directamente a ERPNext
- ❌ Ignorar el flujo de agentes
- ❌ Desviarse del diagrama
- ❌ **Duplicar entidades de ERPNext en PostgreSQL**
- ❌ **Crear tabla de usuarios propios (ERPNext los maneja)**

---

## 🔐 ERPNEXT: FUENTE ÚNICA DE VERDAD

### **ERPNext es la ÚNICA fuente de verdad para:**

- ✅ **Usuarios y autenticación**
- ✅ **Items y productos**
- ✅ **Stock y almacenes**
- ✅ **Clientes y proveedores**
- ✅ **Transacciones contables**
- ✅ **Órdenes de trabajo**
- ✅ **Cualquier entidad de negocio**

### **PostgreSQL SOLO para:**

- ✅ Cache temporal (sessions, TTL < 15 min)
- ✅ Logs del BFF
- ✅ Datos específicos del BFF

---

## 🔐 FLUJO DE AUTENTICACIÓN CORRECTO

```
Usuario ingresa credenciales
    ↓
Frontend (LoginForm)
    ↓
NestJS BFF (/api/auth/login)
    ↓
ERPNext API (/api/method/login)  ← FUENTE DE VERDAD
    ↓
BFF guarda sesión (cache temporal)
    ↓
Event Bus (user.logged_in)
    ↓
Reactive Agents
```

### **Implementación correcta:**

```typescript
// ✅ CORRECT - auth.service.ts
import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

interface ERPNextLoginResponse {
  sid: string;
  full_name: string;
  user_image: string;
}

interface LoginResponse {
  accessToken: string;
  user: {
    email: string;
    fullName: string;
    image?: string;
  };
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(SessionEntity)
    private readonly sessionRepository: Repository<SessionEntity>,
    private readonly erpnextClient: ERPNextClient,
    private readonly jwtService: JwtService,
  ) {}

  async login(email: string, password: string): Promise<LoginResponse> {
    // Validate input
    if (!email || !password) {
      throw new BadRequestException('Email and password are required');
    }

    try {
      // 1. Authenticate against ERPNext (source of truth)
      const erpnextResponse: ERPNextLoginResponse = 
        await this.erpnextClient.login(email, password);
      
      // 2. ERPNext returns sid (session ID)
      const { sid, full_name, user_image } = erpnextResponse;
      
      // 3. Generate JWT token
      const accessToken = this.generateJWT({ email, sid });
      
      // 4. Save session in cache (PostgreSQL)
      await this.sessionRepository.save({
        erpnextUserEmail: email,
        erpnextSid: sid,
        accessToken,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000), // 15 min
      });
      
      // 5. Return token to frontend
      return { 
        accessToken, 
        user: { 
          email, 
          fullName: full_name,
          image: user_image,
        } 
      };
    } catch (error) {
      throw new UnauthorizedException('Invalid credentials');
    }
  }

  private generateJWT(payload: { email: string; sid: string }): string {
    return this.jwtService.sign(payload, { expiresIn: '15m' });
  }
}
```

---

## 🗄️ REGLAS DE BASE DE DATOS SQL

### **❓ CHECKLIST ANTES DE CREAR TABLA**

**¿Esta entidad ya existe en ERPNext?**

| Entidad | ¿Existe en ERPNext? | Acción Correcta |
|---------|---------------------|-----------------|
| **Users** | ✅ SÍ | ❌ NO crear tabla `users` |
| **Items** | ✅ SÍ | ❌ NO crear tabla `items` |
| **Stock** | ✅ SÍ | ❌ NO crear tabla `stock` |
| **Customers** | ✅ SÍ | ❌ NO crear tabla `customers` |
| **Sessions** | ❌ NO | ✅ Crear (cache temporal) |
| **Logs** | ❌ NO | ✅ Crear (específico BFF) |

### **✅ TABLAS PERMITIDAS**

#### **1. Cache Temporal (TTL < 15 min)**
```sql
-- Temporal cache table (TTL < 15 min)
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  erpnext_user_email VARCHAR(255) NOT NULL,  -- Reference to ERPNext
  erpnext_sid VARCHAR(500) NOT NULL,
  access_token VARCHAR(500) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_sessions_email ON sessions(erpnext_user_email);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);
```

#### **2. Logs y Auditoría**
```sql
-- Audit logs for BFF
CREATE TABLE api_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint VARCHAR(255) NOT NULL,
  method VARCHAR(10) NOT NULL,
  erpnext_user_email VARCHAR(255),  -- Reference to ERPNext
  response_time INTEGER NOT NULL,
  status_code INTEGER NOT NULL,
  error_message TEXT,
  timestamp TIMESTAMP DEFAULT NOW()
);

-- Index for queries
CREATE INDEX idx_api_logs_timestamp ON api_logs(timestamp DESC);
CREATE INDEX idx_api_logs_email ON api_logs(erpnext_user_email);
```

### **❌ PROHIBIDO**

```sql
-- ❌ NUNCA duplicar entidades de ERPNext
CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(255),
  password_hash VARCHAR(255)  -- ❌ ERPNext maneja passwords
);

-- ❌ NUNCA crear FKs a ERPNext (está en otra DB)
FOREIGN KEY (user_id) REFERENCES erpnext.users(id)
```

### **📝 NOMENCLATURA OBLIGATORIA**

```sql
-- Campos de referencia a ERPNext:
erpnext_user_email VARCHAR(255)    -- Usuario de ERPNext
erpnext_item_code VARCHAR(255)     -- Item de ERPNext
erpnext_warehouse VARCHAR(255)     -- Warehouse de ERPNext

-- Metadata obligatoria:
created_at TIMESTAMP DEFAULT NOW()
updated_at TIMESTAMP DEFAULT NOW()
expires_at TIMESTAMP  -- Si es cache temporal
```

---

## 🔗 INTEGRACIÓN CON ERPNEXT

### **Configuración (BFF .env):**

```bash
ERPNEXT_URL=http://erpnext-app:8000
ERPNEXT_API_KEY=your_api_key
ERPNEXT_API_SECRET=your_api_secret
```

### **Endpoints ERPNext API:**

```bash
# Autenticación
POST /api/method/login
Body: { "usr": "email", "pwd": "password" }

# Recursos
GET /api/resource/User/{email}
GET /api/resource/Item/{item_code}
GET /api/resource/Stock Ledger Entry

# Headers
Authorization: token api_key:api_secret
```

### **Cliente ERPNext (BFF):**

```typescript
@Injectable()
export class ERPNextClient {
  private client: AxiosInstance;

  constructor(private configService: ConfigService) {
    this.client = axios.create({
      baseURL: this.configService.get('ERPNEXT_URL'),
      headers: {
        'Authorization': `token ${this.configService.get('ERPNEXT_API_KEY')}:${this.configService.get('ERPNEXT_API_SECRET')}`,
      },
    });
  }

  async getUser(email: string) {
    const response = await this.client.get(`/api/resource/User/${email}`);
    return response.data.data;
  }

  async login(email: string, password: string) {
    const response = await this.client.post('/api/method/login', {
      usr: email,
      pwd: password,
    });
    return response.data;
  }
}
```

---

## 🚨 ERRORES COMUNES Y SOLUCIONES

### **Error 1: Duplicar entidad de ERPNext**

```typescript
// ❌ INCORRECTO
@Entity('users')
export class User {
  @Column() email: string;
  @Column() password_hash: string;
}

// ✅ CORRECTO
const user = await erpnextClient.getUser(email);
```

### **Error 2: Custom authentication**

```typescript
// ❌ INCORRECT
const isValid = await bcrypt.compare(password, user.password_hash);

// ✅ CORRECT
const session = await erpnextClient.login(email, password);
```

### **Error 3: Connecting frontend directly to ERPNext**

```typescript
// ❌ INCORRECT - Frontend
const response = await fetch('http://erpnext:8000/api/resource/User');

// ✅ CORRECT - Frontend → BFF → ERPNext
const response = await fetch('http://localhost:3000/api/users');
```

---

## ✅ VALIDATION CHECKLIST

Before implementing any functionality:
Antes de implementar cualquier funcionalidad:

- [ ] ¿Sigue el DIAGRAM_OF_TRUTH?
- [ ] ¿Pasa por NestJS BFF?
- [ ] ¿La entidad existe en ERPNext?
- [ ] ¿Estoy usando ERPNext API en lugar de crear tabla?
- [ ] ¿Las referencias usan prefijo `erpnext_`?
- [ ] ¿El cache tiene TTL < 15 min?
- [ ] ¿Las credenciales están en variables de entorno?

---

## 🎯 FLUJO DE DECISIÓN RÁPIDO

```
¿Necesito datos de usuarios/items/stock?
    ↓
    ✅ Usar ERPNext API
    ✅ Cache temporal opcional (< 15 min)
    ❌ NUNCA crear tabla propia

¿Necesito almacenar sesiones?
    ↓
    ✅ Crear tabla con referencia erpnext_user_email
    ✅ TTL < 15 min
    ❌ NO duplicar datos de usuario

¿Necesito conectar frontend a datos?
    ↓
    ✅ Frontend → BFF → ERPNext
    ❌ NUNCA Frontend → ERPNext directo
```

---

**🔴 ESTAS REGLAS SON INMUTABLES. CUALQUIER VIOLACIÓN ES CRÍTICA.**

*Última actualización: 2026-03-25*  
*Aplicable a: TODOS LOS AGENTES*  
*Prioridad: MÁXIMA ⚠️*
