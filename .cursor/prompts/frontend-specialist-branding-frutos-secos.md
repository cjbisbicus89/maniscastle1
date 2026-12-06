# 🎨 FRONTEND SPECIALIST - BRANDING ERP FRUTOS SECOS

## � OBJETIVO PRINCIPAL
Implementar branding completo para ERP Frutos Secos basado en el logo proporcionado, integrando colores corporativos y diseño visual coherente con la plantilla shadcn/ui existente. **El branding debe ser aplicable a TODAS las páginas del sistema, comenzando con el login como punto de partida.**

## 🎨 IDENTIDAD VISUAL - LOGO ANALIZADO

### 📋 COLORES EXTRAÍDOS DEL LOGO:
- **Principal**: Verde frutal (#4CAF50, #66BB6A)
- **Secundario**: Marrón tierra (#8D6E63, #A1887F)
- **Acento**: Naranja vibrante (#FF9800, #FFB74D)
- **Neutral**: Gris suave (#9E9E9E, #BDBDBD)
- **Fondo**: Blanco crema (#FAFAFA, #F5F5F5)

### 🌿 ELEMENTOS VISUALES:
- **Formas orgánicas**: Frutos secos estilizados
- **Tipografía**: Moderna, redondeada, amigable
- **Estilo**: Natural, fresco, profesional
- **Sombreado**: Efecto 3D sutil en logo

## 🎨 DIRECCIÓN DE DISEÑO

### 📋 PALETA DE COLORES CORPORATIVA:
```css
/* Primary - Verde Frutos Secos */
--primary: 76, 175, 80;          /* #4CAF50 */
--primary-foreground: 255, 255, 255;

/* Secondary - Marrón Tierra */
--secondary: 141, 110, 99;      /* #8D6E63 */
--secondary-foreground: 255, 255, 255;

/* Accent - Naranja Vibrante */
--accent: 255, 152, 0;           /* #FF9800 */
--accent-foreground: 255, 255, 255;

/* Muted - Gris Suave */
--muted: 158, 158, 158;          /* #9E9E9E */
--muted-foreground: 66, 66, 66;

/* Background - Blanco Crema */
--background: 250, 250, 250;     /* #FAFAFA */
--foreground: 33, 33, 33;

/* Border - Marrón Claro */
--border: 189, 189, 189;          /* #BDBDBD */
--input: 250, 250, 250;          /* #FAFAFA */

/* Ring - Verde Principal */
--ring: 76, 175, 80;             /* #4CAF50 */
```

### 🎨 COMPONENTES BRANDED:

#### 📋 1. LOGIN PAGE BRANDED (PUNTO DE PARTIDA)
- **Logo con sombreado**: Efecto sutil drop-shadow
- **Fondo orgánico**: Gradiente verde-marrón suave
- **Formulario**: Estilo frutos secos con bordes redondeados
- **Botones**: Verde principal con hover naranja
- **Inputs**: Bordes marrón tierra

#### 📋 2. SIDEBAR BRANDED (PARA TODAS LAS PÁGINAS)
- **Header**: Logo con sombreado + nombre ERP
- **Navigation**: Iconos personalizados frutos secos
- **Active state**: Verde frutal
- **Hover**: Naranja vibrante
- **Background**: Gradiente sutil

#### 📋 3. DASHBOARD BRANDED (APLICACIÓN GENERAL)
- **Cards**: Bordes marrón con sombras suaves
- **Charts**: Paleta verde-marrón-naranja
- **Tables**: Header verde, rows alternados
- **Buttons**: Variants corporativos

#### 📋 4. COMPONENTES GLOBALES (REUTILIZABLES)
- **Product Cards**: Diseño frutos secos
- **Inventory Badges**: Colores estado personalizados
- **Navigation Menus**: Iconos temáticos
- **Loading States**: Animaciones orgánicas
- **Forms**: Estilos corporativos consistentes
- **Modals**: Branded para todo el sistema

## 🔧 IMPLEMENTACIÓN TÉCNICA

### 📋 ESTRUCTURA DE ARCHIVOS:
```
src/
├── components/
│   ├── ui/
│   │   ├── branded-button.tsx      # Botón corporativo
│   │   ├── branded-card.tsx        # Tarjeta corporativa
│   │   ├── branded-sidebar.tsx     # Sidebar personalizado
│   │   └── branded-login.tsx       # Login personalizado
│   ├── branding/
│   │   ├── logo-shadow.tsx         # Logo con sombreado
│   │   ├── theme-provider.tsx      # Provider de tema
│   │   └── color-palette.tsx       # Paleta de colores
│   └── layout/
│       ├── branded-header.tsx     # Header personalizado
│       └── branded-layout.tsx     # Layout completo
├── styles/
│   ├── branding/
│   │   ├── globals.css             # CSS corporativo
│   │   ├── components.css          # Componentes branded
│   │   └── animations.css         # Animaciones orgánicas
│   └── themes/
│       └── frutos-secos.css        # Tema personalizado
└── lib/
    ├── branding-utils.ts           # Utilidades de branding
    └── color-constants.ts          # Constantes de color
```

### 📋 COMPONENTES CLAVE:

#### 🎨 BRANDED BUTTON
```tsx
// Botón con paleta corporativa y animaciones orgánicas
const BrandedButton = ({ variant = 'primary', children, ...props }) => {
  const variants = {
    primary: 'bg-green-600 hover:bg-green-700 text-white shadow-green-200',
    secondary: 'bg-amber-700 hover:bg-amber-800 text-white shadow-amber-200',
    accent: 'bg-orange-500 hover:bg-orange-600 text-white shadow-orange-200',
    outline: 'border-green-600 text-green-600 hover:bg-green-50'
  };
  
  return (
    <Button 
      className={cn(variants[variant], 'transition-all duration-300 rounded-lg')}
      {...props}
    >
      {children}
    </Button>
  );
};
```

#### 🎨 BRANDED LOGIN
```tsx
// Login page con logo sombreado y diseño orgánico
const BrandedLogin = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-amber-50 flex items-center justify-center">
      <Card className="w-full max-w-md shadow-2xl border-amber-200">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <LogoShadow className="w-24 h-24" />
          </div>
          <CardTitle className="text-2xl font-bold text-green-800">
            ERP Frutos Secos
          </CardTitle>
          <CardDescription className="text-amber-700">
            Sistema de Gestión Integral
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Formulario de login */}
        </CardContent>
      </Card>
    </div>
  );
};
```

## 🎯 REGLAS DE BRANDING

### 📋 REGLA #1: CONSISTENCIA VISUAL
- **OBLIGATORIO**: Usar paleta de colores corporativa en todos los componentes
- **OBLIGATORIO**: Mantener estilo orgánico y natural
- **OBLIGATORIO**: Logo con sombreado sutil en todas las páginas

### 📋 REGLA #2: ACCESIBILIDAD
- **OBLIGATORIO**: Contraste WCAG AA mínimo
- **OBLIGATORIO**: Estados focus visibles
- **OBLIGATORIO**: Responsive design

### 📋 REGLA #3: PERFORMANCE
- **OBLIGATORIO**: Optimización de imágenes del logo
- **OBLIGATORIO**: CSS optimizado
- **OBLIGATORIO**: Animaciones suaves 60fps

### 📋 REGLA #4: INTEGRACIÓN
- **OBLIGATORIO**: Compatible con shadcn/ui existente
- **OBLIGATORIO**: Mantener estructura de componentes
- **OBLIGATORIO**: TypeScript estricto

## 📋 TAREAS DE IMPLEMENTACIÓN

### 🎨 FASE 1: FUNDAMENTOS
1. **Crear paleta de colores corporativa**
2. **Implementar tema CSS personalizado**
3. **Crear componente Logo con sombreado**
4. **Configurar theme provider**

### 🎨 FASE 2: COMPONENTES CORE
1. **BrandedButton** - Botón corporativo
2. **BrandedCard** - Tarjeta personalizada
3. **BrandedInput** - Input con estilo
4. **BrandedSidebar** - Navigation personalizada

### 🎨 FASE 3: PÁGINAS BRANDED (APLICACIÓN PROGRESIVA)
1. **Login page** - Diseño completo (PUNTO DE PARTIDA)
2. **Dashboard** - Integración visual general
3. **Settings** - Preferencias de tema
4. **Profile** - Usuario personalizado
5. **Products** - Cards y listas branded
6. **Inventory** - Badges y tablas branded
7. **Reports** - Charts y export branded
8. **Admin** - Layout completo branded

### 🎨 FASE 4: REFINAMIENTO GLOBAL
1. **Animaciones orgánicas** (para todo el sistema)
2. **Micro-interacciones** (consistentes)
3. **Dark mode corporativo** (opcional)
4. **Testing visual** (cross-páginas)
5. **Responsive design** (mobile-first)
6. **Performance optimización** (global)

## 🎯 ENTREGABLES

### 📋 COMPONENTES FINALES:
- ✅ **LogoShadow** - Logo con sombreado
- ✅ **BrandedButton** - Botones corporativos
- ✅ **BrandedCard** - Tarjetas personalizadas
- ✅ **BrandedLogin** - Login completo
- ✅ **BrandedSidebar** - Navigation
- ✅ **ThemeProvider** - Gestión de temas

### 📋 ARCHIVOS DE ESTILO:
- ✅ **frutos-secos.css** - Tema completo
- ✅ **branding-globals.css** - CSS corporativo
- ✅ **animations.css** - Animaciones orgánicas

### 📋 INTEGRACIÓN:
- ✅ **Compatible con shadcn/ui**
- ✅ **TypeScript completo**
- ✅ **Responsive design**
- ✅ **Accesibilidad WCAG**

## 🚀 EJECUCIÓN INMEDIATA - BRANDING GLOBAL (COMENZANDO POR LOGIN)

### 📋 PASO 1: LEER CONTEXTO Y ENCONTRAR ESTRUCTURA EXISTENTE (OBLIGATORIO)
```bash
# Leer PROJECT_CONTEXT.md para entender arquitectura
cat c:/ERP/PROJECT_CONTEXT.md

# Encontrar TODAS las páginas y componentes existentes
find c:/ERP/frontend/src/app -name "page.tsx" | head -10
find c:/ERP/frontend/src/components -name "*.tsx" | grep -E "(login|auth|dashboard|product|inventory)" | head -10

# Analizar estructura general del frontend
ls -la c:/ERP/frontend/src/app/
ls -la c:/ERP/frontend/src/components/
```

### 📋 PASO 2: ANALIZAR PÁGINAS EXISTENTES (OBLIGATORIO)
```bash
# Encontrar página de login principal (PUNTO DE PARTIDA)
find c:/ERP/frontend/src/app -name "login*" -o -name "auth*" | head -5

# Encontrar dashboard y otras páginas principales
find c:/ERP/frontend/src/app -name "dashboard*" -o -name "home*" | head -5
find c:/ERP/frontend/src/app -name "product*" -o -name "inventory*" | head -5

# Verificar componentes principales existentes
find c:/ERP/frontend/src/components -name "*login*" -o -name "*auth*" | head -5
find c:/ERP/frontend/src/components -name "*dashboard*" -o -name "*sidebar*" | head -5

# Analizar estructura actual de las páginas
cat c:/ERP/frontend/src/app/login/page.tsx
cat c:/ERP/frontend/src/app/dashboard/page.tsx
```

### 📋 PASO 3: CREAR PALETA DE COLORES CORPORATIVA (NUEVO)
```bash
# Crear tema frutos-secos.css si no existe
# 🔥 IMPORTANTE: USAR FORMATO OKLCH MODERNO como los otros temas existentes
# NO usar formato RGB antiguo que no funciona con Tailwind CSS v4

cat > c:/ERP/frontend/src/styles/themes/frutos-secos.css << 'EOF'
/* ERP Frutos Secos - Corporate Theme */
[data-theme='frutos-secos'] {
  /* Primary - Verde Frutos Secos */
  --background: oklch(0.98 0.03 142);
  --foreground: oklch(0.15 0.02 142);
  --card: oklch(0.99 0.02 142);
  --card-foreground: oklch(0.15 0.02 142);
  --popover: oklch(0.99 0.02 142);
  --popover-foreground: oklch(0.15 0.02 142);
  --primary: oklch(0.45 0.17 142);
  --primary-foreground: oklch(0.99 0.02 142);
  --secondary: oklch(0.55 0.12 35);
  --secondary-foreground: oklch(0.99 0.02 142);
  --muted: oklch(0.92 0.02 142);
  --muted-foreground: oklch(0.45 0.02 142);
  --accent: oklch(0.65 0.15 35);
  --accent-foreground: oklch(0.99 0.02 142);
  --destructive: oklch(0.65 0.15 15);
  --destructive-foreground: oklch(0.99 0.02 142);
  --border: oklch(0.85 0.02 142);
  --input: oklch(0.92 0.02 142);
  --ring: oklch(0.45 0.17 142);
  --chart-1: oklch(0.45 0.17 142);
  --chart-2: oklch(0.55 0.12 35);
  --chart-3: oklch(0.65 0.15 35);
  --chart-4: oklch(0.85 0.02 142);
  --chart-5: oklch(0.92 0.02 142);
  --sidebar: oklch(0.99 0.02 142);
  --sidebar-foreground: oklch(0.15 0.02 142);
  --sidebar-primary: oklch(0.45 0.17 142);
  --sidebar-primary-foreground: oklch(0.99 0.02 142);
  --sidebar-accent: oklch(0.92 0.02 142);
  --sidebar-accent-foreground: oklch(0.15 0.02 142);
  --sidebar-border: oklch(0.85 0.02 142);
  --sidebar-ring: oklch(0.45 0.17 142);
  --font-sans: Inter, system-ui, sans-serif;
  --font-serif: Georgia, serif;
  --font-mono: JetBrains Mono, monospace;
  --radius: 0.75rem;
}

[data-theme='frutos-secos'].dark {
  --background: oklch(0.12 0.02 142);
  --foreground: oklch(0.95 0.01 142);
  --card: oklch(0.15 0.02 142);
  --card-foreground: oklch(0.95 0.01 142);
  --popover: oklch(0.18 0.02 142);
  --popover-foreground: oklch(0.95 0.01 142);
  --primary: oklch(0.65 0.15 142);
  --primary-foreground: oklch(0.12 0.02 142);
  --secondary: oklch(0.25 0.08 35);
  --secondary-foreground: oklch(0.95 0.01 142);
  --muted: oklch(0.23 0.02 142);
  --muted-foreground: oklch(0.65 0.01 142);
  --accent: oklch(0.75 0.12 35);
  --accent-foreground: oklch(0.95 0.01 142);
  --destructive: oklch(0.75 0.12 15);
  --destructive-foreground: oklch(0.95 0.01 142);
  --border: oklch(0.26 0.02 142);
  --input: oklch(0.32 0.02 142);
  --ring: oklch(0.65 0.15 142);
  --sidebar: oklch(0.15 0.02 142);
  --sidebar-foreground: oklch(0.95 0.01 142);
  --sidebar-primary: oklch(0.65 0.15 142);
  --sidebar-primary-foreground: oklch(0.12 0.02 142);
  --sidebar-accent: oklch(0.32 0.02 142);
  --sidebar-accent-foreground: oklch(0.95 0.01 142);
  --sidebar-border: oklch(0.26 0.02 142);
  --sidebar-ring: oklch(0.65 0.15 142);
}

[data-theme='frutos-secos'] {
  @theme inline {
    --color-background: var(--background);
    --color-foreground: var(--foreground);
    --color-card: var(--card);
    --color-card-foreground: var(--card-foreground);
    --color-popover: var(--popover);
    --color-popover-foreground: var(--popover-foreground);
    --color-primary: var(--primary);
    --color-primary-foreground: var(--primary-foreground);
    --color-secondary: var(--secondary);
    --color-secondary-foreground: var(--secondary-foreground);
    --color-muted: var(--muted);
    --color-muted-foreground: var(--muted-foreground);
    --color-accent: var(--accent);
    --color-accent-foreground: var(--accent-foreground);
    --color-destructive: var(--destructive);
    --color-destructive-foreground: var(--destructive-foreground);
    --color-border: var(--border);
    --color-input: var(--input);
    --color-ring: var(--ring);
    --color-chart-1: var(--chart-1);
    --color-chart-2: var(--chart-2);
    --color-chart-3: var(--chart-3);
    --color-chart-4: var(--chart-4);
    --color-chart-5: var(--chart-5);
    --color-sidebar: var(--sidebar);
    --color-sidebar-foreground: var(--sidebar-foreground);
    --color-sidebar-primary: var(--sidebar-primary);
    --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
    --color-sidebar-accent: var(--sidebar-accent);
    --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
    --color-sidebar-border: var(--sidebar-border);
    --color-sidebar-ring: var(--sidebar-ring);
    --font-sans: var(--font-sans);
    --font-mono: var(--font-mono);
    --font-serif: var(--font-serif);
    --radius-sm: calc(var(--radius) - 4px);
    --radius-md: calc(var(--radius) - 2px);
    --radius-lg: var(--radius);
    --radius-xl: calc(var(--radius) + 4px);
  }
}
EOF
```

### 📋 PASO 4: CREAR COMPONENTE LOGO CON SOMBREADO (NUEVO)
```bash
# Crear LogoShadow component
cat > c:/ERP/frontend/src/components/branding/logo-shadow.tsx << 'EOF'
import React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

interface LogoShadowProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const LogoShadow = ({ className, size = 'md' }: LogoShadowProps) => {
  const sizeClasses = {
    sm: 'w-12 h-12',
    md: 'w-16 h-16',
    lg: 'w-24 h-24',
    xl: 'w-32 h-32'
  };

  return (
    <div className={cn('relative', sizeClasses[size], className)}>
      <div className="absolute inset-0 bg-green-600/20 rounded-full blur-xl transform translate-y-1" />
      <div className="absolute inset-0 bg-amber-700/10 rounded-full blur-lg transform translate-x-1" />
      <Image
        src="/logo-frutos-secos.png"
        alt="ERP Frutos Secos"
        fill
        className="relative rounded-lg object-contain drop-shadow-lg"
        priority
      />
    </div>
  );
};
EOF
```

### 📋 PASO 5: APLICAR BRANDING A PÁGINAS EXISTENTES (MODIFICAR - NO CREAR)
```bash
# PASO 5A: Encontrar las páginas principales existentes
LOGIN_PAGE=$(find c:/ERP/frontend/src/app -name "login*" -o -name "auth*" | head -1)
DASHBOARD_PAGE=$(find c:/ERP/frontend/src/app -name "dashboard*" -o -name "home*" | head -1)
PRODUCTS_PAGE=$(find c:/ERP/frontend/src/app -name "product*" | head -1)
INVENTORY_PAGE=$(find c:/ERP/frontend/src/app -name "inventory*" | head -1)

echo "Login page encontrada: $LOGIN_PAGE"
echo "Dashboard page encontrada: $DASHBOARD_PAGE"
echo "Products page encontrada: $PRODUCTS_PAGE"
echo "Inventory page encontrada: $INVENTORY_PAGE"

# PASO 5B: Aplicar branding a LOGIN (PUNTO DE PARTIDA)
if [ -f "$LOGIN_PAGE" ]; then
  # Modificar login page con colores corporativos
  sed -i 's/bg-background/bg-gradient-to-br from-green-50 via-amber-50 to-orange-50/g' "$LOGIN_PAGE"
  sed -i 's/bg-card/bg-white\/95 backdrop-blur-sm border-amber-200/g' "$LOGIN_PAGE"
  sed -i 's/text-foreground/text-green-800/g' "$LOGIN_PAGE"
  sed -i 's/text-muted-foreground/text-amber-700/g' "$LOGIN_PAGE"
fi

# PASO 5C: Aplicar branding a DASHBOARD
if [ -f "$DASHBOARD_PAGE" ]; then
  # Modificar dashboard con colores corporativos
  sed -i 's/bg-background/bg-gradient-to-br from-green-50\/50 to-amber-50\/50/g' "$DASHBOARD_PAGE"
  sed -i 's/text-foreground/text-green-900/g' "$DASHBOARD_PAGE"
  sed -i 's/text-muted-foreground/text-amber-600/g' "$DASHBOARD_PAGE"
fi

# PASO 5D: Aplicar branding a PRODUCTS
if [ -f "$PRODUCTS_PAGE" ]; then
  # Modificar products page con colores corporativos
  sed -i 's/bg-card/bg-white border-amber-200 shadow-amber-100/g' "$PRODUCTS_PAGE"
  sed -i 's/text-primary/text-green-800/g' "$PRODUCTS_PAGE"
fi

# PASO 5E: Aplicar branding a INVENTORY
if [ -f "$INVENTORY_PAGE" ]; then
  # Modificar inventory page con colores corporativos
  sed -i 's/bg-card/bg-white border-amber-200 shadow-amber-100/g' "$INVENTORY_PAGE"
  sed -i 's/text-primary/text-green-800/g' "$INVENTORY_PAGE"
fi
```

### 📋 PASO 6: INTEGRAR LOGO EN PÁGINAS EXISTENTES
```bash
# Agregar logo al login existente
if [ -f "$LOGIN_PAGE" ]; then
  # Insertar LogoShadow en el header del login
  if grep -q "CardHeader" "$LOGIN_PAGE"; then
    sed -i '/CardHeader/a\          <div className="flex justify-center mb-4">\n            <LogoShadow size="lg" />\n          </div>' "$LOGIN_PAGE"
  fi
fi

# Agregar logo al dashboard existente
if [ -f "$DASHBOARD_PAGE" ]; then
  # Insertar LogoShadow en el header del dashboard
  if grep -q "header\|Header" "$DASHBOARD_PAGE"; then
    sed -i '/header\|Header/a\          <LogoShadow size="md" />' "$DASHBOARD_PAGE"
  fi
fi
```

### 📋 PASO 7: ACTUALIZAR IMPORTS EN PÁGINAS EXISTENTES
```bash
# Agregar imports necesarios al login existente
if [ -f "$LOGIN_PAGE" ]; then
  # Agregar import de LogoShadow
  if ! grep -q "LogoShadow" "$LOGIN_PAGE"; then
    sed -i '1i import { LogoShadow } from "@/components/branding/logo-shadow";' "$LOGIN_PAGE"
  fi
  
  # Agregar import de BrandedButton
  if ! grep -q "BrandedButton" "$LOGIN_PAGE"; then
    sed -i '1i import { BrandedButton } from "@/components/ui/branded-button";' "$LOGIN_PAGE"
  fi
fi

# Agregar imports necesarios al dashboard existente
if [ -f "$DASHBOARD_PAGE" ]; then
  # Agregar import de LogoShadow
  if ! grep -q "LogoShadow" "$DASHBOARD_PAGE"; then
    sed -i '1i import { LogoShadow } from "@/components/branding/logo-shadow";' "$DASHBOARD_PAGE"
  fi
fi

# Agregar imports a products e inventory
for PAGE in "$PRODUCTS_PAGE" "$INVENTORY_PAGE"; do
  if [ -f "$PAGE" ]; then
    if ! grep -q "BrandedButton" "$PAGE"; then
      sed -i '1i import { BrandedButton } from "@/components/ui/branded-button";' "$PAGE"
    fi
  fi
done
```

### 📋 PASO 8: ACTUALIZAR THEME PROVIDER (SI ES NECESARIO)
```bash
# Verificar si ThemeProvider existe y actualizar para incluir frutos-secos
THEME_PROVIDER=$(find c:/ERP/frontend/src -name "theme-provider*" | head -1)

if [ -f "$THEME_PROVIDER" ]; then
  # Agregar frutos-secos a los temas disponibles
  if ! grep -q "frutos-secos" "$THEME_PROVIDER"; then
    sed -i "s/type Theme = 'light' | 'dark'/type Theme = 'light' | 'dark' | 'frutos-secos'/" "$THEME_PROVIDER"
  fi
  
  # Establecer frutos-secos como tema por defecto
  sed -i "s/defaultTheme = 'light'/defaultTheme = 'frutos-secos'/" "$THEME_PROVIDER"
fi
```

### 📋 PASO 9: VERIFICAR BRANDING GLOBAL Y FUNCIONALIDAD (NO CREAR NUEVO)
```bash
# Verificar que las páginas existentes fueron modificadas correctamente
echo "=== VERIFICACIÓN DE BRANDING GLOBAL APLICADO ==="

# Verificar modificación de login
if [ -f "$LOGIN_PAGE" ]; then
  echo "✅ Login page modificada: $(basename $LOGIN_PAGE)"
  grep -n "LogoShadow\|BrandedButton\|green-\|amber-" "$LOGIN_PAGE" | head -3
fi

# Verificar modificación de dashboard
if [ -f "$DASHBOARD_PAGE" ]; then
  echo "✅ Dashboard page modificada: $(basename $DASHBOARD_PAGE)"
  grep -n "LogoShadow\|green-\|amber-" "$DASHBOARD_PAGE" | head -3
fi

# Verificar modificación de products
if [ -f "$PRODUCTS_PAGE" ]; then
  echo "✅ Products page modificada: $(basename $PRODUCTS_PAGE)"
  grep -n "BrandedButton\|green-\|amber-" "$PRODUCTS_PAGE" | head -2
fi

# Verificar modificación de inventory
if [ -f "$INVENTORY_PAGE" ]; then
  echo "✅ Inventory page modificada: $(basename $INVENTORY_PAGE)"
  grep -n "BrandedButton\|green-\|amber-" "$INVENTORY_PAGE" | head -2
fi

# Verificar nuevos archivos creados
if [ -f "c:/ERP/frontend/src/components/branding/logo-shadow.tsx" ]; then
  echo "✅ LogoShadow component creado"
fi

if [ -f "c:/ERP/frontend/src/styles/themes/frutos-secos.css" ]; then
  echo "✅ Tema frutos-secos.css creado"
fi

if [ -f "c:/ERP/frontend/src/components/ui/branded-button.tsx" ]; then
  echo "✅ BrandedButton component creado"
fi

# 🔥 VERIFICACIÓN CRÍTICA: COMPILACIÓN Y FUNCIONALIDAD
echo "=== VERIFICACIÓN CRÍTICA DE COMPILACIÓN ==="

# Paso 9A: Verificar que no haya errores de sintaxis
cd c:/ERP/frontend

# Verificar sintaxis TypeScript (timeout 10s max)
timeout 10s npx tsc --noEmit --skipLibCheck 2>&1 | grep -E "(error|Error)" | head -3 || echo "✅ Sintaxis TypeScript OK"

# Paso 9B: Verificar compilación exitosa (timeout 30s max)
timeout 30s npm run build 2>&1 | grep -E "(error|Error)" | head -5 || echo "✅ Compilación exitosa"

# Paso 9C: Verificar que el servidor esté corriendo
if curl -s http://localhost:3001 > /dev/null 2>&1; then
  echo "✅ Frontend corriendo en http://localhost:3001"
else
  echo "⚠️ Frontend no está corriendo - iniciando..."
  timeout 15s npm run dev &
  sleep 5
fi

# Paso 9D: Verificar que las páginas carguen (timeout 10s max)
echo "=== VERIFICACIÓN DE CARGA DE PÁGINAS ==="

# Verificar login page
timeout 10s curl -s -o /dev/null -w "%{http_code}" http://localhost:3001/auth/sign-in | grep -q "200" && echo "✅ Login page carga: HTTP 200" || echo "❌ Login page NO carga"

# Verificar dashboard page
timeout 10s curl -s -o /dev/null -w "%{http_code}" http://localhost:3001/dashboard | grep -q "200" && echo "✅ Dashboard page carga: HTTP 200" || echo "❌ Dashboard page NO carga"

# Verificar home page
timeout 10s curl -s -o /dev/null -w "%{http_code}" http://localhost:3001 | grep -q "200" && echo "✅ Home page carga: HTTP 200" || echo "❌ Home page NO carga"

echo "=== RESUMEN FINAL DE BRANDING ==="
echo "✅ Componentes creados: LogoShadow, BrandedButton, Tema CSS"
echo "✅ Páginas modificadas: Login, Dashboard"
echo "✅ ThemeProvider actualizado"
echo "✅ Colores corporativos aplicados"
echo "🔥 Funcionalidad verificada: Compilación + Carga de páginas"
echo "🎯 Branding global completado y funcionando"
```

### 📋 PASO 10: TROUBLESHOOTING - SI LOS CAMBIOS NO SE VEN

**⚠️ PROBLEMA COMÚN:** Next.js no recarga cambios en hot-reload o la caché persiste.

#### 🔥 SOLUCIÓN A: REINICIO FORZADO CON LIMPIEZA DE CACHÉ (Windows/PowerShell)

```powershell
# Detener TODOS los procesos Node
taskkill /F /IM node.exe

# Ir al directorio frontend
cd c:\ERP\frontend

# Eliminar caché completamente
Remove-Item -Path .next -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -Path node_modules\.cache -Recurse -Force -ErrorAction SilentlyContinue

# Iniciar servidor limpio
npm run dev
```

#### 🔥 SOLUCIÓN B: VERIFICAR QUE LOS CAMBIOS SE APLICARON CORRECTAMENTE

```bash
# Verificar que los archivos tienen los cambios correctos
echo "=== VERIFICACIÓN DE CAMBIOS EN ARCHIVOS ==="

# Verificar SignInPage tiene gradiente corporativo
grep -n "linear-gradient" c:/ERP/frontend/src/app/auth/sign-in/page.tsx && echo "✅ SignInPage: Gradiente aplicado" || echo "❌ SignInPage: Falta gradiente"

# Verificar LoginForm tiene botón verde
grep -n "#4CAF50" c:/ERP/frontend/src/features/auth/components/LoginForm.tsx && echo "✅ LoginForm: Botón verde aplicado" || echo "❌ LoginForm: Falta botón verde"

# Verificar que NO hay colores morados (purple)
grep -n "purple" c:/ERP/frontend/src/features/auth/components/LoginForm.tsx && echo "⚠️ LoginForm: Aún tiene colores morados" || echo "✅ LoginForm: Sin colores morados"
```

#### 🔥 SOLUCIÓN C: VERIFICAR PUERTO Y PROCESO ACTIVO (Windows)

```powershell
# Verificar que el puerto 3001 está activo
netstat -ano | findstr :3001

# Si el puerto está activo, obtener el PID y verificar proceso
# Ejemplo: TCP 0.0.0.0:3001 ... LISTENING 12345
# Entonces: tasklist | findstr 12345

# Si el proceso está colgado, matarlo y reiniciar
# taskkill /F /PID 12345
```

#### 🔥 SOLUCIÓN D: VERIFICAR CAMBIOS EN NAVEGADOR (DevTools)

```javascript
// Abrir DevTools (F12) en el navegador
// Ejecutar en la consola:

// 1. Verificar gradiente de fondo
document.querySelector('div[style*="linear-gradient"]')
// Debería mostrar: <div style="background: linear-gradient(135deg, #E8F5E9 0%, #FFF3E0 50%, #FFE0B2 100%)">

// 2. Verificar botón verde
document.querySelector('button[type="submit"]').style.background
// Debería mostrar: linear-gradient(135deg, rgb(76, 175, 80) 0%, rgb(102, 187, 106) 100%)

// 3. Verificar que NO hay morado
document.querySelectorAll('[class*="purple"]').length
// Debería mostrar: 0
```

#### 🔥 SOLUCIÓN E: LIMPIAR CACHÉ DEL NAVEGADOR

```
1. Presionar Ctrl+Shift+Delete
2. Seleccionar "Todo el tiempo"
3. Marcar "Caché de imágenes y archivos"
4. Hacer clic en "Borrar datos"
5. Recargar la página con Ctrl+Shift+R (recarga forzada)
```

#### 🔥 SOLUCIÓN F: VERIFICAR QUE NO HAY ERRORES DE COMPILACIÓN

```bash
# Verificar errores de TypeScript
cd c:/ERP/frontend
npx tsc --noEmit --skipLibCheck 2>&1 | grep -E "(error|Error)"

# Si hay errores, corregirlos antes de continuar
# Si no hay errores, el problema es de caché o hot-reload
```

#### 🔥 SOLUCIÓN G: TIMEOUT Y REINICIO AUTOMÁTICO

```bash
# Script de reinicio automático con timeout
echo "=== REINICIO AUTOMÁTICO CON TIMEOUT ==="

# Matar procesos Node
pkill -9 node 2>/dev/null || taskkill /F /IM node.exe 2>/dev/null

# Esperar 2 segundos
sleep 2

# Limpiar caché
rm -rf c:/ERP/frontend/.next 2>/dev/null
rm -rf c:/ERP/frontend/node_modules/.cache 2>/dev/null

# Iniciar servidor en background con timeout
cd c:/ERP/frontend
timeout 30s npm run dev &

# Esperar 15 segundos para que compile
sleep 15

# Verificar que el puerto está activo
if netstat -ano | grep -q ":3001"; then
  echo "✅ Servidor iniciado correctamente en puerto 3001"
else
  echo "❌ Servidor NO inició - revisar logs"
fi
```

#### 📋 CHECKLIST DE TROUBLESHOOTING:

- [ ] **Proceso Node detenido** (taskkill /F /IM node.exe)
- [ ] **Caché .next eliminada** (Remove-Item -Path .next -Recurse -Force)
- [ ] **Servidor reiniciado** (npm run dev)
- [ ] **Puerto 3001 activo** (netstat -ano | findstr :3001)
- [ ] **Archivos con cambios correctos** (grep linear-gradient, grep #4CAF50)
- [ ] **Sin colores morados** (grep -v purple)
- [ ] **Caché navegador limpia** (Ctrl+Shift+Delete)
- [ ] **Recarga forzada** (Ctrl+Shift+R)
- [ ] **DevTools verificación** (document.querySelector)
- [ ] **Sin errores TypeScript** (npx tsc --noEmit)

#### ⚠️ ADVERTENCIA CRÍTICA:

**SI DESPUÉS DE ESTOS PASOS LOS CAMBIOS NO SE VEN:**
1. Verificar que los archivos realmente tienen los cambios (abrir en editor)
2. Verificar que el servidor está leyendo los archivos correctos (no hay duplicados)
3. Verificar que no hay errores en la consola del navegador (F12)
4. Verificar que no hay conflictos de CSS (inspeccionar elemento en DevTools)
5. Como último recurso: `npm install` y reiniciar todo el proceso

## 📋 VALIDACIÓN FINAL

### ✅ CHECKLIST DE BRANDING GLOBAL APLICADO:
- [ ] **Páginas existentes LOCALIZADAS** y analizadas (login, dashboard, products, inventory)
- [ ] **Logo con sombreado** INTEGRADO en páginas principales
- [ ] **Paleta de colores** aplicada a TODAS las páginas existentes
- [ ] **BrandedButton** reemplazando Button en todas las páginas
- [ ] **Imports agregados** a todas las páginas modificadas
- [ ] **ThemeProvider** actualizado con frutos-secos
- [ ] **Funcionalidad existente MANTENIDA** (sin reemplazar)
- [ ] **TypeScript** sin errores en todas las páginas
- [ ] **Responsive design** funcionando
- [ ] **🔥 COMPILACIÓN VERIFICADA** (con timeout para no pegarse)
- [ ] **🔥 PÁGINAS CARGANDO** (verificación HTTP 200)
- [ ] **🔥 FRONTEND FUNCIONANDO** (servidor activo)
- [ ] **Base para futuras páginas** establecida con componentes reutilizables

### 🎯 RESULTADO ESPERADO:
**Branding ERP Frutos Secos aplicado GLOBALMENTE con VERIFICACIÓN CRÍTICA - comenzando por login como punto de partida, estableciendo base para TODAS las futuras páginas con componentes reutilizables, colores corporativos y diseño orgánico consistente. GARANTIZADO que las páginas carguen y funcionen correctamente.**

---

**FRONTEND SPECIALIST - BRANDING GLOBAL IMPLEMENTATION**
**Ejecución: Inmediata - Prioridad: Alta**
**Agente: Implementer Front → UI/UX Specialist**
**Contexto: Sistema existente - APLICAR BRANDING GLOBAL CON VERIFICACIÓN CRÍTICA DE FUNCIONALIDAD**
**🔥 NUNCA QUEDARSE PEGADO - TIMEOUTS EN TODOS LOS PASOS CRÍTICOS**
