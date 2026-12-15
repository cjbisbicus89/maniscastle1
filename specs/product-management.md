# 📦 SPEC MD - Product Management Module

## 🎯 Contract Definition

**Module Name:** product-management  
**Version:** 1.0.0  
**Status:** Ready for Implementation  

---

## 📋 Module Overview

**Description:** Gestión completa de productos para ERP Frutos Secos con validación de negocio, control de inventario y cálculos de merma.

**Business Context:** 
- Categorías: Dlc, FtS, Gll, Mn, Snk, Trn, Crl
- Control de stock mínimo y máximos  
- Cálculo automático de precios y merma
- Integración con ERPNext vía NestJS BFF

---

## 🔌 API Endpoints

### Products Controller
```typescript
POST   /api/products              // Create product
GET    /api/products              // List all products  
GET    /api/products/category/:category  // Filter by category
GET    /api/products/low-stock    // Low stock alerts
GET    /api/products/:id          // Get product by ID
GET    /api/products/code/:code   // Get product by code
PATCH  /api/products/:id/stock    // Update stock
DELETE /api/products/:id          // Delete product
```

### Inventory Controller  
```typescript
GET    /api/inventory/status       // Overall inventory status
POST   /api/inventory/movement     // Process movement
GET    /api/inventory/movements/:productId  // Product movements
POST   /api/inventory/merma/:productId     // Calculate waste
```

### Health Controller
```typescript
GET    /api/health                 // System health
GET    /api/health/database       // DB connection
GET    /api/health/nats           // Event bus
GET    /api/health/erpnext        // ERPNext API
```

---

## 📊 Data Models

### Product Entity
```typescript
interface Product {
  id: string;                    // UUID
  code: string;                  // ABC123 format
  name: string;                  // Product name
  category: ProductCategory;     // Enum: Dlc|FtS|Gll|Mn|Snk|Trn|Crl
  baseCost: number;              // 480-25000 pesos
  margin: number;                // 0.1-0.8 (10%-80%)
  currentStock: number;           // Current quantity
  minStock: number;              // Minimum stock level
  createdAt: Date;
  updatedAt: Date;
  
  // Business methods
  calculateSalePrice(): number;
  isLowStock(): boolean;
  getStockStatus(): 'normal'|'low'|'critical';
}
```

### Inventory Movement
```typescript
interface InventoryMovement {
  productId: string;
  quantity: number;
  type: 'in'|'out'|'adjustment';
  reason: string;
  timestamp: Date;
}
```

### Merma Calculation
```typescript
interface MermaCalculation {
  productId: string;
  expectedQuantity: number;
  actualQuantity: number;
  mermaQuantity: number;
  mermaPercentage: number;
  cost: number;
}
```

---

## 🔧 Business Rules

### Product Validation
- **Code format:** `[A-Z]{3}\d{3}` (ej: DLC001)
- **Name length:** 3-100 caracteres
- **Base cost:** 480-25000 pesos
- **Margin:** 10%-80% (0.1-0.8)
- **Unique codes:** No duplicados permitidos

### Stock Management
- **Low stock alert:** currentStock ≤ minStock
- **Critical stock:** currentStock ≤ minStock × 0.1
- **Negative stock:** Prohibido
- **Stock updates:** Emit eventos a NATS

### Pricing Logic
- **Sale price:** baseCost × (1 + margin)
- **Category strategies:** Diferentes márgenes por categoría
- **Cost validation:** Base cost ≥ 480

---

## ✅ Validation Rules

### Input Validation
```typescript
CreateProductDto {
  code: /^[A-Z]{3}\d{3}$/;
  name: minLength(3), maxLength(100);
  category: enum(ProductCategory);
  baseCost: min(480), max(25000);
  margin: min(0.1), max(0.8);
  initialStock?: min(0);
  minStock?: min(1);
}
```

