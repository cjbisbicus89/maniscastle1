# 🟠 DATABASE - TYPEORM + POSTGRESQL + BEST PRACTICES

**Prioridad:** ALTA  
**Aplicable a:** Backend Specialist, Database Design  
**Última actualización:** 2026-03-25

---

## 🎯 PRINCIPIOS FUNDAMENTALES

### **1. TIPADO ESTRICTO (TypeScript + TypeORM)**
### **2. NOMENCLATURA CONSISTENTE (snake_case en DB, camelCase en código)**
### **3. MIGRACIONES VERSIONADAS (NUNCA modificar migraciones ejecutadas)**
### **4. ÍNDICES ESTRATÉGICOS (Performance crítico)**
### **5. RELACIONES EXPLÍCITAS (FK con nombres descriptivos)**

---

## 📊 NOMENCLATURA DE TABLAS

### **Reglas Obligatorias:**

```sql
-- ✅ CORRECT - snake_case, plural, descriptive
CREATE TABLE sessions (...)
CREATE TABLE api_logs (...)
CREATE TABLE stock_movements (...)
CREATE TABLE price_history (...)

-- ❌ INCORRECT - camelCase, singular, abbreviated
CREATE TABLE Session (...)
CREATE TABLE apiLog (...)
CREATE TABLE stk_mov (...)
CREATE TABLE priceHist (...)
```

### **Prefijos para Referencias a ERPNext:**

```sql
-- ✅ CORRECT - Prefix erpnext_
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  erpnext_user_email VARCHAR(255) NOT NULL,
  erpnext_sid VARCHAR(500) NOT NULL,
  access_token VARCHAR(500) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_sessions_email ON sessions(erpnext_user_email);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

-- ❌ INCORRECT - No prefix
CREATE TABLE sessions (
  id UUID PRIMARY KEY,
  user_email VARCHAR(255),  -- ❌ Ambiguous
  sid VARCHAR(500),          -- ❌ Unknown source
);
```

### **Nomenclatura de Columnas:**

```sql
-- ✅ CORRECTO - snake_case, descriptivo
CREATE TABLE products (
  id UUID PRIMARY KEY,
  product_code VARCHAR(50) NOT NULL,
  product_name VARCHAR(255) NOT NULL,
  unit_price DECIMAL(10, 2) NOT NULL,
  stock_quantity INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP NULL  -- Soft delete
);

-- ❌ INCORRECTO - Inconsistente
CREATE TABLE products (
  ID UUID PRIMARY KEY,           -- ❌ Mayúsculas
  productCode VARCHAR(50),       -- ❌ camelCase
  name VARCHAR(255),             -- ❌ No descriptivo
  price DECIMAL(10, 2),          -- ❌ Ambiguo (unit_price vs total_price)
  qty INTEGER,                   -- ❌ Abreviado
  createdAt TIMESTAMP,           -- ❌ camelCase
);
```

---

## 🏗️ ENTIDADES TYPEORM

### **Estructura Estándar:**

```typescript
import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';

@Entity('sessions')  // ✅ Nombre de tabla explícito
@Index(['erpnext_user_email', 'expires_at'])  // ✅ Índice compuesto
export class SessionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'erpnext_user_email', type: 'varchar', length: 255 })
  @Index()  // ✅ Índice individual para búsquedas frecuentes
  erpnextUserEmail: string;

  @Column({ name: 'erpnext_sid', type: 'varchar', length: 500 })
  erpnextSid: string;

  @Column({ name: 'access_token', type: 'varchar', length: 500 })
  accessToken: string;

  @Column({ name: 'refresh_token', type: 'varchar', length: 500 })
  refreshToken: string;

  @Column({ name: 'expires_at', type: 'timestamp' })
  @Index()  // ✅ Índice para queries de expiración
  expiresAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })  // ✅ Soft delete
  deletedAt?: Date;
}
```

### **Tipado Estricto:**

