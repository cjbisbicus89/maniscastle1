# DESIGN SYSTEM — ERP Formularios
**Versión 2.1 | Template: next-shadcn-dashboard-starter | Última actualización: 2026-04-15**

---

## 1. STACK E IDENTIDAD

| Capa | Tecnología |
|------|-----------|
| Framework | Next.js 16+ App Router con TypeScript |
| UI | **shadcn/ui** sobre Radix UI (componentes accesibles) |
| Estilos | Tailwind CSS 4 — **usar tokens CSS, nunca colores hardcoded** |
| Iconos | `@tabler/icons-react` |
| i18n | `react-i18next` — usar `t()` en todos los textos visibles |
| Notificaciones | `sonner` (toast) |
| Formularios | Estado local con `useState` (no react-hook-form excepto casos complejos) |

---

## 2. INVENTARIO DE COMPONENTES

### 2.1 Layout (obligatorio)
| Componente | Import | Cuándo usar |
|-----------|--------|-------------|
| `PageContainer` | `@/components/layout/page-container` | **Wrapper de TODA página** — nunca `<div>` directo |
| `Card / CardContent / CardHeader / CardTitle` | `@/components/ui/card` | Contenedor del formulario |
| `Separator` | `@/components/ui/separator` | Divisor visual entre secciones |
| `ScrollArea` | `@/components/ui/scroll-area` | Listas largas dentro de modales |

### 2.2 Campos de formulario
| Componente | Import | Uso |
|-----------|--------|-----|
| `Input` | `@/components/ui/input` | Texto, fechas, email, número simple |
| `Textarea` | `@/components/ui/textarea` | Texto largo (observaciones, notas) — **NO `<textarea>` nativo** |
| `Label` | `@/components/ui/label` | Etiqueta de cada campo — **siempre top-aligned** |
| `Select / SelectTrigger / SelectContent / SelectItem` | `@/components/ui/select` | Opciones estáticas/locales — **NO `<select>` nativo**. Asegurar `w-full`. |
| `RelatedSelect` | `@/features/compras/components/RelatedSelect` | Entidades ERPNext (proveedor, item). **Cuidado con meterlo en divs flex que lo encojan**. |
| `NumberInput` | `@/components/ui/number-input` | Cantidades, precios, porcentajes |
| `Checkbox` | `@/components/ui/checkbox` | Booleanos visuales |
| `Switch` | `@/components/ui/switch` | Toggle on/off |
| `Calendar` | `@/components/ui/calendar` | Selector de fecha avanzado |

### 2.3 Feedback y estado
| Componente | Import | Uso |
|-----------|--------|-----|
| `Alert / AlertDescription` | `@/components/ui/alert` | Error del formulario (arriba del form) |
| `Skeleton` | `@/components/ui/skeleton` | Loading mientras carga datos |
| `Badge` | `@/components/ui/badge` | Estado del documento (Borrador, Enviado, Cancelado) |
| `toast` de `sonner` | `sonner` | Confirmación de éxito tras guardar |

### 2.4 Navegación y estructura
| Componente | Import | Uso |
|-----------|--------|-----|
| `Button` | `@/components/ui/button` | Acciones — variantes: `default`, `outline`, `ghost`, `destructive` |
| `Tabs / TabsList / TabsTrigger / TabsContent` | `@/components/ui/tabs` | Formularios con 4+ secciones o secciones con muchos campos |
| `Breadcrumb` | `@/components/ui/breadcrumb` | Navegación contextual en páginas internas |

> ❌ **`Collapsible` está PROHIBIDO en formularios.** No esconder campos — mostrar todo visible organizado en grids densos.

---

## 2.5 OVERFLOW Y Z-INDEX (Crítico para Selects/RelatedSelect)

> 🔴 **REGLA CRÍTICA:** Cuando una Card contiene `Select` o `RelatedSelect` con opciones largas, el dropdown **NO** debe cortarse ni salirse del Card.

