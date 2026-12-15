# RFC-005: Módulo de Generación e Impresión de Etiquetas con Código de Barras

## 📋 Contexto del Proyecto
- **Backend BFF:** NestJS en `http://localhost:3000`
- **Frontend:** Next.js en `http://localhost:3001`
- **ERP Core:** ERPNext en `http://localhost:8000`
- **Logo real:** `C:\ERP\frontend\public\logo-real.png`
- **Colores de marca:** Primary `#8A5A19` | Secondary `#E69C24` | Dark `#3B2313`
- **🔴 REGLA NO NEGOCIABLE:** El frontend NUNCA habla directo a ERPNext. Todo pasa por el BFF.

---

## 🎯 Objetivo
Implementar generación de códigos de barras (**Code128** + **QR Code**) por producto/lote
y una pantalla de impresión de etiquetas físicas desde el frontend Next.js.

---

## 📦 Dependencias a Instalar

### BFF (NestJS):
```bash
npm i bwip-js qrcode
npm i --save-dev @types/bwip-js @types/qrcode
```

### Frontend (Next.js):
```bash
npm i react-barcode react-to-print
```

---

## 🏗️ Arquitectura

### Nuevo Módulo BFF: `src/modules/labels/`

#### Archivos a crear:
- `src/modules/labels/labels.module.ts`
- `src/modules/labels/labels.controller.ts`
- `src/modules/labels/labels.service.ts`

#### Registrar en `src/app.module.ts`:
```typescript
import { LabelsModule } from './modules/labels/labels.module';
// Agregar LabelsModule a los imports del AppModule
```

---

## 🔌 Endpoints BFF

### `GET /labels/item/:itemCode`
Obtiene datos del ítem desde ERPNext para renderizar la etiqueta.
- Usa `ErpNextClientService` internamente.
- **Respuesta:**
```json
{
  "item_code": "MP-ALM-001",
  "item_name": "Almendra Natural Premium",
  "item_group": "Frutos Secos",
  "stock_uom": "kg",
  "description": "...",
  "has_batch_no": true
}
```

### `GET /labels/barcode/:itemCode`
Genera imagen PNG Code128 del `item_code`.
- Usa la librería `bwip-js` para generar el buffer PNG en el BFF.
- **Respuesta:**
```json
{ "barcode": "data:image/png;base64,iVBORw0..." }
```

### `GET /labels/qr/:itemCode?batchNo=xxx`
Genera imagen PNG de un QR Code.
- El QR codifica el siguiente JSON:
```json
{ "item": "MP-ALM-001", "lote": "ALM-20260401", "url": "http://localhost:3001/items/MP-ALM-001" }
```
- **Respuesta:**
```json
{ "qr": "data:image/png;base64,iVBORw0..." }
```

### `POST /labels/bulk-data`
Obtiene datos + barcodes de múltiples ítems en un solo request (para impresión masiva).
- Máximo 50 ítems por request.
- **Body:**
```json
{
  "items": [
    { "item_code": "MP-ALM-001", "batch_no": "ALM-20260401", "qty": 3 },
    { "item_code": "MP-MAN-002", "batch_no": "", "qty": 1 }
  ]
}
```
- **Respuesta:** Array con datos completos + barcode + qr de cada ítem, expandido según `qty`.

---

## 🖥️ Frontend Next.js

### Páginas a crear:

#### 1. `app/dashboard/inventario/etiquetas/page.tsx`
- Buscador de ítems (llama a `GET /api/resource/item`).
- Checkbox de selección múltiple por ítem.
- Input de cantidad por ítem (default: 1, min: 1, max: 100).
- Botón **"Previsualizar Etiquetas"** → navega a `/etiquetas/print`.
- Botón **"Imprimir Todo"** → abre directamente el diálogo de impresión.
- Diseño con TailwindCSS y componentes shadcn/ui (Table, Checkbox, Input, Button).

#### 2. `app/dashboard/inventario/etiquetas/print/page.tsx`
- Recibe la lista de ítems seleccionados (via query params o sessionStorage).
- Llama a `POST /labels/bulk-data` para obtener todos los barcodes.
- Renderiza la grilla de etiquetas lista para imprimir.
- Botón **"Imprimir"** (usa `react-to-print` o `window.print()`).
- Botón **"Volver"** (oculto al imprimir con `@media print`).

### Componentes a crear:

