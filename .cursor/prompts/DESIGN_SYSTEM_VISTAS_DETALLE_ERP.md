# DESIGN SYSTEM — ERP Vistas de Detalle (con Impresión)
**Versión 1.1 | Basado en Design System v2.1 | Última actualización: 2026-04-15**

---

## 1. DIFERENCIAS CLAVE: Vista Detalle vs Formulario

| Aspecto | Formulario | Vista Detalle |
|---------|-----------|---------------|
| Propósito | Captura de datos | Consulta y visualización |
| Campos | `Input`, `Select`, `Textarea` | `<p>` con label + valor |
| Acciones | `submit`, `cancel` | `editar`, `cancelar doc`, `imprimir` |
| Inputs | `min-h-[44px]` | No aplica |
| Patrón de campo | `space-y-2` + `Label` + `Input` | `<p>` label + `<p>` valor |
| Impresión | No aplica | Botón "Imprimir" + `@media print` |

---

## 2. PATRÓN DE CAMPO EN VISTA DETALLE

```tsx
// ✅ Patrón estándar de campo en vista detalle
<div>
  <p className="text-sm text-muted-foreground">{t('namespace.field_label')}</p>
  <p className="font-semibold">{value}</p>
</div>

// ✅ Campo condicional (solo si tiene valor)
{order.field && (
  <div>
    <p className="text-sm text-muted-foreground">{t('namespace.field_label')}</p>
    <p className="font-semibold">{order.field}</p>
  </div>
)}

// ✅ Campo numérico con formato
{order.amount && (
  <div>
    <p className="text-sm text-muted-foreground">{t('namespace.amount')}</p>
    <p className="font-semibold">{formatNumber(order.amount)}</p>
  </div>
)}

// ✅ Campo de estado con Badge
<div>
  <p className="text-sm text-muted-foreground">{t('namespace.status')}</p>
  <Badge variant={statusVariant[order.status]}>{t(`namespace.${order.status.toLowerCase()}`)}</Badge>
</div>

// ✅ Campo texto largo (observaciones, descripción)
{order.terms && (
  <div>
    <p className="text-sm text-muted-foreground mb-1">{t('namespace.terms')}</p>
    <p className="text-sm bg-muted p-3 rounded">{order.terms}</p>
  </div>
)}
```

---

## 3. SISTEMA DE IMPRESIÓN

### Estrategia: `window.print()` + Tailwind `print:` variants + CSS global

> **Por qué esta estrategia:** Sin dependencias externas, funciona en todos los navegadores modernos.  
> Tailwind CSS 4 tiene variantes `print:` nativas para control granular por elemento.

---

### 3.1 ⚠️ FIX CRÍTICO — Página imprime en blanco

**Causa raíz:** `PageContainer scrollable` usa `ScrollArea` de Radix UI.  
`ScrollArea` tiene `overflow: hidden` + `height: calc(100dvh-52px)` → al imprimir, el contenido se recorta a la altura visible de pantalla → **página en blanco**.

**Solución obligatoria en `globals.css`:**

```css
/* FIX CRÍTICO: Expandir ScrollArea al imprimir */
[data-slot='scroll-area'] {
  overflow: visible !important;
  height: auto !important;
  max-height: none !important;
}
[data-slot='scroll-area-viewport'] {
  overflow: visible !important;
  height: auto !important;
  max-height: none !important;
}
[data-slot='scroll-area-scrollbar'] {
  display: none !important;
}
```

> ❌ **NUNCA usar** `[data-radix-scroll-area-viewport] > div:first-child { display: none }` — ese selector oculta el **contenido**, no el scrollbar.

---

### 3.2 CSS Global completo — `globals.css`

> **Archivo:** `c:\ERP\frontend\src\styles\globals.css`