### Problema común
Los dropdowns de Radix UI (shadcn) usan `portal` por defecto, pero si el Card tiene `overflow: hidden` o un `z-index` incorrecto, el dropdown puede:
- Quitarse cortado por el borde del Card
- Quitarse detrás de otros elementos
- No ser visible cuando se abre cerca del borde de la pantalla

### Soluciones obligatorias

#### 1. Cards con Selects: `overflow-visible`
```tsx
// ❌ INCORRECTO: El dropdown se corta por el borde del Card
<Card>
  <CardContent className="p-4 overflow-hidden"> {/* ❌ NO uses overflow-hidden */}
    <Select>...</Select>
  </CardContent>
</Card>

// ✅ CORRECTO: El dropdown puede salirse del Card libremente
<Card>
  <CardContent className="p-4"> {/* ✅ Sin overflow, o usa overflow-visible explícito */}
    <Select>...</Select>
  </CardContent>
</Card>

// ✅ CORRECTO: Si necesitas scroll interno, aplica overflow solo al contenido NO dropdown
<Card>
  <CardContent className="p-4">
    <div className="overflow-y-auto max-h-[400px]">
      {/* Contenido con scroll */}
      <div className="space-y-4">
        <Select>...</Select> {/* Dropdown puede salirse */}
      </div>
    </div>
  </CardContent>
</Card>
```

#### 2. SelectContent con `max-h` y scroll
```tsx
<SelectContent className="max-h-[300px] overflow-y-auto">
  {/* Las opciones largas harán scroll dentro del dropdown */}
</SelectContent>
```

#### 3. RelatedSelect: Configuración de overflow
```tsx
// ✅ Asegurar que RelatedSelect tenga las clases correctas
<RelatedSelect
  className="w-full"
  // El componente interno maneja el overflow del dropdown
/>
```

#### 4. Popover/Command (RelatedSelect con useCombobox)
**PROBLEMA CRÍTICO:** Cuando `RelatedSelect` usa `useCombobox=true`, internamente usa `Popover + Command`. El `PopoverContent` **DEBE** tener `max-h` y `overflow-y-auto` para prevenir que listas largas se salgan de la pantalla.

```tsx
// ❌ INCORRECTO: PopoverContent sin límite de altura
<PopoverContent className="w-full p-0">
  <Command>
    <CommandInput placeholder="Buscar..." />
    <CommandList>
      {/* Lista larga que se sale de la pantalla */}
    </CommandList>
  </Command>
</PopoverContent>

// ✅ CORRECTO: PopoverContent con max-h y scroll
<PopoverContent className="w-full p-0 max-h-[400px] overflow-y-auto">
  <Command>
    <CommandInput placeholder="Buscar..." />
    <CommandList className="max-h-[300px] overflow-y-auto">
      {/* Lista con scroll interno */}
    </CommandList>
  </Command>
</PopoverContent>
```

**REGLA OBLIGATORIA:** El componente `RelatedSelect` debe actualizarse internamente para agregar estas clases a `PopoverContent` y `CommandList`.

#### 5. Z-index correcto en Cards
```tsx
// ✅ Cards que contienen Selects deben tener z-index base
<Card className="relative z-10">
  <CardContent className="p-4">
    <Select>...</Select>
  </CardContent>
</Card>
```

### Reglas de oro
- **NUNCA** usar `overflow-hidden` en `CardContent` que contiene Selects/RelatedSelect
- **SIEMPRE** usar `max-h-[300px] overflow-y-auto` en `SelectContent` para listas largas
- **SIEMPRE** usar `max-h-[400px] overflow-y-auto` en `PopoverContent` (RelatedSelect con useCombobox)
- **SIEMPRE** usar `max-h-[300px] overflow-y-auto` en `CommandList` (RelatedSelect con useCombobox)
- **SIEMPRE** usar `z-10` o superior en Cards que contienen Selects si están en layouts complejos
- **VERIFICAR** que los dropdowns de RelatedSelect (que usan Combobox/Popover) puedan salirse del Card libremente