#### `components/labels/LabelCard.tsx`
Etiqueta individual. Props:
```typescript
interface LabelCardProps {
  item_code: string;
  item_name: string;
  item_group: string;
  stock_uom: string;
  batch_no?: string;
  barcode: string;   // base64 PNG Code128
  qr: string;        // base64 PNG QR
  logoBase64: string;
  printDate: string;
}
```

#### `components/labels/LabelPrintGrid.tsx`
- Renderiza N copias de `LabelCard` expandidas por `qty`.
- Layout grilla 2 columnas para A4 con CSS `@media print`.

---

## 🎨 Diseño de la Etiqueta Física (9cm × 5cm)

```
┌──────────────────────────────────┐
│  [LOGO]    ERP FRUTOS SECOS      │  ← Header con logo base64
├──────────────────────────────────┤
│  ALMENDRA NATURAL PREMIUM        │  ← item_name (bold, 14px)
│  Categoría: Frutos Secos         │  ← item_group
│  Unidad: kg                      │  ← stock_uom
├──────────────────────────────────┤
│   ┌────────────────────────┐     │
│   │ ||||| ||| |||| ||||||| │     │  ← Code128 barcode (bwip-js)
│   └────────────────────────┘     │
│            MP-ALM-001            │  ← item_code texto
├──────────────────────────────────┤
│  Lote: ALM-20260401     [██QR██] │  ← batch_no + QR code
│  Fecha: 2026-04-24               │  ← fecha generación
└──────────────────────────────────┘
  - - - - - - - - - - - - - - - - -   ← borde punteado para cortar
```

---

## 📐 CSS de Impresión (@media print)

```css
@media print {
  /* Ocultar todo el UI del dashboard */
  nav, header, sidebar, .no-print { display: none !important; }
  
  /* Configurar página A4 */
  @page { size: A4; margin: 10mm; }
  
  /* Grilla de etiquetas */
  .label-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 5mm;
  }
  
  /* Cada etiqueta */
  .label-card {
    width: 90mm;
    height: 50mm;
    border: 1px dashed #ccc;
    page-break-inside: avoid;
    padding: 3mm;
  }
}
```

---

## 🔗 Navegación (agregar al menú)

En `frontend/src/config/nav-config.ts`, dentro del módulo **Inventario**:
```typescript
{
  title: 'Etiquetas y Códigos de Barras',
  url: '/dashboard/inventario/etiquetas',
  icon: 'tag',
  shortcut: ['e', 'b']
}
```

---

## ✅ Criterios de Aceptación

- [ ] Code128 generado correctamente para cualquier `item_code` del sistema (alfanumérico).
- [ ] QR escaneable con celular, apuntando a la ficha del ítem en el portal.
- [ ] Etiqueta imprimible en A4 con layout 2 columnas.
- [ ] Impresión masiva de hasta 50 ítems en un solo request.
- [ ] Logo real embebido como base64 (sin depender de URL externa).
- [ ] Soporte de número de lote (`batch_no`) opcional en la etiqueta.
- [ ] La página de impresión oculta completamente el UI del dashboard al imprimir.

---

## 🔄 Flujo de Implementación por Agentes

1. **Backend Specialist →** Crear módulo `LabelsModule` en BFF con los 4 endpoints.
2. **UI/UX Specialist →** Crear `etiquetas/page.tsx` (selección) y `etiquetas/print/page.tsx` (impresión).
3. **UI/UX Specialist →** Crear componentes `LabelCard` y `LabelPrintGrid` con CSS de impresión.
4. **Integration Agent →** Verificar que `item_code` y `batch_no` de ERPNext se pasan correctamente.
5. **Verifier →** Probar con ítems reales: categorías FtS, Mn, Snk, Gll, Dlc, Trn, Crl.

---

## ⚠️ Consideraciones Técnicas

- **bwip-js:** Genera PNG en buffer Node.js sin dependencias de sistema (no necesita ImageMagick ni canvas).
- **qrcode:** Librería oficial, genera PNG buffer en Node.js, no requiere browser.
- **react-to-print:** No usa `window.print()` directamente; maneja refs React para impresión limpia.
- **Logo:** Reutilizar el mecanismo ya implementado en el `EmailService` (sharp + base64) para reducir tamaño de la imagen en las etiquetas.
- **Seguridad:** Los endpoints de labels requieren `JwtAuthGuard` (mismo que el resto del BFF).

---

## 🚀 Prioridad: ALTA
## ⏱️ Estimado: 2 sesiones de implementación
## 📦 Dependencias previas: ERPNext ítem master funcional ✅ | BFF operativo ✅

---
*RFC creado: 2026-04-24 | Autor: Agente Orquestador*