```css
@media print {

  /* ── 0. FIX DEFINITIVO BLANCO: Reseteo de alturas de todo el layout ── 
     Next.js y Shadcn usan h-screen y flexbox que colapsan en impresión. */
  html, body, [data-slot='sidebar-wrapper'], [data-slot='sidebar-inset'], main {
    height: auto !important;
    min-height: auto !important;
    max-height: none !important;
    overflow: visible !important;
    display: block !important; /* Quitar flex para evitar recortes de página */
  }

  /* ── 1. Ocultar chrome del template ── */
  aside,
  nav,
  [data-slot='sidebar'],
  [data-slot='sidebar-inset'] > header {
    display: none !important;
  }

  /* ── 2. FIX CRÍTICO: ScrollArea en impresión ── */
  [data-slot='scroll-area'] {
    overflow: visible !important;
    height: auto !important;
    max-height: none !important;
  }
  [data-slot='scroll-area-viewport'] {
    overflow: visible !important;
    height: auto !important;
    max-height: none !important;
  }
  [data-slot='scroll-area-scrollbar'] {
    display: none !important;
  }

  /* ── 3. Configuración del papel A4 ── */
  @page {
    margin: 15mm 12mm 15mm 12mm;
    size: A4 portrait;
  }

  /* ── 4. Reset general ── */
  body {
    background: white !important;
    color: black !important;
    font-size: 10pt;
    line-height: 1.4;
  }

  /* ── 5. Quitar padding del PageContainer ── */
  .flex.flex-1.flex-col.p-4,
  [class*='p-4'][class*='md:px-6'] {
    padding: 0 !important;
  }

  /* ── 6. Cards: sin sombra, borde sutil ── */
  [data-slot='card'],
  .card {
    box-shadow: none !important;
    border: 1px solid #ccc !important;
    background: white !important;
    break-inside: avoid;
  }

  /* ── 7. Evitar corte de bloques ── */
  .print-no-break {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  /* ── 8. Tipografía negra ── */
  h1, h2, h3, h4, p, span, td, th {
    color: black !important;
  }
  .text-muted-foreground {
    color: #555 !important;
  }

  /* ── 9. Fondos sutiles ── */
  .bg-muted {
    background: #f5f5f5 !important;
  }

  /* ── 10. Links sin decoración ── */
  a {
    text-decoration: none !important;
    color: black !important;
  }
}
```

---

### 3.3 Función `handlePrint`

```tsx
const handlePrint = () => window.print();
```

---

### 3.4 Utilidades Tailwind para impresión

```
print:hidden              → Ocultar en impresión (botones, nav, sección auditoría)
hidden print:block        → Mostrar SOLO en impresión (header formal, logo, footer firmas)
print:text-black          → Forzar texto negro
print:bg-white            → Forzar fondo blanco
print:border-black        → Borde visible en impresión
print:grid-cols-2             → Forzar grid de 2 columnas en impresión A4
print:max-w-full print:w-full print:m-0 → Forzar ocupar todo el ancho del papel
print:gap-3               → Reducir espaciados en impresión
print:shadow-none         → Quitar sombras para ahorrar tinta
print-no-break            → (Custom global) Evita corte de página en medio del elemento
```

---

## 4. ESTRUCTURA COMPLETA — Vista Detalle con Impresión