---

## 3. TOKENS DE DISEÑO (shadcn CSS variables)

> **REGLA:** Usar siempre tokens CSS de shadcn. NUNCA `text-gray-900`, `bg-white`, `border-gray-300`.

### Colores semánticos
```
text-foreground          → texto principal
text-muted-foreground    → texto secundario / labels opcionales
text-destructive         → errores
bg-background            → fondo de página
bg-card                  → fondo de card
bg-muted                 → fondos de inputs readonly / disabled
border                   → bordes estándar
border-input             → borde de inputs
ring                     → focus ring
primary                  → botón principal
```

### Tipografía (usando tokens)
```
text-2xl font-bold tracking-tight   → Título de página (Heading del template)
text-lg font-semibold               → Título de sección dentro del form
text-sm font-medium                 → Label de campo
text-sm text-muted-foreground       → Descripción / hint de campo
text-xs text-muted-foreground       → Metadata, contadores
```

---

## 4. SISTEMA DE ESPACIADO (escala 4px/8px)

```
space-y-2  = 8px   → entre Label e Input (SIEMPRE)
space-y-4  = 16px  → entre grupos de campos simples
space-y-6  = 24px  → entre secciones dentro de una card
space-y-8  = 32px  → entre secciones principales del formulario
gap-4      = 16px  → gap de todos los grids (SIEMPRE gap-4, nunca gap-2 o gap-3)
```

**Padding de contenedores:**
```
p-4 sm:p-5 lg:p-6   → CardContent, siempre responsive
p-4 sm:p-6 lg:p-8   → Wrapper de página (cuando NO se usa PageContainer)
```

---

## 5. GRID SYSTEM (Mobile-First 12 columnas)

### Regla de oro: siempre `grid-cols-1` → `sm:grid-cols-2` → `lg:grid-cols-4`

> 🔴 **REGLA CRÍTICA 1 - PROPORCIÓN:** El campo principal NUNCA debe superar el **50%** del ancho de la fila. Usar `lg:col-span-2` de `lg:grid-cols-4` (= 50%) — NUNCA `lg:col-span-3` (= 75%) que aplasta los campos hermanos.

> 🔴 **REGLA CRÍTICA 2 - UN CAMPO, UN WRAPPER:** Cada campo (`Label` + `Input`) **DEBE** estar en su propio div `<div className="space-y-2">` que sea hijo **DIRECTO** del grid. NUNCA agrupes múltiples campos verticalmente dentro de una sola celda del grid (eso rompe la alineación horizontal).

```tsx
// ✅ CORRECTO: Cada campo es hijo directo del grid
<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
  <div className="sm:col-span-2 lg:col-span-2 space-y-2"> {/* 50% */}
    <Label>Item Code</Label>
    <Input />
  </div>
  <div className="space-y-2"> {/* 25% */}
    <Label>Warehouse</Label>
    <Input />
  </div>
</div>

// ❌ INCORRECTO: Agrupar campos verticalmente en una columna (Causa desalineación)
<div className="grid grid-cols-2 gap-4">
  <div className="col-span-1 space-y-4"> {/* ❌ NUNCA HAGAS ESTO */}
    <div className="space-y-2"><Label>Item Code</Label><Input /></div>
    <div className="space-y-2"><Label>Descripción</Label><Input /></div>
  </div>
  <div className="col-span-1 space-y-4">
    <div className="space-y-2"><Label>Almacén</Label><Input /></div>
    <div className="space-y-2"><Label>Cantidad</Label><Input /></div>
  </div>
</div>
```

