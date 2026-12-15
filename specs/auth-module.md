# 🔐 SPEC: MÓDULO DE AUTENTICACIÓN - ERP FRUTOS SECOS

**Fecha:** 2026-03-24  
**Versión:** 1.0  
**Estado:** Aprobado  
**Autor:** Spec Enforcer Agent

---

## 🎯 OBJETIVO

Implementar un sistema completo de autenticación y autorización para el ERP Frutos Secos que permita a los operarios y administradores acceder de forma segura al sistema.

---

## 📋 REQUISITOS FUNCIONALES

### RF-01: Login de Usuario
- El sistema debe permitir login con email y password
- Validación de credenciales contra ERPNext API (fuente de verdad única)
- Generación de JWT token con expiración de 15 minutos
- Cache de sesión en PostgreSQL (TTL < 15 min)
- Redirección automática al dashboard tras login exitoso

### RF-02: Logout de Usuario
- El sistema debe permitir cerrar sesión
- Invalidación de tokens en base de datos
- Limpieza de sesión en frontend
- Redirección a página de login

### RF-03: Protección de Rutas
- Todas las rutas /dashboard/* deben estar protegidas
- Redirección automática a /auth/sign-in si no autenticado
- Verificación de token en cada request al BFF

### RF-04: Renovación de Token
- Renovación automática de access token usando refresh token
- Proceso transparente para el usuario
- Manejo de expiración de refresh token

### RF-05: Obtener Usuario Actual
- Obtener datos del usuario desde ERPNext API
- Cache de datos en PostgreSQL (TTL < 15 min)
- Referencias con prefijo erpnext_
- NO crear usuarios locales (ERPNext los maneja)

---

## 🔧 CONTRATOS DE API (BFF)

### POST /api/auth/login

**Request:**
```typescript
interface LoginRequest {
  email: string;      // Email válido
  password: string;   // Mínimo 8 caracteres
}
```

**Response (200):**
```typescript
interface LoginResponse {
  success: true;
  data: {
    accessToken: string;
    expiresIn: number;
    user: {
      email: string;
      fullName: string;
      image?: string;
      erpnextSid: string;
    };
  };
}
```

**Response (401):**
```typescript
interface LoginErrorResponse {
  success: false;
  error: {
    code: 'INVALID_CREDENTIALS' | 'USER_NOT_FOUND';
    message: string;
  };
}
```

---

### POST /api/auth/logout

**Request:**
```typescript
// Headers
Authorization: Bearer <accessToken>
```

**Response (200):**
```typescript
interface LogoutResponse {
  success: true;
  message: string;
}
```

---

### GET /api/auth/me

**Request:**
```typescript
// Headers
Authorization: Bearer <accessToken>
```

**Response (200):**
```typescript
interface MeResponse {
  success: true;
  data: {
    email: string;
    fullName: string;
    image?: string;
    erpnextSid: string;
    lastLogin: string;
  };
}
```

---

### POST /api/auth/refresh

**Request:**
```typescript
interface RefreshRequest {
  refreshToken: string;
}
```

**Response (200):**
```typescript
interface RefreshResponse {
  success: true;
  data: {
    accessToken: string;
    expiresIn: number;
  };
}
```

---

## 📊 SCHEMAS ZOD (VALIDACIÓN)

### LoginSchema
```typescript
import { z } from 'zod';

export const LoginSchema = z.object({
  email: z
    .string()
    .email('Email inválido')
    .min(1, 'Email requerido'),
  
  password: z
    .string()
    .min(8, 'Password debe tener mínimo 8 caracteres')
    .regex(/[A-Z]/, 'Password debe tener al menos una mayúscula')
    .regex(/[0-9]/, 'Password debe tener al menos un número'),
});

export type LoginFormData = z.infer<typeof LoginSchema>;
```

### SignUpSchema
```typescript
export const SignUpSchema = z.object({
  email: z
    .string()
    .email('Email inválido')
    .min(1, 'Email requerido'),
  
  password: z
    .string()
    .min(8, 'Password debe tener mínimo 8 caracteres')
    .regex(/[A-Z]/, 'Password debe tener al menos una mayúscula')
    .regex(/[0-9]/, 'Password debe tener al menos un número')
    .regex(/[!@#$%^&*]/, 'Password debe tener al menos un carácter especial'),
  
  confirmPassword: z
    .string()
    .min(1, 'Confirmar password es requerido'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Los passwords no coinciden',
  path: ['confirmPassword'],
});

export type SignUpFormData = z.infer<typeof SignUpSchema>;
```

---

## 🗄️ MODELOS DE BASE DE DATOS

### Tabla: sessions (Solo cache temporal)
```sql
-- ✅ CORRECTO - Cache temporal (TTL < 15 min)
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  erpnext_user_email VARCHAR(255) NOT NULL,  -- Reference to ERPNext
  erpnext_sid VARCHAR(500) NOT NULL,         -- ERPNext session ID
  access_token VARCHAR(500) NOT NULL,
  expires_at TIMESTAMP NOT NULL,             -- TTL < 15 min
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP                      -- Soft delete
);

-- Indexes for performance
CREATE INDEX idx_sessions_email ON sessions(erpnext_user_email);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);
CREATE INDEX idx_sessions_sid ON sessions(erpnext_sid);

-- ❌ NO crear tabla users (ERPNext los maneja)
```

---

## 🎨 INTERFACES TYPESCRIPT (FRONTEND)

### auth.types.ts
```typescript
export interface User {
  email: string;
  fullName: string;
  image?: string;
  erpnextSid: string;
  lastLogin: string;
}

export interface AuthTokens {
  accessToken: string;
  expiresIn: number;
}

export interface AuthState {
  user: User | null;
  tokens: AuthTokens | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface ERPNextLoginResponse {
  sid: string;
  full_name: string;
  user_image: string;
}
```

---

## 🔐 SEGURIDAD

### Requisitos de Seguridad
1. **Passwords:**
   - Validación de complejidad en frontend
   - Enviados a ERPNext API (no almacenados localmente)
   - ERPNext maneja hash y validación

2. **Tokens JWT:**
   - Firmados con secret seguro (256 bits mínimo)
   - Payload con datos de ERPNext (email, fullName, erpnextSid)
   - HttpOnly cookies para almacenamiento

3. **Cache de Sesiones:**
   - PostgreSQL solo para cache temporal (TTL < 15 min)
   - Referencias con prefijo erpnext_
   - Soft delete para limpieza

3. **CORS:**
   - Whitelist de origins permitidos
   - Credentials: true
   - Methods: GET, POST, PUT, DELETE

4. **Rate Limiting:**
   - Login: 5 intentos por 15 minutos
   - Refresh: 10 requests por minuto
   - Global: 100 requests por minuto

5. **Validación:**
   - Zod en frontend y backend
   - Sanitización de inputs
   - Prevención de SQL injection (usar ORM)

---

## 📡 EVENTOS NATS

### user.logged_in
```typescript
interface UserLoggedInEvent {
  eventType: 'user.logged_in';
  timestamp: string;
  data: {
    userId: string;
    email: string;
    ipAddress: string;
    userAgent: string;
  };
}
```

### user.logged_out
```typescript
interface UserLoggedOutEvent {
  eventType: 'user.logged_out';
  timestamp: string;
  data: {
    userId: string;
    sessionDuration: number; // segundos
  };
}
```

### user.session_created
```typescript
interface UserSessionCreatedEvent {
  eventType: 'user.session_created';
  timestamp: string;
  data: {
    email: string;
    erpnextSid: string;
    sessionDuration: number; // segundos
    ipAddress: string;
    userAgent: string;
  };
}
```

---

## 🧪 CASOS DE PRUEBA

### TC-01: Login Exitoso
```
GIVEN un usuario existente en ERPNext con email "operario@frutossecos.com"
WHEN envía credenciales correctas
THEN BFF valida contra ERPNext API
AND recibe JWT con datos de ERPNext
AND sesión se cachea en PostgreSQL (TTL < 15 min)
AND es redirigido a /dashboard
```

### TC-02: Login Fallido - Credenciales Inválidas
```
GIVEN un usuario existente en ERPNext
WHEN envía password incorrecto
THEN ERPNext API retorna error
AND BFF recibe error 401
AND mensaje "Credenciales inválidas"
AND no se genera JWT
AND no se cachea sesión
```

### TC-03: Protección de Rutas
```
GIVEN un usuario no autenticado
WHEN intenta acceder a /dashboard/lotes
THEN es redirigido a /auth/sign-in
AND la URL original se guarda para redirección post-login
```

### TC-04: Renovación de Token
```
GIVEN un usuario con access token expirado
AND refresh token válido
WHEN hace request al BFF
THEN recibe nuevo access token automáticamente
AND la request original se completa
```

### TC-05: Logout
```
GIVEN un usuario autenticado
WHEN hace click en logout
THEN sus tokens son invalidados en DB
AND es redirigido a /auth/sign-in
AND no puede acceder a rutas protegidas
```

---

## ✅ CRITERIOS DE ACEPTACIÓN

1. ✅ Usuario puede hacer login con email/password
2. ✅ Usuario puede hacer logout
3. ✅ Rutas del dashboard están protegidas
4. ✅ Tokens se renuevan automáticamente
5. ✅ Sesión persiste en refresh de página
6. ✅ Mensajes de error claros y descriptivos
7. ✅ UI accesible (WCAG 2.1 AA)
8. ✅ Tests unitarios > 80% coverage
9. ✅ Documentación completa
10. ✅ Score compliance > 85%
11. ✅ Score seguridad > 95%

---

## 🚫 RESTRICCIONES

- ❌ NO saltarse el NestJS BFF
- ❌ NO conectar frontend directo a PostgreSQL
- ❌ NO hardcodear credenciales
- ❌ NO usar 'any' en TypeScript
- ❌ NO violar SOLID principles
- ❌ NO almacenar passwords en texto plano
- ❌ NO exponer tokens en URLs

---

## 📚 REFERENCIAS

- **Arquitectura:** 🔴 CRITICAL.md (ERPNext como fuente de verdad)
- **SOLID:** 🟡 ARCHITECTURE.md
- **Seguridad:** 🔵 QUALITY.md
- **Database:** 🟠 DATABASE.md (cache temporal)
- **Frontend:** 🟢 FRONTEND.md (responsive, WCAG)
- **Compliance:** compliance-metrics-2026.md

## ⚠️ REGLAS CRÍTICAS

- ✅ ERPNext es la ÚNICA fuente de verdad para usuarios
- ✅ NO crear tabla de usuarios (ERPNext los maneja)
- ✅ PostgreSQL SOLO para cache temporal (TTL < 15 min)
- ✅ Referencias con prefijo erpnext_
- ✅ Flujo: Frontend → BFF → ERPNext API

---

*Especificación aprobada por: Spec Enforcer Agent*  
*Fecha de aprobación: 2026-03-24*  
*Próximo paso: Task Decomposer*
