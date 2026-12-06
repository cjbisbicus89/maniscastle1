# 🟢 FRONTEND - NEXT.JS + REACT + RESPONSIVE

**Prioridad:** ALTA  
**Aplicable a:** Frontend Specialist  
**Última actualización:** 2026-03-25

---

## 🎯 PRINCIPIOS FUNDAMENTALES

### **1. RESPONSIVE FIRST (Mobile → Desktop)**
### **2. ACCESIBILIDAD WCAG 2.1 AA**
### **3. PERFORMANCE (LCP < 2.5s, FID < 100ms, CLS < 0.1)**
### **4. TIPADO ESTRICTO (TypeScript + Zod)**

---

## 📱 RESPONSIVE DESIGN

### **Breakpoints Obligatorios:**

```typescript
// tailwind.config.ts
export default {
  theme: {
    screens: {
      'xs': '320px',   // Mobile pequeño
      'sm': '640px',   // Mobile
      'md': '768px',   // Tablet
      'lg': '1024px',  // Desktop
      'xl': '1280px',  // Desktop grande
      '2xl': '1536px', // Desktop XL
    },
  },
};
```

### **Mobile First Approach:**

```tsx
// ✅ CORRECT - Mobile first
interface ResponsiveContainerProps {
  children: React.ReactNode;
  className?: string;
}

export const ResponsiveContainer: React.FC<ResponsiveContainerProps> = ({ children, className }) => (
  <div className={cn(
    "w-full px-4",           // Mobile: full width, padding 4
    "sm:w-auto sm:px-6",     // Tablet: auto width, padding 6
    "lg:w-1/2 lg:px-8",      // Desktop: half width, padding 8
    className
  )}>
    <h1 className="
      text-2xl            // Mobile: 24px
      sm:text-3xl         // Tablet: 30px
      lg:text-4xl         // Desktop: 36px
      font-bold
    ">
      {children}
    </h1>
  </div>
);

// ❌ INCORRECT - Desktop first
<div className="w-1/2 px-8 sm:w-full sm:px-4">
  {/* Wrong approach */}
</div>
```

### **Componentes Responsive:**

```tsx
// ✅ Responsive Grid Layout
interface Item {
  id: string;
  name: string;
  price: number;
}

interface GridLayoutProps {
  items: Item[];
}

export const GridLayout: React.FC<GridLayoutProps> = ({ items }) => (
  <div className="
    grid 
    grid-cols-1          // Mobile: 1 column
    sm:grid-cols-2       // Tablet: 2 columns
    lg:grid-cols-3       // Desktop: 3 columns
    gap-4 sm:gap-6 lg:gap-8
  ">
    {items.map(item => <Card key={item.id} {...item} />)}
  </div>
);

// ✅ Responsive Navigation
export const Navigation: React.FC = () => (
  <nav 
    className="
      flex flex-col        // Mobile: vertical
      sm:flex-row          // Tablet+: horizontal
      items-center
      gap-4 sm:gap-6
    "
    role="navigation"
    aria-label="Main navigation"
  >
    <Link href="/">Home</Link>
    <Link href="/products">Products</Link>
  </nav>
);
```

---

## ♿ ACCESIBILIDAD (WCAG 2.1 AA)

### **Reglas Obligatorias:**

```tsx
// ✅ ARIA labels and roles
interface CloseButtonProps {
  isOpen: boolean;
  onClose: () => void;
  ariaLabel?: string;
}

export const CloseButton: React.FC<CloseButtonProps> = ({ 
  isOpen, 
  onClose,
  ariaLabel = "Close modal"
}) => (
  <button
    type="button"
    aria-label={ariaLabel}
    aria-pressed={isOpen}
    onClick={onClose}
    className="focus:outline-none focus:ring-2 focus:ring-blue-500"
  >
    <XIcon aria-hidden="true" />
  </button>
);

// ✅ Contraste de colores (mínimo 4.5:1)
<p className="text-gray-900 bg-white">  // ✅ Contraste 21:1
  Texto legible
</p>

// ❌ INCORRECTO - Bajo contraste
<p className="text-gray-400 bg-gray-300">  // ❌ Contraste 2:1
  Texto ilegible
</p>

// ✅ Navegación por teclado
<div
  tabIndex={0}
  onKeyDown={(e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      handleClick();
    }
  }}
  role="button"
>
  Elemento clickeable
</div>

// ✅ Alt text en imágenes
<img 
  src="/product.jpg" 
  alt="Almendras tostadas sin sal, 500g"  // ✅ Descriptivo
/>

// ❌ INCORRECTO
<img src="/product.jpg" alt="imagen" />  // ❌ No descriptivo
```