### Asignación de ancho por tipo de campo (basado en `lg:grid-cols-4`)
| Tipo de campo | Clase responsive | Proporción resultante en lg |
|--------------|-----------------|-----------------------------|
| Campo principal (supplier, item_code) | `sm:col-span-2 lg:col-span-2` | 50% (2 de 4 cols) |
| Campos numéricos / Fechas / Almacén | `col-span-1` | 25% (1 de 4 cols) |
| Textarea, descripción larga | `col-span-full` | 100% |

### ❌ Evitar siempre
```tsx
md:grid-cols-2          // salta breakpoint sm (640-768px queda en 1 col)
xl:grid-cols-6          // ❌ PROHIBIDO. 6 columnas deja muy poco espacio (16%) y rompe comboboxes
gap-2 / gap-3           // usar siempre gap-4
flex items-center       // ❌ No usar flex para campos lado a lado, usar SIEMPRE grid
```

---

## 6. PATRONES DE FORMULARIOS

### Principio de distribución horizontal

> **REGLA:** Los formularios crecen en **horizontal primero**, vertical después.  
> Usar grids densos (`lg:grid-cols-4`, `xl:grid-cols-6`) para empaquetar campos en filas.  
> Cuando hay múltiples secciones, ponerlas en **dos columnas de Cards** una al lado de la otra.

```
// ✅ Dos secciones juntas (NO apiladas)
[─── Sección A ───────────] [─── Sección B ────────────]
[  campo   campo   campo  ] [  campo   campo   campo   ]
[  campo   campo   campo  ] [  campo   campo            ]

// ❌ Secciones apiladas (evitar)
[─── Sección A ────────────────────────────────────────]
[─── Sección B ────────────────────────────────────────]
[─── Sección C ────────────────────────────────────────]
```

---

### 6.1 Patrón — Formulario compacto (1 sección, ≤ 8 campos)

```tsx
'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { IconArrowLeft } from '@tabler/icons-react';

export default function FormPage() {
  const router = useRouter();
  const { t } = useTranslation(['namespace', 'common']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      // await service.create(formData)
      toast.success(t('common:saved_successfully'));
      router.push('/dashboard/.../listado');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageContainer scrollable>
      <div className="max-w-6xl mx-auto space-y-4">

        {/* Navegación */}
        <div className="flex items-center gap-2">
          <Link href="/dashboard/.../listado">
            <Button variant="ghost" size="sm" className="min-h-[44px]">
              <IconArrowLeft className="mr-2 h-4 w-4" />
              {t('common:back')}
            </Button>
          </Link>
        </div>

        {/* Card única — formulario compacto */}
        <Card>
          <CardHeader>
            <CardTitle>{t('namespace.new_title')}</CardTitle>
            <p className="text-sm text-muted-foreground">{t('namespace.new_description')}</p>
          </CardHeader>
          <Separator />
          <CardContent className="p-4 sm:p-5 lg:p-6">
            <form onSubmit={handleSubmit} className="space-y-6">

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* Fila 1: campo principal (50%) + 2 secundarios (25% c/u) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                  <Label htmlFor="main_field">{t('namespace.main_field')} <span className="text-destructive">*</span></Label>
                  <Input id="main_field" className="min-h-[44px]" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="date">{t('common:date')} <span className="text-destructive">*</span></Label>
                  <Input id="date" type="date" className="min-h-[44px]" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="schedule_date">{t('common:delivery_date')}</Label>
                  <Input id="schedule_date" type="date" className="min-h-[44px]" />
                </div>
              </div>

              {/* Fila 2: 4 campos iguales (25% c/u) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="field_a">{t('namespace.field_a')}</Label>
                  <Input id="field_a" className="min-h-[44px]" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="field_b">{t('namespace.field_b')}</Label>
                  <Input id="field_b" className="min-h-[44px]" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="field_c">{t('namespace.field_c')}</Label>
                  <Input id="field_c" className="min-h-[44px]" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="field_d">{t('namespace.field_d')}</Label>
                  <Input id="field_d" className="min-h-[44px]" />
                </div>
              </div>

              {/* Fila 3: textarea ancho completo */}
              <div className="space-y-2">
                <Label htmlFor="notes">{t('common:notes')}</Label>
                <Textarea id="notes" className="min-h-[80px]" />
              </div>

              {/* Botones */}
              <div className="flex justify-end gap-4 pt-2">
                <Link href="/dashboard/.../listado">
                  <Button type="button" variant="outline" className="min-h-[44px]">
                    {t('common:cancel')}
                  </Button>
                </Link>
                <Button type="submit" disabled={loading} className="min-h-[44px]">
                  {loading ? t('common:loading') : t('common:save')}
                </Button>
              </div>

            </form>
          </CardContent>
        </Card>

      </div>
    </PageContainer>
  );
}
```

