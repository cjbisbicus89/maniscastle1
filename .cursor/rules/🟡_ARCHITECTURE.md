# 🟡 ARQUITECTURA - CLEAN ARCHITECTURE + SOLID + PATRONES

**Prioridad:** ALTA  
**Aplicable a:** Todos los agentes  
**Última actualización:** 2026-03-25

---

## 🏗️ CLEAN ARCHITECTURE

### **Capas (Dependencias hacia adentro):**

```
┌─────────────────────────────────────┐
│   Presentation Layer (Controllers)  │  ← UI, API, CLI
├─────────────────────────────────────┤
│   Application Layer (Use Cases)     │  ← Lógica de aplicación
├─────────────────────────────────────┤
│   Domain Layer (Entities)           │  ← Lógica de negocio
├─────────────────────────────────────┤
│   Infrastructure Layer (DB, APIs)   │  ← Implementaciones
└─────────────────────────────────────┘
```

### **Regla de Dependencia:**
- ✅ **Capas externas dependen de internas**
- ❌ **Capas internas NUNCA dependen de externas**

```typescript
// ✅ CORRECT - Domain doesn't depend on anything
// domain/entities/product.entity.ts
export class Product {
  constructor(
    public readonly id: string,
    public readonly name: string,
    private readonly price: number,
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

  getPrice(): number {
    return this.price;
  }
}

// CORRECT - Application uses Domain
// application/use-cases/create-product.use-case.ts
import { Injectable, BadRequestException } from '@nestjs/common';
import { v4 as uuid } from 'uuid';

interface CreateProductDto {
  name: string;
  price: number;
}

@Injectable()
export class CreateProductUseCase {
  constructor(
    private readonly productRepository: IProductRepository,
    private readonly logger: ILogger,
  ) {}

  async execute(dto: CreateProductDto): Promise<Product> {
    try {
      // Validate DTO
      if (!dto.name || dto.price <= 0) {
        throw new BadRequestException('Invalid product data');
      }

      // Create domain entity
      const product = new Product(uuid(), dto.name, dto.price);
      
      // Persist
      const savedProduct = await this.productRepository.save(product);
      
      // Log
      this.logger.log(`Product created: ${savedProduct.id}`);
      
      return savedProduct;
    } catch (error) {
      this.logger.error('Failed to create product', error);
      throw error;
    }
  }
}

// CORRECTO - Infrastructure implementa interfaces
// infrastructure/repositories/product.repository.ts
export class ProductRepository implements IProductRepository {
  async save(product: Product): Promise<Product> {
    // Implementación con TypeORM/Prisma
  }
}
```

---

## 🎯 SOLID PRINCIPLES

### **S - Single Responsibility Principle**

```typescript
// ❌ INCORRECTO - Múltiples responsabilidades
class UserService {
  createUser() { }
  sendEmail() { }
  generatePDF() { }
  logActivity() { }
}

// ✅ CORRECTO - Una responsabilidad por clase
class UserService {
  createUser() { }
}

class EmailService {
  sendEmail() { }
}

class PDFService {
  generatePDF() { }
}

class LoggerService {
  logActivity() { }
}
```

**Regla:** Funciones máx 20 líneas, clases con una responsabilidad.

### **O - Open/Closed Principle**

```typescript
// ✅ CORRECTO - Abierto a extensión, cerrado a modificación
interface PaymentStrategy {
  process(amount: number): Promise<void>;
}

class CreditCardPayment implements PaymentStrategy {
  async process(amount: number) { }
}

class PayPalPayment implements PaymentStrategy {
  async process(amount: number) { }
}

class PaymentProcessor {
  constructor(private strategy: PaymentStrategy) {}
  
  async processPayment(amount: number) {
    return this.strategy.process(amount);
  }
}
```

### **L - Liskov Substitution Principle**

```typescript
// ✅ CORRECTO - Subclases sustituibles
class Bird {
  move() { console.log('Moving'); }
}

class Sparrow extends Bird {
  move() { console.log('Flying'); }  // ✅ Comportamiento compatible
}

class Penguin extends Bird {
  move() { console.log('Walking'); }  // ✅ Comportamiento compatible
}
```

### **I - Interface Segregation Principle**

```typescript
// ❌ INCORRECTO - Interfaz monolítica
interface Worker {
  work(): void;
  eat(): void;
  sleep(): void;
}

// ✅ CORRECTO - Interfaces segregadas
interface Workable {
  work(): void;
}

interface Eatable {
  eat(): void;
}

interface Sleepable {
  sleep(): void;
}

class Human implements Workable, Eatable, Sleepable {
  work() { }
  eat() { }
  sleep() { }
}

class Robot implements Workable {
  work() { }
}
```

### **D - Dependency Inversion Principle**

```typescript
// ❌ INCORRECTO - Depende de implementación concreta
class UserService {
  private db = new PostgresDatabase();  // ❌ Acoplamiento
}

// ✅ CORRECTO - Depende de abstracción
interface IDatabase {
  query(sql: string): Promise<any>;
}

class UserService {
  constructor(private db: IDatabase) {}  // ✅ Inyección de dependencia
}
```

---

## 🎨 PATRONES DE DISEÑO

### **1. Repository Pattern**

```typescript
// Interface (Domain)
export interface IProductRepository {
  findById(id: string): Promise<Product | null>;
  findAll(): Promise<Product[]>;
  save(product: Product): Promise<Product>;
  delete(id: string): Promise<void>;
}

// Implementación (Infrastructure)
@Injectable()
export class ProductRepository implements IProductRepository {
  constructor(
    @InjectRepository(ProductEntity)
    private repo: Repository<ProductEntity>,
  ) {}

  async findById(id: string): Promise<Product | null> {
    const entity = await this.repo.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  private toDomain(entity: ProductEntity): Product {
    return new Product(entity.id, entity.name, entity.price);
  }
}
```