```tsx
'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  IconArrowLeft,
  IconEdit,
  IconPrinter,
  IconX,
} from '@tabler/icons-react';

// Variantes de Badge por estado
const statusVariant: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  Draft: 'secondary',
  'To Receive and Bill': 'default',
  'To Bill': 'outline',
  Completed: 'default',
  Cancelled: 'destructive',
  Submitted: 'default',
};

// Función de formato de número
const formatNumber = (n?: number) =>
  n !== undefined ? n.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—';

export default function DetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { t } = useTranslation(['namespace', 'common']);

  const [order, setOrder] = useState<YourType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await yourService.getOne(id);
        setOrder(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('common:error'));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  const handlePrint = () => window.print();

  if (loading) {
    return (
      <PageContainer>
        <div className="max-w-6xl mx-auto space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (error || !order) {
    return (
      <PageContainer>
        <div className="max-w-6xl mx-auto">
          <Alert variant="destructive">
            <AlertDescription>{error ?? t('namespace.not_found')}</AlertDescription>
          </Alert>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer scrollable>
      <div className="w-full max-w-6xl mx-auto space-y-6 print:max-w-full print:w-full print:m-0 print:p-0">

        {/* ─── NAVEGACIÓN Y ACCIONES ─────────────────────────────────
             print:hidden → todo este bloque desaparece al imprimir     */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:hidden">

          {/* Volver */}
          <Link href="/dashboard/.../listado">
            <Button variant="ghost" size="sm" className="min-h-[44px]">
              <IconArrowLeft className="mr-2 h-4 w-4" />
              {t('common:back')}
            </Button>
          </Link>

          {/* Acciones principales */}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="min-h-[44px]"
            >
              <IconPrinter className="mr-2 h-4 w-4" />
              {t('common:print')}
            </Button>
            <Link href={`/dashboard/.../actualizar/${id}`}>
              <Button variant="outline" size="sm" className="min-h-[44px]">
                <IconEdit className="mr-2 h-4 w-4" />
                {t('common:edit')}
              </Button>
            </Link>
            <Button
              variant="destructive"
              size="sm"
              className="min-h-[44px]"
              onClick={() => { /* cancelar documento */ }}
            >
              <IconX className="mr-2 h-4 w-4" />
              {t('namespace.cancel_order')}
            </Button>
          </div>

        </div>

        {/* ─── HEADER PROFESIONAL DE IMPRESIÓN ──────────────────────
             SOLO visible al imprimir. Incluye logo + info del doc.
             Logo ubicado en: /public/logo-real.png               */}
        <div className="hidden print:block mb-6 pb-4 border-b-2 border-black">
          <div className="flex justify-between items-start">

            {/* Logo de la empresa */}
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-real.png"
                alt="Logo empresa"
                className="h-14 w-auto object-contain"
              />
            </div>

            {/* Datos del documento */}
            <div className="text-right">
              <h1 className="text-xl font-bold text-black uppercase tracking-wide">
                {t('namespace.detail_title')}
              </h1>
              <p className="text-base font-semibold text-black mt-1">{order.name}</p>
              <p className="text-sm text-gray-500 mt-1">
                {t('common:printed_on')}: {new Date().toLocaleDateString('es-CO', {
                  year: 'numeric', month: 'long', day: 'numeric'
                })}
              </p>
              <p className="text-sm font-medium text-black">
                {t('namespace.status')}: {order.status}
              </p>
            </div>

          </div>
        </div>

        {/* ─── SECCIÓN PRINCIPAL ─────────────────────────────────────
             Patrón 6.1b: dos Cards lado a lado                        */}
        <div className="grid grid-cols-1 lg:grid-cols-2 print:grid-cols-2 gap-4 print:gap-6">

          {/* Card izquierda — Info del documento */}
          <Card className="print-no-break">
            <CardHeader className="pb-3 print:pb-2">
              <CardTitle className="text-base">{t('namespace.information')}</CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="p-4 sm:p-5 lg:p-6 print:p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 print:gap-3">

                <div className="sm:col-span-2">
                  <p className="text-sm text-muted-foreground print:text-gray-600">{t('namespace.id')}</p>
                  <p className="font-semibold print:text-black">{order.name}</p>
                </div>

                <div>
                  <p className="text-sm text-muted-foreground print:text-gray-600">{t('namespace.status')}</p>
                  <Badge
                    variant={statusVariant[order.status] ?? 'secondary'}
                    className="print:hidden"
                  >
                    {t(`namespace.${order.status?.toLowerCase().replace(/ /g, '_')}`)}
                  </Badge>
                  {/* En impresión: texto plano en vez del badge */}
                  <p className="hidden print:block font-semibold print:text-black">{order.status}</p>
                </div>

                <div>
                  <p className="text-sm text-muted-foreground print:text-gray-600">{t('namespace.date')}</p>
                  <p className="font-semibold print:text-black">{order.transaction_date}</p>
                </div>

                {/* Agregar más campos del lado izquierdo */}
              </div>
            </CardContent>
          </Card>

          {/* Card derecha — Info del proveedor / referencia */}
          <Card className="print-no-break">
            <CardHeader className="pb-3 print:pb-2">
              <CardTitle className="text-base">{t('namespace.supplier_info')}</CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="p-4 sm:p-5 lg:p-6 print:p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 print:gap-3">
                {/* Campos del lado derecho */}
              </div>
            </CardContent>
          </Card>

        </div>

        {/* ─── SECCIÓN FINANCIERA ────────────────────────────────────
             Una sola card ancho completo con grid de 4 columnas        */}
        <Card className="print-no-break">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t('namespace.financial_info')}</CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="p-4 sm:p-5 lg:p-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {/* Campos financieros */}
            </div>
          </CardContent>
        </Card>

        {/* ─── ÍTEMS ─────────────────────────────────────────────────
             Cada item usa print-no-break para no cortarse             */}
        <div>
          <h3 className="font-semibold mb-4 print:mb-2 print:text-black">{t('namespace.items')}</h3>
          <div className="space-y-3 print:space-y-2">
            {order.items.map((item, index) => (
              <Card key={index} className="border print-no-break print:shadow-none">
                <CardContent className="p-4 print:p-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4 gap-4 print:gap-2">
                    {/* Campos del item */}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* ─── INFORMACIÓN ADICIONAL ──────────────────────────────── */}
        <Card className="print-no-break">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t('namespace.additional_info')}</CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="p-4 sm:p-5 lg:p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Campos adicionales */}
            </div>
          </CardContent>
        </Card>

        {/* ─── AUDITORÍA ─────────────────────────────────────────────
             En impresión puede mostrarse o no según necesidad          */}
        <Card className="print:hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t('namespace.audit_info')}</CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="p-4 sm:p-5 lg:p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {order.creation && (
                <div>
                  <p className="text-sm text-muted-foreground">{t('namespace.creation')}</p>
                  <p className="font-semibold">{order.creation}</p>
                </div>
              )}
              {order.owner && (
                <div>
                  <p className="text-sm text-muted-foreground">{t('namespace.owner')}</p>
                  <p className="font-semibold">{order.owner}</p>
                </div>
              )}
              {order.modified && (
                <div>
                  <p className="text-sm text-muted-foreground">{t('namespace.modified')}</p>
                  <p className="font-semibold">{order.modified}</p>
                </div>
              )}
              {order.modified_by && (
                <div>
                  <p className="text-sm text-muted-foreground">{t('namespace.modified_by')}</p>
                  <p className="font-semibold">{order.modified_by}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* ─── MONTO EN LETRAS ─────────────────────────────────────── */}
        {order.in_words && (
          <div className="print-no-break">
            <p className="text-sm text-muted-foreground mb-2 print:text-gray-600">{t('namespace.in_words')}</p>
            <p className="text-sm bg-muted p-3 rounded print:bg-white print:border print:border-black">
              {order.in_words}
            </p>
          </div>
        )}

        {/* ─── FOOTER DE IMPRESIÓN ───────────────────────────────────
             Solo visible al imprimir                                   */}
        <div className="hidden print:block mt-8 pt-4 border-t border-black">
          <div className="grid grid-cols-3 gap-8 text-sm text-gray-600 text-center">
            <div>
              <div className="border-t border-black pt-2 mt-8">
                {t('common:print_signature_1')}
              </div>
            </div>
            <div>
              <div className="border-t border-black pt-2 mt-8">
                {t('common:print_signature_2')}
              </div>
            </div>
            <div>
              <div className="border-t border-black pt-2 mt-8">
                {t('common:print_signature_3')}
              </div>
            </div>
          </div>
        </div>

      </div>
    </PageContainer>
  );
}
```