---

### 6.1b Patrón — Formulario con 2 secciones (layout horizontal de Cards)

> Cuando el formulario tiene 2 grupos de campos distintos, **colocarlos lado a lado** en lugar de apilarlos.

```tsx
<PageContainer scrollable>
  <div className="max-w-6xl mx-auto space-y-4">

    {/* Navegación */}
    <div className="flex items-center gap-2">
      <Link href="/dashboard/.../listado">
        <Button variant="ghost" size="sm" className="min-h-[44px]">
          <IconArrowLeft className="mr-2 h-4 w-4" />
          {t('common:back')}
        </Button>
      </Link>
    </div>

    <form onSubmit={handleSubmit} className="space-y-4">

      {error && (
        <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
      )}

      {/* Dos secciones lado a lado */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* Card izquierda — Sección Principal */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t('namespace.section_main')}</CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="p-4 sm:p-5 lg:p-6 space-y-4">
            {/* campo principal ocupa 100% de su card */}
            <div className="space-y-2">
              <Label htmlFor="main_field">{t('namespace.main_field')} <span className="text-destructive">*</span></Label>
              <Input id="main_field" className="min-h-[44px]" required />
            </div>
            {/* dos campos iguales dentro de la card */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="date">{t('common:date')} <span className="text-destructive">*</span></Label>
                <Input id="date" type="date" className="min-h-[44px]" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="schedule_date">{t('common:delivery_date')}</Label>
                <Input id="schedule_date" type="date" className="min-h-[44px]" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">{t('common:notes')}</Label>
              <Textarea id="notes" className="min-h-[80px]" />
            </div>
          </CardContent>
        </Card>

        {/* Card derecha — Sección Secundaria */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t('namespace.section_details')}</CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="p-4 sm:p-5 lg:p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="field_a">{t('namespace.field_a')}</Label>
                <Input id="field_a" className="min-h-[44px]" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="field_b">{t('namespace.field_b')}</Label>
                <Input id="field_b" className="min-h-[44px]" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="field_c">{t('namespace.field_c')}</Label>
                <Input id="field_c" className="min-h-[44px]" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="field_d">{t('namespace.field_d')}</Label>
                <Input id="field_d" className="min-h-[44px]" />
              </div>
            </div>
          </CardContent>
        </Card>

      </div>

      {/* Botones SIEMPRE al final, fuera de las cards */}
      <div className="flex justify-end gap-4">
        <Link href="/dashboard/.../listado">
          <Button type="button" variant="outline" className="min-h-[44px]">
            {t('common:cancel')}
          </Button>
        </Link>
        <Button type="submit" disabled={loading} className="min-h-[44px]">
          {loading ? t('common:loading') : t('common:save')}
        </Button>
      </div>

    </form>
  </div>
</PageContainer>
```

---

### 6.2 Patrón — Campo individual (átomo reutilizable) — referencia

```tsx
// ✅ Todo campo sigue esta estructura
<div className="space-y-2">
  <Label htmlFor="field_id">
    {t('label')} {required && <span className="text-destructive">*</span>}
  </Label>
  <Input
    id="field_id"
    className="min-h-[44px]"
    required={required}
  />
  {/* Opcional: hint */}
  <p className="text-xs text-muted-foreground">{t('hint')}</p>
</div>
```