```typescript
// ✅ CORRECTO - Tipos explícitos
@Column({ 
  name: 'unit_price', 
  type: 'decimal', 
  precision: 10, 
  scale: 2,
  nullable: false,
  default: 0,
})
unitPrice: number;

@Column({ 
  name: 'status', 
  type: 'enum', 
  enum: ['active', 'inactive', 'pending'],
  default: 'pending',
})
status: 'active' | 'inactive' | 'pending';

// ❌ INCORRECTO - Tipos implícitos
@Column()
price: number;  // ❌ No especifica precision/scale

@Column()
status: string;  // ❌ No usa enum
```

---

## 🔗 RELACIONES Y FOREIGN KEYS

### **Nomenclatura de FK:**

```sql
-- ✅ CORRECTO - fk_{tabla_origen}_{tabla_destino}_{columna}
ALTER TABLE order_items
ADD CONSTRAINT fk_order_items_orders_order_id
FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE;

-- ❌ INCORRECTO - Nombre genérico
ALTER TABLE order_items
ADD CONSTRAINT fk_1
FOREIGN KEY (order_id) REFERENCES orders(id);
```

### **Relaciones en TypeORM:**

```typescript
// ✅ CORRECTO - Relación explícita con nombre de FK
@Entity('order_items')
export class OrderItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId: string;

  @ManyToOne(() => OrderEntity, (order) => order.items, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ 
    name: 'order_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_order_items_orders_order_id',
  })
  order: OrderEntity;

  @Column({ name: 'product_code', type: 'varchar', length: 50 })
  productCode: string;

  @Column({ name: 'quantity', type: 'integer' })
  quantity: number;

  @Column({ name: 'unit_price', type: 'decimal', precision: 10, scale: 2 })
  unitPrice: number;
}

@Entity('orders')
export class OrderEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @OneToMany(() => OrderItemEntity, (item) => item.order, {
    cascade: true,  // ✅ Cascade para operaciones
  })
  items: OrderItemEntity[];

  @Column({ name: 'total_amount', type: 'decimal', precision: 10, scale: 2 })
  totalAmount: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
```

### **⚠️ IMPORTANTE - Referencias a ERPNext:**

```typescript
// ✅ CORRECTO - NO usar FK a ERPNext (está en otra DB)
@Entity('sessions')
export class SessionEntity {
  @Column({ name: 'erpnext_user_email', type: 'varchar', length: 255 })
  erpnextUserEmail: string;  // ✅ Solo referencia, sin FK
}

// ❌ INCORRECTO - FK a ERPNext
@Entity('sessions')
export class SessionEntity {
  @ManyToOne(() => ERPNextUserEntity)  // ❌ ERPNext está en otra DB
  user: ERPNextUserEntity;
}
```

---

## 📝 MIGRACIONES

### **Nomenclatura:**

```
{timestamp}-{DescriptionInPascalCase}.ts

Ejemplos:
1711324800000-CreateSessionsTable.ts
1711324900000-AddIndexToSessionsEmail.ts
1711325000000-AlterSessionsAddExpiresAt.ts
```

### **Estructura de Migración:**

```typescript
import { MigrationInterface, QueryRunner, Table, TableIndex, TableForeignKey } from 'typeorm';

export class CreateSessionsTable1711324800000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // ✅ Crear tabla con todos los campos
    await queryRunner.createTable(
      new Table({
        name: 'sessions',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            default: 'gen_random_uuid()',
          },
          {
            name: 'erpnext_user_email',
            type: 'varchar',
            length: '255',
            isNullable: false,
          },
          {
            name: 'erpnext_sid',
            type: 'varchar',
            length: '500',
            isNullable: false,
          },
          {
            name: 'access_token',
            type: 'varchar',
            length: '500',
            isNullable: false,
          },
          {
            name: 'refresh_token',
            type: 'varchar',
            length: '500',
            isNullable: false,
          },
          {
            name: 'expires_at',
            type: 'timestamp',
            isNullable: false,
          },
          {
            name: 'created_at',
            type: 'timestamp',
            default: 'NOW()',
          },
          {
            name: 'updated_at',
            type: 'timestamp',
            default: 'NOW()',
          },
          {
            name: 'deleted_at',
            type: 'timestamp',
            isNullable: true,
          },
        ],
      }),
      true,
    );

    // ✅ Crear índices
    await queryRunner.createIndex(
      'sessions',
      new TableIndex({
        name: 'idx_sessions_erpnext_user_email',
        columnNames: ['erpnext_user_email'],
      }),
    );

    await queryRunner.createIndex(
      'sessions',
      new TableIndex({
        name: 'idx_sessions_expires_at',
        columnNames: ['expires_at'],
      }),
    );

    // ✅ Índice compuesto para queries comunes
    await queryRunner.createIndex(
      'sessions',
      new TableIndex({
        name: 'idx_sessions_email_expires',
        columnNames: ['erpnext_user_email', 'expires_at'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // ✅ Rollback completo
    await queryRunner.dropTable('sessions', true);
  }
}
```