---

## 5. CSS GLOBAL — `src/styles/globals.css`

> ⚠️ **Ya implementado** en el archivo real del proyecto.  
> Ver sección 3.2 para el CSS completo y actualizado.

> ❌ **SELECTOR PROHIBIDO** (causa página en blanco):
> ```css
> /* NUNCA USAR — oculta el contenido, no el scrollbar */
> [data-radix-scroll-area-viewport] > div:first-child { display: none }
> ```

> ✅ **SELECTOR CORRECTO** (ver sección 3.1 para el fix completo):
> ```css
> [data-slot='scroll-area'] { overflow: visible !important; height: auto !important; }
> [data-slot='scroll-area-viewport'] { overflow: visible !important; height: auto !important; }
> ```

---

## 6. TABLA DE DECISIÓN: ¿QUÉ OCULTAR EN IMPRESIÓN?

| Elemento | Clase | En pantalla | En impresión |
|----------|-------|-------------|--------------|
| Barra de navegación / acciones | `print:hidden` | ✅ Visible | ❌ Oculto |
| Header formal con logo | `hidden print:block` | ❌ Oculto | ✅ Visible |
| Sección de auditoría | `print:hidden` | ✅ Visible | ❌ Oculto |
| Footer con firmas | `hidden print:block` | ❌ Oculto | ✅ Visible |
| Badges de estado | `print:hidden` | ✅ Visible | ❌ Oculto |
| Texto plano del estado | `hidden print:block` | ❌ Oculto | ✅ Visible |
| Botones de acción | `print:hidden` | ✅ Visible | ❌ Oculto |
| Info del documento | `print-no-break` | ✅ Visible | ✅ Sin corte de página |

