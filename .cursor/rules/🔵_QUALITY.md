# 🔵 QUALITY - ANTI-PATTERNS + CODE REVIEW + COMPLIANCE

**Prioridad:** ALTA  
**Aplicable a:** Verifier, todos los agentes  
**Última actualización:** 2026-03-25

---

## 🚫 ANTI-PATTERNS (PROHIBIDOS)

### **1. God Object**
```typescript
// ❌ PROHIBIDO - Clase con demasiadas responsabilidades (God Object)
class UserService {
  async createUser(dto: CreateUserDto): Promise<User> { }
  async sendEmail(to: string, subject: string): Promise<void> { }
  async generatePDF(data: any): Promise<Buffer> { }
  async logActivity(action: string): Promise<void> { }
}

// ✅ CORRECTO - Responsabilidad única por clase
import { Injectable } from '@nestjs/common';

@Injectable()
export class UserService {
  constructor(private readonly userRepository: IUserRepository) {}
  
  async createUser(dto: CreateUserDto): Promise<User> {
    const user = new User(dto.email, dto.name);
    return this.userRepository.save(user);
  }
}

@Injectable()
export class EmailService {
  constructor(private readonly emailClient: IEmailClient) {}
  
  async sendEmail(to: string, subject: string, body: string): Promise<void> {
    await this.emailClient.send({ to, subject, body });
  }
}

@Injectable()
export class PDFService {
  async generatePDF(data: PDFData): Promise<Buffer> {
    return this.pdfGenerator.create(data);
  }
}

@Injectable()
export class LoggerService {
  logActivity(action: string, userId: string): void {
    console.log(`[${new Date().toISOString()}] ${userId}: ${action}`);
  }
}

// ❌ PROHIBIDO - Modelo de dominio anémico (entidad sin lógica)
class Product {
  id: string;
  name: string;
  price: number;
}

// ✅ CORRECTO - Modelo de dominio rico con lógica de negocio
export class Product {
  constructor(
    public readonly id: string,
    public readonly name: string,
    private price: number,
  ) {
    if (!id || !name) {
      throw new Error('Product id and name are required');
    }
    if (price <= 0) {
      throw new Error('Price must be positive');
    }
  }

  calculateDiscount(percentage: number): number {
    if (percentage < 0 || percentage > 100) {
      throw new Error('Percentage must be between 0 and 100');
    }
    return this.price * (1 - percentage / 100);
  }

  updatePrice(newPrice: number): Product {
    if (newPrice <= 0) {
      throw new Error('Price must be positive');
    }
    // Return new instance (immutability)
    return new Product(this.id, this.name, newPrice);
  }

  getPrice(): number {
    return this.price;
  }
}

// ❌ PROHIBIDO - Dependencia de clase concreta
class UserService {
  private db = new PostgresDatabase();
}

// ✅ CORRECTO - Dependencia de interfaz
class UserService {
  constructor(private db: IDatabase) {}
}

// ❌ PROHIBIDO - Números mágicos
if (user.age > 18) { }
const total = price * 1.16;

// ✅ CORRECTO
const LEGAL_AGE = 18;
const TAX_RATE = 0.16;
if (user.age > LEGAL_AGE) { }
const total = price * (1 + TAX_RATE);

// ❌ PROHIBIDO - Obsesión por primitivos
function createUser(email: string, age: number, country: string) { }

// ✅ CORRECTO
class Email {
  constructor(private value: string) {
    if (!this.isValid(value)) throw new Error('Invalid email');
  }
  private isValid(email: string): boolean { }
}

function createUser(email: Email, age: Age, country: Country) { }
```

### **2. Anemic Domain Model**
```typescript
// ❌ PROHIBIDO - Entidad sin lógica
class Product {
  id: string;
  name: string;
  price: number;
}

// ✅ CORRECTO - Entidad con lógica de negocio
export class Product {
  constructor(
    public readonly id: string,
    public readonly name: string,
    private price: number,
  ) {
    if (!id || !name) {
      throw new Error('Product id and name are required');
    }
    if (price <= 0) {
      throw new Error('Price must be positive');
    }
  }

  calculateDiscount(percentage: number): number {
    if (percentage < 0 || percentage > 100) {
      throw new Error('Percentage must be between 0 and 100');
    }
    return this.price * (1 - percentage / 100);
  }

  updatePrice(newPrice: number): Product {
    if (newPrice <= 0) {
      throw new Error('Price must be positive');
    }
    // Return new instance (immutability)
    return new Product(this.id, this.name, newPrice);
  }

  getPrice(): number {
    return this.price;
  }
}
```

### **3. Concrete Dependencies**
```typescript
// ❌ PROHIBIDO - Dependencia de clase concreta
class UserService {
  private db = new PostgresDatabase();
}

// ✅ CORRECTO - Dependencia de interfaz
class UserService {
  constructor(private db: IDatabase) {}
}
```

### **4. Magic Numbers**
```typescript
// ❌ PROHIBIDO
if (user.age > 18) { }
const total = price * 1.16;

// ✅ CORRECTO
const LEGAL_AGE = 18;
const TAX_RATE = 0.16;
if (user.age > LEGAL_AGE) { }
const total = price * (1 + TAX_RATE);
```

### **5. Primitive Obsession**
```typescript
// ❌ PROHIBIDO
function createUser(email: string, age: number, country: string) { }

// ✅ CORRECTO
class Email {
  constructor(private value: string) {
    if (!this.isValid(value)) throw new Error('Invalid email');
  }
  private isValid(email: string): boolean { }
}

function createUser(email: Email, age: Age, country: Country) { }
```

---

## ✅ CODE REVIEW CHECKLIST

