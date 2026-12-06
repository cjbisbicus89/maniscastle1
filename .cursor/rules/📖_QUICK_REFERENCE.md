# 📖 QUICK REFERENCE - CHEATSHEET

**Última actualización:** 2026-03-25

---

## 🎯 DIAGRAMA DE VERDAD (MEMORIZAR)

```
Specs → Orchestrator → Agents → NestJS BFF → ERPNext/DB → Event Bus → Reactive Agents
```

**Regla de oro:** TODO pasa por NestJS BFF. NUNCA saltarlo.

---

## 🔴 REGLAS CRÍTICAS

### **ERPNext es fuente de verdad para:**
- ✅ Users, Items, Stock, Customers, Suppliers
- ❌ NUNCA duplicar en PostgreSQL

### **PostgreSQL solo para:**
- ✅ Cache temporal (TTL < 15 min)
- ✅ Logs del BFF
- ✅ Datos específicos del BFF

### **Nomenclatura:**
```sql
erpnext_user_email VARCHAR(255)  -- Referencia a ERPNext
erpnext_item_code VARCHAR(255)
```

---

## 🟢 FRONTEND

### **Responsive (Mobile First):**
```tsx
<div className="
  w-full px-4           // Mobile
  sm:w-auto sm:px-6     // Tablet
  lg:w-1/2 lg:px-8      // Desktop
">
```

### **Accesibilidad:**
```tsx
<button
  aria-label="Cerrar"
  aria-pressed={isOpen}
  tabIndex={0}
>
```

### **Performance:**
```tsx
// Lazy load
const Chart = dynamic(() => import('@/components/Chart'));

// Virtualización (listas > 100 items)
import { useVirtualizer } from '@tanstack/react-virtual';

// Memoización
const value = useMemo(() => expensiveCalc(), [deps]);
```

---

## 🟡 ARQUITECTURA

### **SOLID:**
- **S:** Una responsabilidad por clase
- **O:** Abierto a extensión, cerrado a modificación
- **L:** Subclases sustituibles
- **I:** Interfaces segregadas
- **D:** Dependencias de abstracciones

### **Clean Architecture:**
```
Presentation → Application → Domain → Infrastructure
```

### **Patrones:**
- **Repository:** Acceso a datos
- **Strategy:** Algoritmos intercambiables
- **Factory:** Creación de objetos
- **Observer:** Event Bus

---

## 🟢 AGENTES

### **Flujo:**
```
SPEC → Planner → Implementers → Verifier → Gatekeeper
```

### **Responsabilidades:**
- **Orchestrator:** Coordina agentes
- **Spec Enforcer:** Crea SPEC.md
- **Memory Agent:** Actualiza contexto
- **Backend/Frontend Specialists:** Implementan
- **Verifier:** Valida calidad
- **Security Agent:** Valida seguridad

---

## 🔵 QUALITY

### **Métricas:**
- Score overall > 85%
- Tests > 80% cobertura
- Funciones < 20 líneas
- No anti-patrones

### **Bloqueos:**
- ❌ Credenciales hardcodeadas
- ❌ God Object
- ❌ Layer Jumping
- ❌ Tests < 80%

---

## 🟣 DOMAIN

### **Merma por categoría:**
- Almonds: 2%
- Raisins: 5%
- Walnuts: 3%

### **Validación:**
```typescript
const ProductSchema = z.object({
  code: z.string().min(3),
  price: z.number().positive(),
});
```

---

## � DATABASE

### **Nomenclatura:**
```sql
-- Tablas: snake_case, plural
CREATE TABLE sessions (...)
CREATE TABLE stock_movements (...)

-- Columnas: snake_case, descriptivo
erpnext_user_email VARCHAR(255)
created_at TIMESTAMP
```

### **Entidad TypeORM:**
```typescript
@Entity('sessions')
@Index(['erpnext_user_email', 'expires_at'])
export class SessionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'erpnext_user_email', type: 'varchar', length: 255 })
  @Index()
  erpnextUserEmail: string;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;  // Soft delete
}
```

### **Performance:**
```typescript
// ✅ Select específico + límite
const sessions = await repo.find({
  select: ['id', 'email'],
  take: 10,
});

// ✅ Evitar N+1
const orders = await repo.find({
  relations: ['items'],
});
```

---

## �🚀 COMANDOS FRECUENTES

### **Frontend:**
```bash
npm run dev          # Desarrollo
npm run build        # Build producción
npm run lint         # Linting
npm run type-check   # TypeScript
```

### **Backend:**
```bash
npm run start:dev    # Desarrollo
npm run test         # Tests
npm run test:cov     # Cobertura
npm run migration:run # Migraciones
```

### **Docker:**
```bash
docker-compose up -d          # Iniciar
docker-compose down           # Detener
docker-compose restart frontend # Reiniciar
docker logs erp-frontend      # Ver logs
```

---

## ✅ CHECKLIST RÁPIDO

### **Antes de commit:**
- [ ] Linting sin errores
- [ ] TypeScript compilando
- [ ] Tests pasando
- [ ] No hay anti-patrones
- [ ] SOLID respetado

### **Antes de crear tabla:**
- [ ] ¿Existe en ERPNext?
- [ ] ¿Es cache temporal?
- [ ] ¿Tiene TTL < 15 min?
- [ ] ¿Usa prefijo erpnext_?

### **Antes de crear componente:**
- [ ] ¿Es responsive?
- [ ] ¿Tiene accesibilidad?
- [ ] ¿Está tipado?
- [ ] ¿Usa Tailwind?
- [ ] ¿Maneja loading/error?

---

## 🔗 URLS IMPORTANTES

- Frontend: http://localhost:3001
- Backend BFF: http://localhost:3000
- ERPNext: http://localhost:8000
- NATS: http://localhost:8222

---

## 📚 ARCHIVOS CLAVE

- `🔴_CRITICAL.md` - Reglas inmutables
- `🟢_FRONTEND.md` - Responsive + Accesibilidad
- `🟡_ARCHITECTURE.md` - Clean + SOLID
- `🟢_AGENTS.md` - 13 agentes
- `🔵_QUALITY.md` - Anti-patterns + Metrics
- `�_DATABASE.md` - TypeORM + PostgreSQL + Tipado
- `�🟣_DOMAIN.md` - Reglas de negocio

---

**📖 REFERENCIA RÁPIDA PARA DESARROLLO DIARIO**

*Última actualización: 2026-03-25*