---

## 7. CLAVES DE TRADUCCIÓN PARA IMPRESIÓN

Agregar en el namespace `common` del archivo `locales/es/common.json`:

```json
{
  "print": "Imprimir",
  "printed_on": "Impreso el",
  "print_signature_1": "Elaborado por",
  "print_signature_2": "Revisado por",
  "print_signature_3": "Aprobado por"
}
```

---

## 8. LAYOUT VISUAL

### Vista en pantalla
```
┌──────────────────────────────────────────────────────────┐
│ ← Volver   [Imprimir] [Editar] [Cancelar/Delete]         │  ← print:hidden
├─────────────────────────────┬────────────────────────────┤
│  Información de la Orden    │  Información Financiera    │
│  Proveedor (col-span-2)     │  Total General ★           │
│  Estado    │ Moneda         │  Net Total │ Base Total     │
│  Fecha     │ F. Entrega     │  Impuestos │ Descuento      │
│  Empresa   │ Email          │  Anticipo  │ Total Qty      │
│  Incoterm  │ Transportista  │  ─────────────────────────  │
│  ─────────────────────────  │  Monto en letras           │
│  Términos / Observaciones   │                            │
├─────────────────────────────┴────────────────────────────┤
│  Info Adicional  (lista precios, descuento, serie...)    │
├──────────────────────────────────────────────────────────┤
│  Cronograma de Pagos (si aplica)                         │
├──────────────────────────────────────────────────────────┤
│  Ítems                                                    │
│  ┌─ Ítem 1 (print-no-break) ──────────────────────────┐  │
│  │  Código │ Nombre │ Grupo │ Fecha Programada        │  │
│  │  Qty    │ Rate   │ Monto │ Net Rate │ Net Amount    │  │
│  │  [Stock: Actual, Total empresa, Recibido, Devuelto]│  │
│  │  [Precios: Lista, Última compra, Cuenta gastos]    │  │
│  └─────────────────────────────────────────────────────┘  │
├──────────────────────────────────────────────────────────┤
│  Auditoría (Creado, Modificado, Owner)  ← print:hidden   │
├──────────────────────────────────────────────────────────┤
│  [Crear Recepción]  ← print:hidden                       │
└──────────────────────────────────────────────────────────┘
```