### 6.3 Patrón — Lista de items repetibles (tabla dinámica)

> 🔴 **REGLA CRÍTICA:** Para items con muchos campos (como en facturas o recepciones), **DIVIDE EN VARIOS GRIDS LÓGICOS** dentro del Card. NO intentes meter 6-8 campos en un solo `grid-cols-6`. Cada grid debe tener máximo 4 columnas para garantizar que los Selects y Textos largos tengan espacio.

```tsx
{/* Header de la sección con botón Agregar */}
<div className="flex justify-between items-center mb-4">
  <h3 className="text-lg font-semibold">{t('items')}</h3>
  <Button type="button" onClick={addItem} size="sm" className="min-h-[44px]">
    <IconPlus className="mr-2 h-4 w-4" /> {t('common:add')}
  </Button>
</div>

{/* Items — Card por cada item */}
<div className="space-y-4">
  {items.map((item, index) => (
    <Card key={index} className="border border-border">
      <CardContent className="p-4 sm:p-5">
        {/* Cabecera del Item con botón eliminar */}
        <div className="flex justify-between items-center mb-4">
          <span className="text-sm font-semibold text-muted-foreground">
            {t('item')} {index + 1}
          </span>
          <Button 
            type="button" 
            onClick={() => removeItem(index)}
            variant="ghost" 
            size="sm" 
            className="min-h-[44px] text-destructive hover:bg-destructive/10"
          >
            <IconTrash className="h-4 w-4" />
          </Button>
        </div>

        {/* Fila 1 Lógica: Identificación (Códigos y Descripciones largas) */}
        {/* Usamos un grid separado para esta fila */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <div className="sm:col-span-2 lg:col-span-2 space-y-2">
            <RelatedSelect label={t('item_code')} entityType="item" required useCombobox />
          </div>
          <div className="sm:col-span-2 lg:col-span-2 space-y-2">
            <Label>{t('description')}</Label>
            <Input className="min-h-[44px]" />
          </div>
        </div>

        {/* Fila 2 Lógica: Cantidades y Logística */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <div className="space-y-2">
            <RelatedSelect label={t('warehouse')} entityType="warehouse" required />
          </div>
          <div className="space-y-2">
            <Label>{t('qty')} <span className="text-destructive">*</span></Label>
            <NumberInput decimals={0} required />
          </div>
          <div className="space-y-2">
            <Label>{t('uom')}</Label>
            <Input className="min-h-[44px]" />
          </div>
          <div className="space-y-2">
            <Label>{t('stock_uom')}</Label>
            <Input className="min-h-[44px]" />
          </div>
        </div>

        {/* Fila 3 Lógica: Finanzas / Detalles Adicionales (Lectura o Cálculos) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-2">
            <Label>{t('rate')}</Label>
            <NumberInput decimals={2} />
          </div>
          <div className="space-y-2">
            <Label>{t('amount')}</Label>
            <Input readOnly className="bg-muted cursor-not-allowed min-h-[44px]" />
          </div>
          <div className="space-y-2">
            <Label>{t('discount_pct')}</Label>
            <NumberInput decimals={2} />
          </div>
          <div className="space-y-2">
            <Label>{t('weight_per_unit')}</Label>
            <NumberInput decimals={3} />
          </div>
        </div>

      </CardContent>
    </Card>
  ))}
</div>
```

---

### 6.4 Patrón — Formulario largo con Tabs (4+ secciones)

> Cuando el formulario tiene 4 o más secciones, usar `Tabs` para no crear una página infinita.

