# 🚫 ANTI-PATTERNS 2026 - Catálogo de Violaciones

**Prioridad:** CRÍTICA  
**Aplicable a:** TODOS LOS AGENTES  
**Score mínimo:** 85%

---

## 🔥 Anti-patrones Críticos (Score 0% si se detectan)

### 1. **Credenciales Expuestas**
```typescript
// ❌ CRÍTICO
const apiKey = "15ca91a41f938477";
const password = "mi-clave-secreta";

// ✅ CORRECTO
const apiKey = process.env.API_KEY;
```

### 2. **Tokens Inseguros (Base64 sin firma)**
```typescript
// ❌ CRÍTICO
return Buffer.from(JSON.stringify(payload)).toString("base64");

// ✅ CORRECTO
return this.jwtService.sign(payload, { expiresIn: '15m' });
```

### 3. **Hardcoded Strings**
```typescript
// ❌ ANTI-PATTERN
private readonly erpNextHost = "erp.frutossecos.local";

// ✅ CORRECTO
private readonly erpNextHost = this.configService.get('ERPNEXT_HOST');
```

---

## 📝 Anti-patrones de Código (Score -20% cada uno)

### 4. **Idioma Mixto (ES/EN)**
```typescript
// ❌ ANTI-PATTERN
@ApiOperation({ summary: 'Login de usuario' })
throw new UnauthorizedException("Invalid credentials");

// ✅ CORRECTO (Todo en inglés)
@ApiOperation({ summary: 'User login' })
throw new UnauthorizedException("Invalid credentials");
```

### 5. **Magic Numbers**
```typescript
// ❌ ANTI-PATTERN
expiresIn: 900,
timeout: 10000,

// ✅ CORRECTO
expiresIn: this.configService.get('JWT_EXPIRATION') || 900,
timeout: this.configService.get('API_TIMEOUT') || 10000,
```

### 6. **Error Swallowing**
```typescript
// ❌ ANTI-PATTERN
} catch (error) {
  // Silently ignore
}

// ✅ CORRECTO
} catch (error) {
  this.logger.error(`Operation failed: ${error.message}`);
  throw new InternalServerErrorException('Operation failed');
}
```

---

## 🏗️ Anti-patrones de Arquitectura (Score -30% cada uno)

### 7. **Concrete Dependencies**
```typescript
// ❌ ANTI-PATTERN
constructor(private readonly httpService: HttpService) {}

// ✅ CORRECTO (Interface Segregation)
constructor(
  @Inject('ERPNextClient') 
  private readonly erpNextClient: IERPNextClient,
) {}
```

### 8. **God Object**
```typescript
// ❌ ANTI-PATTERN (AuthService haciendo todo)
export class AuthService {
  async login() { /* ... */ }
  async logout() { /* ... */ }
  async validateToken() { /* ... */ }
  async sendEmail() { /* ... */ }
  async auditLog() { /* ... */ }
}

// ✅ CORRECTO (SRP)
export class AuthService { async login() { /* ... */ } }
export class TokenService { async validate() { /* ... */ } }
export class NotificationService { async send() { /* ... */ } }
```

---

## 🔧 Anti-patrones de Diseño (Score -15% cada uno)

### 9. **Primitive Obsession**
```typescript
// ❌ ANTI-PATTERN
function login(email: string, password: string) { }

// ✅ CORRECTO (Value Objects)
class LoginCredentials {
  constructor(public readonly email: string, public readonly password: string) {}
}
function login(credentials: LoginCredentials) { }
```

### 10. **Feature Envy**
```typescript
// ❌ ANTI-PATTERN
class UserService {
  getUser(id: string) {
    const user = database.findById(id);
    return user.email.toUpperCase(); // Usando datos de otro objeto
  }
}

// ✅ CORRECTO
class UserService {
  getUser(id: string) {
    const user = database.findById(id);
    return user; // Retorna el objeto, que el cliente decide cómo usar
  }
}
```

---

## 📊 Score de Calidad Automático

### **Cálculo:**
- **Base:** 100%
- **Credenciales expuestas:** -100% (RECHAZO AUTOMÁTICO)
- **Token inseguro:** -50%
- **Hardcoded strings:** -20%
- **Idioma mixto:** -20%
- **Magic numbers:** -15%
- **Error swallowing:** -10%

### **Umbrales:**
- **95-100%:** Excelente ✅
- **85-94%:** Aceptable ⚠️
- **<85%:** RECHAZADO ❌

---

*Última actualización: 2026-03-27*  
*Aplicable a: TODOS LOS AGENTES*  
*Prioridad: CRÍTICA*