### **Focus Visible:**

```tsx
// ✅ Focus visible para navegación por teclado
<button className="
  focus:outline-none 
  focus:ring-2 
  focus:ring-blue-500 
  focus:ring-offset-2
">
  Botón accesible
</button>
```

---

## ⚡ PERFORMANCE

### **1. Code Splitting y Lazy Loading:**

```tsx
// ✅ Lazy load de componentes pesados
import dynamic from 'next/dynamic';

const HeavyChart = dynamic(() => import('@/components/HeavyChart'), {
  loading: () => <Skeleton className="h-64 w-full" />,
  ssr: false, // No renderizar en servidor si no es necesario
});

// ✅ Lazy load de rutas
const DashboardPage = dynamic(() => import('@/app/dashboard/page'));
```

### **2. Optimización de Imágenes:**

```tsx
// ✅ Next.js Image con optimización automática
import Image from 'next/image';

<Image
  src="/products/almonds.jpg"
  alt="Almendras tostadas"
  width={400}
  height={300}
  quality={85}
  priority={false}  // true solo para LCP
  placeholder="blur"
  blurDataURL="data:image/..."
/>

// ❌ INCORRECTO - img nativa
<img src="/products/almonds.jpg" alt="Almendras" />
```

### **3. Virtualización de Listas:**

```tsx
// ✅ Virtualización para listas largas (> 100 items)
import { useVirtualizer } from '@tanstack/react-virtual';

export function ProductList({ products }: { products: Product[] }) {
  const parentRef = useRef<HTMLDivElement>(null);
  
  const virtualizer = useVirtualizer({
    count: products.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 80, // Altura estimada de cada item
  });

  return (
    <div ref={parentRef} className="h-screen overflow-auto">
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          position: 'relative',
        }}
      >
        {virtualizer.getVirtualItems().map((virtualItem) => (
          <div
            key={virtualItem.key}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: `${virtualItem.size}px`,
              transform: `translateY(${virtualItem.start}px)`,
            }}
          >
            <ProductCard product={products[virtualItem.index]} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ❌ INCORRECTO - Renderizar todo
{products.map(p => <ProductCard key={p.id} product={p} />)}
```

### **4. Memoización:**

```tsx
// ✅ useMemo para cálculos costosos
const expensiveValue = useMemo(() => {
  return products.reduce((sum, p) => sum + p.price * p.quantity, 0);
}, [products]);

// ✅ useCallback para funciones en props
const handleClick = useCallback((id: string) => {
  updateProduct(id);
}, [updateProduct]);

// ✅ React.memo para componentes puros
export const ProductCard = React.memo(({ product }: Props) => {
  return <div>{product.name}</div>;
});
```

---

## 🎨 COMPONENTES UI (SHADCN/UI)

### **Estructura de Componentes:**

```tsx
// ✅ Componente atómico y reutilizable
interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ 
    variant = 'primary', 
    size = 'md', 
    disabled = false,
    loading = false,
    fullWidth = false,
    onClick, 
    children,
    className,
  }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          // Base
          'inline-flex items-center justify-center rounded-md font-medium transition-colors',
          'focus:outline-none focus:ring-2 focus:ring-offset-2',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          
          // Variants
          variant === 'primary' && 'bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500',
          variant === 'secondary' && 'bg-gray-200 text-gray-900 hover:bg-gray-300 focus:ring-gray-500',
          variant === 'danger' && 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500',
          variant === 'ghost' && 'hover:bg-gray-100 focus:ring-gray-500',
          
          // Sizes
          size === 'sm' && 'px-3 py-1.5 text-sm',
          size === 'md' && 'px-4 py-2 text-base',
          size === 'lg' && 'px-6 py-3 text-lg',
          
          // Full width
          fullWidth && 'w-full',
          
          className
        )}
        disabled={disabled || loading}
        onClick={onClick}
      >
        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
```

---

## 📊 ESTADO Y DATA FETCHING

### **TanStack Query (React Query):**

