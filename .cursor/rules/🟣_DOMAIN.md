# 🟣 DOMAIN - REGLAS DE NEGOCIO (INVENTORY + PRICING + VALIDATION)

**Prioridad:** MEDIA  
**Aplicable a:** Backend Specialist, Domain Logic  
**Última actualización:** 2026-03-25

---

## 📦 INVENTORY - GESTIÓN DE INVENTARIO

### **Reglas de Negocio:**

1. **Stock no puede ser negativo**
2. **Merma varía por categoría de producto**
3. **Alertas cuando stock < stock_mínimo**
4. **Movimientos deben tener trazabilidad**

### **Cálculo de Merma:**

```typescript
// Strategy Pattern for waste calculation by category
interface WasteStrategy {
  calculate(quantity: number): number;
  getPercentage(): number;
}

export class AlmondWasteStrategy implements WasteStrategy {
  private readonly wastePercentage = 0.02; // 2% waste

  calculate(quantity: number): number {
    if (quantity < 0) {
      throw new Error('Quantity cannot be negative');
    }
    return quantity * this.wastePercentage;
  }

  getPercentage(): number {
    return this.wastePercentage * 100;
  }
}

export class RaisinWasteStrategy implements WasteStrategy {
  private readonly wastePercentage = 0.05; // 5% waste

  calculate(quantity: number): number {
    if (quantity < 0) {
      throw new Error('Quantity cannot be negative');
    }
    return quantity * this.wastePercentage;
  }

  getPercentage(): number {
    return this.wastePercentage * 100;
  }
}

export class WalnutWasteStrategy implements WasteStrategy {
  private readonly wastePercentage = 0.03; // 3% waste

  calculate(quantity: number): number {
    if (quantity < 0) {
      throw new Error('Quantity cannot be negative');
    }
    return quantity * this.wastePercentage;
  }

  getPercentage(): number {
    return this.wastePercentage * 100;
  }
}

// Factory para seleccionar estrategia
class MermaStrategyFactory {
  static create(category: string): MermaStrategy {
    switch (category) {
      case 'almonds': return new AlmondMermaStrategy();
      case 'raisins': return new RaisinMermaStrategy();
      case 'walnuts': return new WalnutMermaStrategy();
      default: throw new Error('Unknown category');
    }
  }
}
```

### **Movimientos de Stock:**

```typescript
enum MovementType {
  ENTRADA = 'ENTRADA',
  SALIDA = 'SALIDA',
  AJUSTE = 'AJUSTE',
  MERMA = 'MERMA',
}

class StockMovement {
  constructor(
    public readonly id: string,
    public readonly itemCode: string,
    public readonly warehouse: string,
    public readonly type: MovementType,
    public readonly quantity: number,
    public readonly reason: string,
    public readonly createdBy: string,
    public readonly createdAt: Date,
  ) {
    if (quantity <= 0) {
      throw new Error('Quantity must be positive');
    }
  }
}
```

### **Alertas de Stock:**

```typescript
class StockAlert {
  static check(item: Item, currentStock: number): Alert | null {
    if (currentStock < item.stockMinimo) {
      return {
        level: 'CRITICAL',
        message: `Stock bajo: ${item.name} (${currentStock}/${item.stockMinimo})`,
        itemCode: item.code,
      };
    }
    
    if (currentStock < item.stockMinimo * 1.5) {
      return {
        level: 'WARNING',
        message: `Stock próximo al mínimo: ${item.name}`,
        itemCode: item.code,
      };
    }
    
    return null;
  }
}
```

---

## 💰 PRICING - GESTIÓN DE PRECIOS

### **Reglas de Negocio:**

1. **Precio no puede ser negativo o cero**
2. **Descuentos máximos por categoría**
3. **Precios especiales por cliente**
4. **Historial de cambios de precio**

### **Cálculo de Precios:**

```typescript
class PriceCalculator {
  constructor(
    private basePrice: number,
    private category: string,
  ) {}

  calculateWithDiscount(discountPercentage: number): number {
    const maxDiscount = this.getMaxDiscount(this.category);
    
    if (discountPercentage > maxDiscount) {
      throw new Error(`Discount exceeds maximum for ${this.category}`);
    }
    
    return this.basePrice * (1 - discountPercentage / 100);
  }

  private getMaxDiscount(category: string): number {
    const maxDiscounts: Record<string, number> = {
      'almonds': 15,
      'raisins': 20,
      'walnuts': 10,
      'seeds': 25,
    };
    
    return maxDiscounts[category] || 10;
  }
}
```

### **Precios Especiales:**