### Business Validation
- **Code uniqueness:** Check existing products
- **Stock consistency:** Validate movements
- **Category limits:** Apply category-specific rules
- **Cost-benefit analysis:** Validate margin vs cost

---

## 🚨 Error Handling

### Standard Errors
```typescript
// Validation Errors
- 400: Invalid input format
- 409: Product code already exists

// Business Errors  
- 400: Insufficient stock
- 404: Product not found
- 422: Business rule violation

// System Errors
- 500: Database connection failed
- 503: External service unavailable
```

### Error Response Format
```typescript
interface ErrorResponse {
  statusCode: number;
  timestamp: string;
  path: string;
  method: string;
  message: string;
  details?: any;
}
```

---

## 🔄 Event Integration

### NATS Events
```typescript
// Product Events
'product.created'        → { product, timestamp }
'product.updated'        → { product, changes, timestamp }
'product.deleted'        → { productId, timestamp }
'product.stock_updated'  → { product, quantity, timestamp }
'product.low_stock'       → { product, stockStatus, timestamp }

// Inventory Events  
'inventory.movement_processed' → { movement, previousStock, newStock, timestamp }
'inventory.merma_calculated'   → { mermaData, timestamp }
'inventory.low_stock_alert'    → { product, stockStatus, timestamp }
```

### Event Bus Connection
- **NATS URL:** nats://erp-nats:4222
- **Reconnection:** Auto-reconnect enabled
- **Message format:** JSON
- **Compression:** Enabled for large payloads

---

## 🧪 Testing Requirements

### Unit Tests (70%)
- **Products Service:** CRUD operations, business logic
- **Inventory Service:** Movement processing, merma calculations
- **Validation:** DTO validation, business rules
- **Events:** Event emission and handling

### Integration Tests (20%)
- **Database:** Entity operations, transactions
- **NATS:** Event publishing and subscription
- **ERPNext:** API integration (mocked)
- **Controllers:** End-to-end request flow

### E2E Tests (10%)
- **Product Management:** Complete CRUD workflows
- **Inventory Operations:** Stock movements and alerts
- **Error Scenarios:** Validation and error handling
- **Performance:** Load testing for high-traffic endpoints

---

## 📋 Implementation Checklist

### Backend Implementation
- [ ] Product entity with TypeORM
- [ ] Products controller with validation
- [ ] Inventory service with business logic
- [ ] NATS event integration
- [ ] Health check endpoints
- [ ] Error handling middleware
- [ ] Swagger documentation

### Testing Implementation  
- [ ] Unit test suite (>80% coverage)
- [ ] Integration tests
- [ ] E2E test scenarios
- [ ] Performance tests
- [ ] Security validation

### Integration Requirements
- [ ] ERPNext API connection
- [ ] Database migrations
- [ ] Event bus configuration
- [ ] Monitoring and logging
- [ ] Security authentication

---

## 🔐 Security Considerations

### Authentication & Authorization
- **API Keys:** Between BFF and ERPNext
- **JWT Tokens:** For user sessions
- **Role-based access:** Admin, Inventory Manager, Operator
- **Input validation:** All endpoints validated

### Data Protection
- **Sensitive data:** Costs and margins encrypted
- **Audit trail:** All inventory movements logged
- **Rate limiting:** Prevent abuse
- **CORS configuration:** Restricted origins

---

## 📈 Performance Requirements

### Response Times
- **Product CRUD:** <200ms
- **Inventory operations:** <500ms  
- **Health checks:** <100ms
- **Event processing:** <50ms

### Scalability
- **Concurrent users:** 100+
- **Products:** 10,000+
- **Inventory movements:** 1,000+/hour
- **Event throughput:** 10,000+ events/hour

---

**Spec Status:** ✅ Ready for Implementation  
**Next Step:** Backend Specialist implementation  
**Validation:** Decision Agent audit required  
**Integration:** Integration Agent sync-check needed

---
*Generated by Spec Enforcer Agent*
*Validated against backend-best-practices.md*
*Compliant with clean-architecture.md*