### **⚠️ REGLAS DE MIGRACIONES:**

1. **NUNCA modificar migraciones ejecutadas**
2. **SIEMPRE crear nueva migración para cambios**
3. **SIEMPRE implementar `down()` para rollback**
4. **SIEMPRE probar en desarrollo antes de producción**
5. **SIEMPRE usar transacciones implícitas (TypeORM las maneja)**

---

## 🚀 ÍNDICES Y PERFORMANCE

### **Estrategia de Índices:**

```typescript
// ✅ Índice en columnas de búsqueda frecuente
@Index()
@Column({ name: 'erpnext_user_email' })
erpnextUserEmail: string;

// ✅ Índice compuesto para queries complejas
@Index(['erpnext_user_email', 'expires_at'])
export class SessionEntity { }

// ✅ Índice único para constraints
@Index({ unique: true })
@Column({ name: 'access_token' })
accessToken: string;

// ✅ Índice parcial (PostgreSQL)
@Index('idx_active_sessions', { where: 'deleted_at IS NULL' })
export class SessionEntity { }
```

### **Queries Optimizadas:**

```typescript
// ✅ CORRECTO - Select específico con índice
const sessions = await this.sessionRepository.find({
  select: ['id', 'erpnextUserEmail', 'expiresAt'],  // ✅ Solo campos necesarios
  where: {
    erpnextUserEmail: email,  // ✅ Usa índice
    expiresAt: MoreThan(new Date()),  // ✅ Usa índice
  },
  take: 10,  // ✅ Limita resultados
});

// ❌ INCORRECTO - Select * sin límite
const sessions = await this.sessionRepository.find({
  where: { erpnextUserEmail: email },  // ❌ Sin límite, puede traer miles
});

// ✅ CORRECTO - Query con join optimizado
const orders = await this.orderRepository.find({
  relations: ['items'],  // ✅ Join explícito
  where: { status: 'pending' },
  order: { createdAt: 'DESC' },
  take: 20,
});

// ❌ INCORRECTO - N+1 queries
const orders = await this.orderRepository.find();
for (const order of orders) {
  const items = await this.orderItemRepository.find({ orderId: order.id });  // ❌ N+1
}
```

### **Query Builder para Queries Complejas:**

```typescript
// ✅ CORRECTO - Query Builder con tipado
const sessions = await this.sessionRepository
  .createQueryBuilder('session')
  .select(['session.id', 'session.erpnextUserEmail', 'session.expiresAt'])
  .where('session.erpnextUserEmail = :email', { email })
  .andWhere('session.expiresAt > :now', { now: new Date() })
  .andWhere('session.deletedAt IS NULL')
  .orderBy('session.createdAt', 'DESC')
  .limit(10)
  .getMany();

// ✅ CORRECTO - Agregaciones
const stats = await this.orderRepository
  .createQueryBuilder('order')
  .select('COUNT(*)', 'total')
  .addSelect('SUM(order.totalAmount)', 'totalRevenue')
  .where('order.status = :status', { status: 'completed' })
  .getRawOne();
```

---

## 🔒 CONSTRAINTS Y VALIDACIONES

### **Constraints en Migración:**