```tsx
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

<Card>
  <CardHeader>
    <CardTitle>{t('namespace.new_title')}</CardTitle>
  </CardHeader>
  <Separator />
  <CardContent className="p-4 sm:p-5 lg:p-6">
    <Tabs defaultValue="principal">
      <TabsList className="mb-6">
        <TabsTrigger value="principal">{t('namespace.section_main')}</TabsTrigger>
        <TabsTrigger value="detalles">{t('namespace.section_details')}</TabsTrigger>
        <TabsTrigger value="adicional">{t('namespace.section_extra')}</TabsTrigger>
      </TabsList>

      <TabsContent value="principal" className="space-y-4">
        {/* Campos de la sección principal */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* ... */}
        </div>
      </TabsContent>

      <TabsContent value="detalles" className="space-y-4">
        {/* Campos de detalle */}
      </TabsContent>

      <TabsContent value="adicional" className="space-y-4">
        {/* Campos adicionales */}
      </TabsContent>
    </Tabs>

    {/* Botones siempre visibles, fuera de los tabs */}
    <div className="flex justify-end gap-4 pt-6 border-t mt-6">
      <Button type="button" variant="outline" className="min-h-[44px]">{t('common:cancel')}</Button>
      <Button type="submit" disabled={loading} className="min-h-[44px]">
        {loading ? t('common:loading') : t('common:save')}
      </Button>
    </div>
  </CardContent>
</Card>
```

---

### Tabla de decisión: ¿Qué patrón usar?

| Secciones | Campos totales | Patrón recomendado |
|-----------|---------------|--------------------|
| 1 sección | ≤ 12 campos | **6.1** — Card única con grids densos |
| 2 secciones | cualquier | **6.1b** — Dos Cards lado a lado (`lg:grid-cols-2`) |
| 3+ secciones | cualquier | **6.1b** extendido o **6.4 Tabs** |
| Formulario + tabla items | cualquier | Card principal (6.1b) + tabla dinámica (6.3) |

> ❌ **Nunca** usar `Collapsible` para ocultar campos — todo debe ser visible y accesible.

---

## 7. ESTADOS Y FEEDBACK

### 7.1 Loading (carga de datos al entrar)
```tsx
// Con PageContainer — usar isLoading prop
<PageContainer isLoading={loading} pageTitle="...">
  {children}
</PageContainer>

// Manual con Skeleton
<div className="space-y-4">
  <Skeleton className="h-10 w-full" />
  <Skeleton className="h-10 w-2/3" />
  <Skeleton className="h-10 w-1/2" />
</div>
```

### 7.2 Error de formulario
```tsx
{error && (
  <Alert variant="destructive">
    <AlertDescription>{error}</AlertDescription>
  </Alert>
)}
```

### 7.3 Éxito → toast
```tsx
import { toast } from 'sonner';
toast.success('Guardado correctamente');
toast.error('Error al guardar');
```

### 7.4 Estado del documento (Badge)
```tsx
import { Badge } from '@/components/ui/badge';

const statusVariant = {
  Draft: 'secondary',
  Submitted: 'default',
  Cancelled: 'destructive',
} as const;

<Badge variant={statusVariant[status]}>{t(`status.${status}`)}</Badge>
```

### 7.5 Botón con loading
```tsx
<Button type="submit" disabled={loading} className="min-h-[44px]">
  {loading ? (
    <><IconLoader className="mr-2 h-4 w-4 animate-spin" />{t('common:saving')}</>
  ) : t('common:save')}
</Button>
```

---

## 8. ACCESIBILIDAD Y TOUCH TARGETS

- Todo elemento interactivo: `min-h-[44px]` (iOS/Android standard)
- `htmlFor` en `Label` siempre vinculado al `id` del input
- Campos requeridos: `required` en el input + `*` visual en label
- Campos readonly: `readOnly` + `className="bg-muted cursor-not-allowed"`
- Campos disabled: `disabled` (shadcn aplica `opacity-50` automáticamente)
- Todas las imágenes con `alt`
- Color no es el único indicador de estado (usar iconos + texto)

---

## 9. DARK MODE