```typescript
class SpecialPrice {
  constructor(
    public readonly itemCode: string,
    public readonly customerCode: string,
    public readonly price: number,
    public readonly validFrom: Date,
    public readonly validTo: Date,
  ) {
    if (price <= 0) {
      throw new Error('Price must be positive');
    }
    
    if (validFrom >= validTo) {
      throw new Error('Invalid date range');
    }
  }

  isValid(date: Date = new Date()): boolean {
    return date >= this.validFrom && date <= this.validTo;
  }
}
```

---

## ✅ VALIDATION - VALIDACIONES DE NEGOCIO

### **Validación de Productos:**

```typescript
import { z } from 'zod';

// Product validation schema
export const ProductSchema = z.object({
  code: z.string()
    .min(3, 'Code must be at least 3 characters')
    .max(20, 'Code must not exceed 20 characters')
    .regex(/^[A-Z0-9-]+$/, 'Code must contain only uppercase letters, numbers and hyphens'),
  name: z.string()
    .min(3, 'Name must be at least 3 characters')
    .max(100, 'Name must not exceed 100 characters'),
  category: z.enum(['almonds', 'raisins', 'walnuts', 'seeds', 'dried-fruits'], {
    errorMap: () => ({ message: 'Invalid category' })
  }),
  price: z.number()
    .positive('Price must be positive')
    .max(999999.99, 'Price exceeds maximum value'),
  stockMinimo: z.number()
    .int('Stock minimum must be an integer')
    .min(0, 'Stock minimum cannot be negative'),
  unit: z.enum(['kg', 'g', 'lb', 'oz'], {
    errorMap: () => ({ message: 'Invalid unit' })
  }),
});

export type Product = z.infer<typeof ProductSchema>;

// Runtime validation with error handling
export function validateProduct(data: unknown): Product {
  try {
    return ProductSchema.parse(data);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const messages = error.errors.map(e => `${e.path.join('.')}: ${e.message}`);
      throw new Error(`Validation failed: ${messages.join(', ')}`);
    }
    throw error;
  }
}
```

### **Validación de Movimientos:**

```typescript
const StockMovementSchema = z.object({
  itemCode: z.string().min(3),
  warehouse: z.string().min(3),
  type: z.enum(['ENTRADA', 'SALIDA', 'AJUSTE', 'MERMA']),
  quantity: z.number().positive(),
  reason: z.string().min(10).max(500),
});

type StockMovementDto = z.infer<typeof StockMovementSchema>;
```

### **Validación de Precios:**

```typescript
const PriceSchema = z.object({
  itemCode: z.string(),
  price: z.number().positive(),
  currency: z.enum(['USD', 'EUR', 'MXN']),
  validFrom: z.date(),
  validTo: z.date(),
}).refine(
  (data) => data.validFrom < data.validTo,
  { message: 'validFrom must be before validTo' }
);
```

---

## 🔄 REGLAS DE SINCRONIZACIÓN CON ERPNEXT

### **Entidades que vienen de ERPNext:**
- ✅ Items (productos)
- ✅ Warehouses (almacenes)
- ✅ Stock Ledger Entry (movimientos)
- ✅ Item Price (precios)

### **Entidades propias del BFF:**
- ✅ Stock alerts (cache temporal)
- ✅ Price history (logs)
- ✅ Movement logs (auditoría)

### **Flujo de datos:**

```typescript
// ✅ CORRECTO - Obtener de ERPNext
const items = await erpnextClient.getItems({ category: 'almonds' });

// ✅ CORRECTO - Cache temporal de alertas
await cache.set('stock-alerts', alerts, { ttl: 900 }); // 15 min

// ❌ INCORRECTO - Crear item propio
await db.items.create({ code: 'ALM001', name: 'Almonds' });
```

---

## 📊 MÉTRICAS DE NEGOCIO

### **KPIs de Inventario:**
- Stock total por categoría
- Rotación de inventario
- Merma promedio mensual
- Alertas activas

### **KPIs de Pricing:**
- Precio promedio por categoría
- Descuentos aplicados
- Margen de ganancia
- Precios especiales activos

---

## ✅ CHECKLIST DE DOMINIO

Antes de implementar lógica de negocio:

- [ ] ¿La entidad existe en ERPNext?
- [ ] ¿Las reglas de negocio están en el Domain Layer?
- [ ] ¿Hay validación con Zod?
- [ ] ¿Los cálculos usan Strategy Pattern?
- [ ] ¿Hay trazabilidad de cambios?
- [ ] ¿Las alertas se generan automáticamente?

---

**🟣 LÓGICA DE NEGOCIO CLARA Y VALIDADA**

*Última actualización: 2026-03-25*  
*Aplicable a: Backend Specialist, Domain Logic*  
*Prioridad: MEDIA*