```typescript
await queryRunner.createTable(
  new Table({
    name: 'products',
    columns: [
      {
        name: 'id',
        type: 'uuid',
        isPrimary: true,
        default: 'gen_random_uuid()',
      },
      {
        name: 'product_code',
        type: 'varchar',
        length: '50',
        isNullable: false,
        isUnique: true,  // ✅ Constraint único
      },
      {
        name: 'unit_price',
        type: 'decimal',
        precision: 10,
        scale: 2,
        isNullable: false,
        check: 'unit_price > 0',  // ✅ Check constraint
      },
      {
        name: 'stock_quantity',
        type: 'integer',
        isNullable: false,
        default: 0,
        check: 'stock_quantity >= 0',  // ✅ Check constraint
      },
    ],
  }),
  true,
);
```

### **Validaciones en Entidad:**

```typescript
import { Min, Max, IsPositive, IsEmail, Length } from 'class-validator';

@Entity('products')
export class ProductEntity {
  @Column({ name: 'product_code', type: 'varchar', length: 50, unique: true })
  @Length(3, 50)
  productCode: string;

  @Column({ name: 'unit_price', type: 'decimal', precision: 10, scale: 2 })
  @IsPositive()
  unitPrice: number;

  @Column({ name: 'stock_quantity', type: 'integer', default: 0 })
  @Min(0)
  stockQuantity: number;

  @Column({ name: 'discount_percentage', type: 'decimal', precision: 5, scale: 2, default: 0 })
  @Min(0)
  @Max(100)
  discountPercentage: number;
}
```

---

## 🗑️ SOFT DELETE

### **Implementación:**

```typescript
@Entity('products')
export class ProductEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'product_code' })
  productCode: string;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt?: Date;  // ✅ Soft delete automático
}

// Uso
await this.productRepository.softDelete(id);  // ✅ Marca como eliminado
await this.productRepository.restore(id);     // ✅ Restaura

// Queries automáticamente excluyen soft-deleted
const products = await this.productRepository.find();  // ✅ Solo activos

// Incluir soft-deleted explícitamente
const allProducts = await this.productRepository.find({
  withDeleted: true,  // ✅ Incluye eliminados
});
```

---

## 📊 TRANSACCIONES

### **Transaction Manager:**

```typescript
// ✅ CORRECTO - Transacción con rollback automático
async createOrderWithItems(orderDto: CreateOrderDto): Promise<OrderEntity> {
  return await this.dataSource.transaction(async (manager) => {
    // Crear orden
    const order = manager.create(OrderEntity, {
      totalAmount: orderDto.totalAmount,
    });
    await manager.save(order);

    // Crear items
    const items = orderDto.items.map((itemDto) =>
      manager.create(OrderItemEntity, {
        orderId: order.id,
        productCode: itemDto.productCode,
        quantity: itemDto.quantity,
        unitPrice: itemDto.unitPrice,
      }),
    );
    await manager.save(items);

    // Si algo falla, rollback automático
    return order;
  });
}

// ❌ INCORRECTO - Sin transacción
async createOrderWithItems(orderDto: CreateOrderDto): Promise<OrderEntity> {
  const order = await this.orderRepository.save({ totalAmount: orderDto.totalAmount });
  
  // ❌ Si falla aquí, la orden queda sin items
  const items = await this.orderItemRepository.save(orderDto.items);
  
  return order;
}
```

---

## 🚫 ANTI-PATRONES DATABASE

### **1. N+1 Queries**

```typescript
// ❌ PROHIBIDO
const orders = await this.orderRepository.find();
for (const order of orders) {
  order.items = await this.orderItemRepository.find({ orderId: order.id });
}

// ✅ CORRECTO
const orders = await this.orderRepository.find({
  relations: ['items'],
});
```

### **2. Select * sin límite**

```typescript
// ❌ PROHIBIDO
const products = await this.productRepository.find();

// ✅ CORRECTO
const products = await this.productRepository.find({
  select: ['id', 'productCode', 'unitPrice'],
  take: 100,
});
```

### **3. Queries en loops**

```typescript
// ❌ PROHIBIDO
for (const productCode of productCodes) {
  const product = await this.productRepository.findOne({ where: { productCode } });
}

// ✅ CORRECTO
const products = await this.productRepository.find({
  where: { productCode: In(productCodes) },
});
```

### **4. Sin índices en columnas de búsqueda**

```typescript
// ❌ PROHIBIDO
@Column({ name: 'email' })
email: string;  // ❌ Sin índice, búsquedas lentas

// ✅ CORRECTO
@Index()
@Column({ name: 'email' })
email: string;  // ✅ Con índice
```