Shadcn soporta dark mode automáticamente via tokens CSS. Reglas:
- **NUNCA** usar `bg-white` o `text-black` → usar `bg-background` y `text-foreground`
- **NUNCA** usar `bg-gray-50` → usar `bg-muted`
- **NUNCA** usar `border-gray-200` → usar `border`
- Los componentes shadcn son dark-mode nativos. Respetar sus clases internas.

---

## 10. CHECKLIST PRE-ENTREGA

Antes de entregar cualquier formulario, verificar:

**Estructura y Grid:**
- [ ] Usa `PageContainer` como wrapper de la página
- [ ] NINGUNA celda del grid contiene múltiples campos apilados (`<div className="space-y-2">` es exclusivo por campo)
- [ ] Usa `Card + CardContent` para el formulario
- [ ] `Separator` entre `CardHeader` y `CardContent`
- [ ] `CardHeader` tiene `CardTitle` + descripción (`text-muted-foreground`)

**Espaciado:**
- [ ] Form usa `space-y-8` entre secciones
- [ ] Cada sección usa `space-y-6`
- [ ] Cada campo usa `space-y-2` (label → input)
- [ ] Todos los grids usan `gap-4` (nunca `gap-2` o `gap-3`)
- [ ] Breakpoints correctos: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`
- [ ] Campo principal usa `sm:col-span-2 lg:col-span-2` (50%), NO `lg:col-span-3` (75%)
- [ ] `CardContent` usa `p-4 sm:p-5 lg:p-6`

**Componentes:**
- [ ] Todo input/select/botón tiene `min-h-[44px]`
- [ ] Todos los inputs, Selects y RelatedSelects ocupan todo el ancho (`w-full` garantizado sin flex que los aplaste)
- [ ] Labels top-aligned con `htmlFor` correcto
- [ ] Usa `Textarea` (shadcn), no `<textarea>` nativo
- [ ] Usa `Select` (shadcn), no `<select>` nativo
- [ ] Cards de items tienen `border`

**Overflow y Z-Index (Crítico para Selects):**
- [ ] Cards que contienen Selects/RelatedSelect NO tienen `overflow-hidden` en CardContent
- [ ] SelectContent tiene `max-h-[300px] overflow-y-auto` para listas largas
- [ ] Cards con Selects tienen `z-10` o superior si están en layouts complejos
- [ ] Dropdowns de RelatedSelect pueden salirse del Card libremente (no se cortan)
- [ ] PopoverContent (RelatedSelect con useCombobox) tiene `max-h-[400px] overflow-y-auto`
- [ ] CommandList (RelatedSelect con useCombobox) tiene `max-h-[300px] overflow-y-auto`

**Tokens y colores:**
- [ ] Sin `text-gray-*`, `bg-white`, `border-gray-*`
- [ ] Usa `text-foreground`, `text-muted-foreground`, `bg-muted`, `border`

**Estados:**
- [ ] `Alert` de error siempre al inicio del form
- [ ] Botón submit con estado `disabled={loading}`
- [ ] `toast.success()` tras guardar exitosamente
- [ ] Loading de datos con `Skeleton` o `PageContainer isLoading`
- [ ] Campos `required` tienen `*` en label

**i18n:**
- [ ] Sin strings hardcoded — todo pasa por `t()`
- [ ] Namespace correcto al importar `useTranslation`

---

## 📁 REFERENCIAS DEL PROYECTO

```
Componentes UI:      c:\ERP\frontend\src\components\ui\
Layout:              c:\ERP\frontend\src\components\layout\
Páginas Compras:     c:\ERP\frontend\src\app\dashboard\compras\
Features Compras:    c:\ERP\frontend\src\features\compras\
Locales:             c:\ERP\frontend\src\locales\

URLs de referencia:
  http://localhost:3001/dashboard/compras/ordenes/nueva
  http://localhost:3001/dashboard/compras/ordenes/actualizar/[id]
  http://localhost:3001/dashboard/compras/recepciones/nueva
```