```tsx
// ✅ Fetching con React Query
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export function useProducts() {
  const queryClient = useQueryClient();

  // GET
  const { data: products, isLoading, error } = useQuery({
    queryKey: ['products'],
    queryFn: async () => {
      const res = await fetch('http://localhost:3000/api/products');
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutos
    gcTime: 10 * 60 * 1000,   // 10 minutos
  });

  // POST/PUT/DELETE
  const createProduct = useMutation({
    mutationFn: async (product: CreateProductDto) => {
      const res = await fetch('http://localhost:3000/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });

  return { products, isLoading, error, createProduct };
}
```

### **Formularios con React Hook Form + Zod:**

```tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

// Schema Zod
const productSchema = z.object({
  name: z.string().min(3, 'Mínimo 3 caracteres'),
  price: z.number().positive('Debe ser positivo'),
  stock: z.number().int().min(0, 'No puede ser negativo'),
  category: z.enum(['nuts', 'dried-fruits', 'seeds']),
});

type ProductFormData = z.infer<typeof productSchema>;

export function ProductForm() {
  const { register, handleSubmit, formState: { errors } } = useForm<ProductFormData>({
    resolver: zodResolver(productSchema),
  });

  const onSubmit = (data: ProductFormData) => {
    console.log(data); // Datos validados
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label htmlFor="name" className="block text-sm font-medium">
          Nombre
        </label>
        <input
          id="name"
          {...register('name')}
          className="mt-1 block w-full rounded-md border-gray-300"
          aria-invalid={errors.name ? 'true' : 'false'}
          aria-describedby={errors.name ? 'name-error' : undefined}
        />
        {errors.name && (
          <p id="name-error" className="mt-1 text-sm text-red-600">
            {errors.name.message}
          </p>
        )}
      </div>

      <Button type="submit">Guardar</Button>
    </form>
  );
}
```

---

## 🎭 DARK MODE

```tsx
// ✅ Dark mode con Tailwind
<div className="
  bg-white dark:bg-gray-900
  text-gray-900 dark:text-gray-100
">
  <h1 className="text-2xl font-bold">
    Título con dark mode
  </h1>
</div>

// ✅ Toggle dark mode
import { useTheme } from 'next-themes';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <button
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      aria-label="Toggle dark mode"
    >
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
```

---

## 🚫 ANTI-PATRONES FRONTEND

### **❌ PROHIBIDO:**

```tsx
// ❌ Inline styles (usar Tailwind)
<div style={{ color: 'red', fontSize: '16px' }}>

// ❌ any en TypeScript
const data: any = await fetch(...);

// ❌ Renderizar listas sin key
{products.map(p => <div>{p.name}</div>)}

// ❌ Fetch directo a ERPNext
fetch('http://erpnext:8000/api/resource/User')

// ❌ Hardcodear URLs
fetch('http://localhost:3000/api/products')

// ❌ No manejar estados de loading/error
const { data } = useQuery(...);
return <div>{data.map(...)}</div>  // ❌ Crash si data es undefined
```

### **✅ CORRECTO:**

```tsx
// ✅ Tailwind classes
<div className="text-red-600 text-base">

// ✅ Tipado estricto
const data: Product[] = await fetch(...);

// ✅ Keys en listas
{products.map(p => <div key={p.id}>{p.name}</div>)}

// ✅ Fetch a BFF
fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/products`)

// ✅ Variables de entorno
const API_URL = process.env.NEXT_PUBLIC_API_URL;

// ✅ Manejar estados
const { data, isLoading, error } = useQuery(...);
if (isLoading) return <Skeleton />;
if (error) return <Error message={error.message} />;
return <div>{data.map(...)}</div>;
```

---

## ✅ CHECKLIST DE COMPONENTE

Antes de crear un componente:

- [ ] ¿Es responsive (mobile first)?
- [ ] ¿Tiene accesibilidad (ARIA, keyboard)?
- [ ] ¿Está tipado con TypeScript?
- [ ] ¿Usa Tailwind (no inline styles)?
- [ ] ¿Tiene estados de loading/error?
- [ ] ¿Está optimizado (memo, lazy load)?
- [ ] ¿Funciona en dark mode?
- [ ] ¿Tiene contraste adecuado (4.5:1)?

---

**🟢 FRONTEND MODERNO, RESPONSIVE Y ACCESIBLE**

*Última actualización: 2026-03-25*  
*Aplicable a: Frontend Specialist*  
*Prioridad: ALTA*