### **1. SOLID Principles**
- [ ] **SRP:** Cada clase tiene una responsabilidad
- [ ] **OCP:** Abierto a extensión, cerrado a modificación
- [ ] **LSP:** Subclases sustituibles
- [ ] **ISP:** Interfaces segregadas
- [ ] **DIP:** Dependencias de abstracciones

### **2. Clean Architecture**
- [ ] Capas correctas (Domain, Application, Infrastructure, Presentation)
- [ ] Dependencias hacia adentro
- [ ] No hay Layer Jumping
- [ ] Domain sin dependencias externas

### **3. TypeScript/Zod**
- [ ] Tipado estricto (no `any`)
- [ ] Interfaces para contratos
- [ ] Zod para validación de runtime
- [ ] Tipos exportados desde archivos `.types.ts`

### **4. Patrones de Resiliencia**
- [ ] Circuit Breaker para servicios externos
- [ ] Retry con backoff
- [ ] Timeout en operaciones asíncronas
- [ ] Manejo de errores robusto

### **5. Inyección de Dependencias**
- [ ] Constructor injection
- [ ] Interfaces en lugar de clases concretas
- [ ] Providers configurados en módulos

### **6. Testing**
- [ ] Cobertura > 80%
- [ ] Tests unitarios para lógica de negocio
- [ ] Tests de integración para APIs
- [ ] Mocks para dependencias externas

### **7. Seguridad**
- [ ] No hay credenciales hardcodeadas
- [ ] Variables de entorno para secrets
- [ ] Validación de entrada
- [ ] Sanitización de salida
- [ ] CORS configurado
- [ ] Rate limiting activo

### **8. Código Limpio**
- [ ] Nombres descriptivos
- [ ] Funciones < 20 líneas
- [ ] Comentarios solo cuando necesario
- [ ] Formato consistente (Prettier)
- [ ] Linting sin errores (ESLint)

### **9. Anti-patrones**
- [ ] No hay God Objects
- [ ] No hay Anemic Domain Models
- [ ] No hay Concrete Dependencies
- [ ] No hay Magic Numbers
- [ ] No hay Primitive Obsession

---

## 📊 COMPLIANCE METRICS

### **Métricas SOLID:**

| Principio | Métrica | Umbral | Crítico |
|-----------|---------|--------|---------|
| **SRP** | Métodos por clase | < 10 | ✅ Sí |
| **SRP** | Líneas por función | < 20 | ✅ Sí |
| **OCP** | Uso de interfaces | > 80% | ⚠️ No |
| **LSP** | Tests de sustitución | 100% | ✅ Sí |
| **ISP** | Métodos por interfaz | < 5 | ⚠️ No |
| **DIP** | Inyección de dependencias | 100% | ✅ Sí |

### **Métricas Clean Architecture:**

| Aspecto | Métrica | Umbral | Crítico |
|---------|---------|--------|---------|
| **Separación de capas** | Violaciones | 0 | ✅ Sí |
| **Flujo de dependencias** | Dependencias inversas | 0 | ✅ Sí |
| **Domain puro** | Dependencias externas | 0 | ✅ Sí |

### **Métricas de Resiliencia:**

| Patrón | Implementación | Umbral | Crítico |
|--------|----------------|--------|---------|
| **Circuit Breaker** | Servicios externos | 100% | ✅ Sí |
| **Retry** | Operaciones recuperables | > 80% | ⚠️ No |
| **Timeout** | Operaciones asíncronas | 100% | ✅ Sí |

### **Score General:**

```typescript
const complianceScore = {
  solid: (srp + ocp + lsp + isp + dip) / 5,
  cleanArchitecture: (layers + dependencies + domain) / 3,
  resilience: (circuitBreaker + retry + timeout) / 3,
  testing: coverage,
  security: (noCredentials + validation + cors + rateLimit) / 4,
  overall: (solid + cleanArchitecture + resilience + testing + security) / 5
};

// Umbrales
if (complianceScore.overall < 85) {
  throw new Error('Compliance score too low');
}
```

---

## 🚨 BLOQUEOS AUTOMÁTICOS

### **Críticos (Bloqueo inmediato):**
- ❌ Score overall < 85%
- ❌ Credenciales hardcodeadas
- ❌ Violación de SRP (función > 20 líneas)
- ❌ God Object detectado
- ❌ Layer Jumping
- ❌ Tests < 80% cobertura

### **Advertencias (Revisar):**
- ⚠️ Función con 15-20 líneas
- ⚠️ Clase con 8-10 métodos
- ⚠️ Falta Circuit Breaker en servicio externo
- ⚠️ Falta timeout en operación asíncrona

---

## 🔍 VALIDACIÓN AUTOMÁTICA

### **Pre-commit:**
```bash
# Linting
npm run lint

# Type checking
npm run type-check

# Tests
npm run test

# Coverage
npm run test:cov
```

### **Pre-merge:**
```bash
# Compliance check
npm run compliance:check

# Security scan
npm run security:scan

# Anti-patterns detection
npm run anti-patterns:detect
```

---

## ✅ CHECKLIST DE CALIDAD

Antes de hacer commit:

- [ ] Linting sin errores
- [ ] TypeScript compilando
- [ ] Tests pasando (cobertura > 80%)
- [ ] No hay anti-patrones
- [ ] SOLID principles respetados
- [ ] Clean Architecture cumplida
- [ ] Patrones de resiliencia implementados
- [ ] Seguridad validada
- [ ] Código limpio y legible

---

**🔵 CALIDAD AUTOMATIZADA Y GARANTIZADA**

*Última actualización: 2026-03-25*  
*Aplicable a: Verifier, todos los agentes*  
*Prioridad: ALTA*