### Vista en impresión (A4)
```
┌──────────────────────────────────────────────────────────┐
│  [LOGO]              ORDEN DE COMPRA                     │  ← hidden print:block
│                      PUR-ORD-2026-00040                  │
│                      Impreso el: 15 de abril de 2026     │
│                      Estado: To Receive and Bill         │
├══════════════════════════════════════════════════════════╡  ← border-b-2
│  Información de la Orden    │  Información Financiera    │
│  ...campos sin sombra...    │  ...totales...             │
├─────────────────────────────┴────────────────────────────┤
│  Ítems (sin sombra, borde 1px #ccc)                      │
├──────────────────────────────────────────────────────────┤
│                                                           │
│  ─────────────────  ─────────────────  ─────────────────  │
│  Elaborado por      Revisado por        Aprobado por      │  ← hidden print:block
└──────────────────────────────────────────────────────────┘
```

---

## 9. CHECKLIST PRE-ENTREGA — Vista Detalle

**Estructura:**
- [ ] Usa `PageContainer scrollable` como wrapper
- [ ] Bloque de navegación/acciones con `print:hidden`
- [ ] Header profesional de impresión con `hidden print:block` (incluye logo + datos doc)
- [ ] Cards principales en layout `grid-cols-1 lg:grid-cols-2`
- [ ] `Separator` entre `CardHeader` y `CardContent`
- [ ] Footer de firmas con `hidden print:block`

**Datos:**
- [ ] Todos los campos son `<p>` label + `<p>` valor (no inputs)
- [ ] Campos opcionales usan `{field && (...)}` condicional
- [ ] Badge para estado (pantalla) + texto plano `hidden print:block` (impresión)
- [ ] Formateo de números con `toLocaleString('es-CO')`
- [ ] Fechas formateadas con `toLocaleDateString('es-CO', { year, month, day })`

**Impresión — obligatorio:**
- [ ] `[data-slot='scroll-area']` con `overflow: visible` en `globals.css` ← **FIX BLANCO**
- [ ] `[data-slot='scroll-area-viewport']` con `overflow: visible` en `globals.css`
- [ ] Botón "Imprimir" con `onClick={() => window.print()}` e `IconPrinter`
- [ ] Sidebar/nav ocultos con selectores `data-slot='sidebar'` en `globals.css`
- [ ] Clases `print:hidden` en nav, acciones y sección de auditoría
- [ ] Clase `print-no-break` en cards de items y sección de info principal
- [ ] Logo visible solo en impresión: `<img src="/logo-real.png" className="h-14 w-auto">`
- [ ] `@page { size: A4 portrait; margin: 15mm 12mm; }` en `globals.css`

**i18n:**
- [ ] Sin strings hardcoded — todo pasa por `t()`
- [ ] Claves `print`, `printed_on`, `print_signature_1/2/3` en namespace `common`
- [ ] Clave `financial_info` en namespace del módulo

---

## 10. REFERENCIAS DEL PROYECTO

```
Vista de detalle implementada (referencia canónica):
  c:\ERP\frontend\src\app\dashboard\compras\ordenes\detalle\[id]\page.tsx

Estilos globales (con @media print corregido):
  c:\ERP\frontend\src\styles\globals.css

Logo de empresa:
  c:\ERP\frontend\public\logo-real.png  →  usar como src="/logo-real.png"
  c:\ERP\frontend\public\logo.svg       →  alternativa SVG

Locales:
  c:\ERP\frontend\src\locales\es\common.json     (print, printed_on, print_signature_*)
  c:\ERP\frontend\src\locales\es\purchases.json  (financial_info, information, ...)

PageContainer (causa blank print si scrollable=true sin fix CSS):
  c:\ERP\frontend\src\components\layout\page-container.tsx

ScrollArea (usa data-slot, no data-radix-* en versión actual):
  c:\ERP\frontend\src\components\ui\scroll-area.tsx

URL de prueba:
  http://localhost:3001/dashboard/compras/ordenes/detalle/PUR-ORD-2026-00040
```