---

## ✅ CHECKLIST DE DATABASE

### **Antes de crear entidad:**
- [ ] Nombre de tabla en snake_case plural
- [ ] Columnas en snake_case descriptivas
- [ ] Tipos explícitos (precision, scale, length)
- [ ] Índices en columnas de búsqueda
- [ ] Constraints (unique, check, not null)
- [ ] Soft delete si aplica
- [ ] Timestamps (created_at, updated_at)

### **Antes de crear migración:**
- [ ] Nombre descriptivo en PascalCase
- [ ] Implementa up() y down()
- [ ] Crea índices necesarios
- [ ] Nombra FK descriptivamente
- [ ] Probada en desarrollo

### **Antes de hacer query:**
- [ ] Select específico (no *)
- [ ] Usa índices existentes
- [ ] Limita resultados (take/limit)
- [ ] Evita N+1 queries
- [ ] Usa transacciones si modifica múltiples tablas

---

## 📚 EJEMPLO COMPLETO

### **Entidad:**

```typescript
@Entity('stock_movements')
@Index(['item_code', 'warehouse', 'movement_date'])
export class StockMovementEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'item_code', type: 'varchar', length: 50 })
  @Index()
  itemCode: string;

  @Column({ name: 'warehouse', type: 'varchar', length: 100 })
  @Index()
  warehouse: string;

  @Column({ 
    name: 'movement_type', 
    type: 'enum', 
    enum: ['IN', 'OUT', 'ADJUSTMENT', 'WASTE'],
  })
  movementType: 'IN' | 'OUT' | 'ADJUSTMENT' | 'WASTE';

  @Column({ name: 'quantity', type: 'decimal', precision: 10, scale: 3 })
  @IsPositive()
  quantity: number;

  @Column({ name: 'reason', type: 'text' })
  @Length(10, 500)
  reason: string;

  @Column({ name: 'movement_date', type: 'timestamp', default: () => 'NOW()' })
  @Index()
  movementDate: Date;

  @Column({ name: 'created_by', type: 'varchar', length: 255 })
  createdBy: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt?: Date;
}
```

### **Migración:**

```typescript
export class CreateStockMovementsTable1711325000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'stock_movements',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
          { name: 'item_code', type: 'varchar', length: '50', isNullable: false },
          { name: 'warehouse', type: 'varchar', length: '100', isNullable: false },
          { name: 'movement_type', type: 'enum', enum: ['IN', 'OUT', 'ADJUSTMENT', 'WASTE'], isNullable: false },
          { name: 'quantity', type: 'decimal', precision: 10, scale: 3, isNullable: false },
          { name: 'reason', type: 'text', isNullable: false },
          { name: 'movement_date', type: 'timestamp', default: 'NOW()' },
          { name: 'created_by', type: 'varchar', length: '255', isNullable: false },
          { name: 'created_at', type: 'timestamp', default: 'NOW()' },
          { name: 'updated_at', type: 'timestamp', default: 'NOW()' },
          { name: 'deleted_at', type: 'timestamp', isNullable: true },
        ],
      }),
      true,
    );

    await queryRunner.createIndex('stock_movements', new TableIndex({
      name: 'idx_stock_movements_item_code',
      columnNames: ['item_code'],
    }));

    await queryRunner.createIndex('stock_movements', new TableIndex({
      name: 'idx_stock_movements_warehouse',
      columnNames: ['warehouse'],
    }));

    await queryRunner.createIndex('stock_movements', new TableIndex({
      name: 'idx_stock_movements_movement_date',
      columnNames: ['movement_date'],
    }));

    await queryRunner.createIndex('stock_movements', new TableIndex({
      name: 'idx_stock_movements_composite',
      columnNames: ['item_code', 'warehouse', 'movement_date'],
    }));
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('stock_movements', true);
  }
}
```

---

**🟠 DATABASE CON TIPADO ESTRICTO Y ARQUITECTURA SENIOR**

*Última actualización: 2026-03-25*  
*Aplicable a: Backend Specialist, Database Design*  
*Prioridad: ALTA*