### **2. Strategy Pattern**

```typescript
// Estrategia para cálculo de merma
interface MermaStrategy {
  calculate(quantity: number): number;
}

class AlmondMermaStrategy implements MermaStrategy {
  calculate(quantity: number): number {
    return quantity * 0.02; // 2% merma
  }
}

class RaisinMermaStrategy implements MermaStrategy {
  calculate(quantity: number): number {
    return quantity * 0.05; // 5% merma
  }
}

class MermaCalculator {
  constructor(private strategy: MermaStrategy) {}
  
  calculate(quantity: number): number {
    return this.strategy.calculate(quantity);
  }
}
```

### **3. Factory Pattern**

```typescript
interface Lote {
  id: string;
  type: 'production' | 'test';
  createdAt: Date;
}

class LoteFactory {
  static create(type: 'production' | 'test'): Lote {
    const id = uuid();
    const createdAt = new Date();
    
    if (type === 'production') {
      return { id, type, createdAt };
    }
    
    return { id, type, createdAt };
  }
}
```

### **4. Observer Pattern (Event Bus)**

```typescript
// Event
export class UserLoggedInEvent {
  constructor(public readonly email: string) {}
}

// Publisher
@Injectable()
export class AuthService {
  constructor(private eventBus: EventBus) {}
  
  async login(email: string) {
    // ... lógica de login
    this.eventBus.publish(new UserLoggedInEvent(email));
  }
}

// Subscriber
@Injectable()
export class NotificationService {
  @OnEvent('user.logged_in')
  handleUserLoggedIn(event: UserLoggedInEvent) {
    console.log(`User ${event.email} logged in`);
  }
}
```

---

## 🛡️ PATRONES DE RESILIENCIA

### **1. Circuit Breaker**

```typescript
class CircuitBreaker {
  private failures = 0;
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';
  private readonly threshold = 5;
  private readonly timeout = 60000; // 1 min

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      throw new Error('Circuit breaker is OPEN');
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess() {
    this.failures = 0;
    this.state = 'CLOSED';
  }

  private onFailure() {
    this.failures++;
    if (this.failures >= this.threshold) {
      this.state = 'OPEN';
      setTimeout(() => {
        this.state = 'HALF_OPEN';
      }, this.timeout);
    }
  }
}
```

### **2. Retry con Backoff**

```typescript
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  delay = 1000,
): Promise<T> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, delay * Math.pow(2, i)));
    }
  }
  throw new Error('Max retries exceeded');
}
```

---

## 📦 INYECCIÓN DE DEPENDENCIAS (NestJS)

```typescript
// ✅ CORRECTO - DI con NestJS
@Injectable()
export class ProductService {
  constructor(
    private readonly productRepo: IProductRepository,
    private readonly logger: LoggerService,
    private readonly eventBus: EventBus,
  ) {}

  async createProduct(dto: CreateProductDto): Promise<Product> {
    const product = new Product(uuid(), dto.name, dto.price);
    const saved = await this.productRepo.save(product);
    this.eventBus.publish(new ProductCreatedEvent(saved.id));
    this.logger.log(`Product created: ${saved.id}`);
    return saved;
  }
}

// Module
@Module({
  providers: [
    ProductService,
    { provide: IProductRepository, useClass: ProductRepository },
    LoggerService,
    EventBus,
  ],
})
export class ProductModule {}
```

---

## 🚫 ANTI-PATRONES ARQUITECTÓNICOS

### **❌ God Object**
```typescript
// ❌ PROHIBIDO - Clase con demasiadas responsabilidades
class AppService {
  createUser() { }
  sendEmail() { }
  processPayment() { }
  generateReport() { }
  // ... 50 métodos más
}
```

### **❌ Anemic Domain Model**
```typescript
// ❌ PROHIBIDO - Entidad sin lógica
class Product {
  id: string;
  name: string;
  price: number;
}

// ✅ CORRECTO - Entidad con lógica de negocio
class Product {
  constructor(
    public readonly id: string,
    public readonly name: string,
    private price: number,
  ) {}

  calculateDiscount(percentage: number): number {
    return this.price * (1 - percentage / 100);
  }

  updatePrice(newPrice: number): void {
    if (newPrice <= 0) throw new Error('Invalid price');
    this.price = newPrice;
  }
}
```

### **❌ Layer Jumping**
```typescript
// ❌ PROHIBIDO - Controller accede directo a DB
@Controller('products')
export class ProductController {
  constructor(private db: Database) {}  // ❌ Salta Use Case
  
  @Get()
  async getAll() {
    return this.db.query('SELECT * FROM products');  // ❌ SQL en controller
  }
}

// ✅ CORRECTO - Controller → Use Case → Repository
@Controller('products')
export class ProductController {
  constructor(private useCase: GetProductsUseCase) {}
  
  @Get()
  async getAll() {
    return this.useCase.execute();
  }
}
```

---

## ✅ CHECKLIST ARQUITECTÓNICO

- [ ] ¿Sigue Clean Architecture (capas correctas)?
- [ ] ¿Respeta SOLID (5 principios)?
- [ ] ¿Usa inyección de dependencias?
- [ ] ¿Interfaces en lugar de clases concretas?
- [ ] ¿Funciones < 20 líneas?
- [ ] ¿Una responsabilidad por clase?
- [ ] ¿Patrones de resiliencia (Circuit Breaker)?
- [ ] ¿Sin God Objects ni Anemic Models?

---

**🟡 ARQUITECTURA LIMPIA Y ESCALABLE**

*Última actualización: 2026-03-25*  
*Aplicable a: Todos los agentes*  
*Prioridad: ALTA*
