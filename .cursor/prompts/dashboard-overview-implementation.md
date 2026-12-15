# 📊 PROMPT: IMPLEMENTACIÓN DASHBOARD OVERVIEW ERP FRUTOS SECOS

## 🎯 CONTEXTO Y OBJETIVO

Eres un desarrollador senior especializado en React, Next.js 14+, TypeScript y visualización de datos. Tu tarea es implementar un dashboard ejecutivo completo en `http://localhost:3001/dashboard/overview` que muestre métricas y KPIs en tiempo real de los módulos **Compras, Producción, Inventario y Ventas** del ERP de Frutos Secos.

**Requisitos críticos:**
- Consumir **datos reales** del BFF (Backend for Frontend) implementado en NestJS
- Mantener **exactamente** el diseño, estructura y tipo de gráficas existentes
- Usar las mismas librerías de visualización (Recharts)
- Aplicar formateo de números con locale colombiano (`es-CO`)
- Implementar loading states y error handling robusto

---

## 📐 ANÁLISIS DEL DASHBOARD ACTUAL

### Estructura de Archivos Existente:
```
frontend/src/app/dashboard/overview/
├── page.tsx                    # Página principal con parallel routes
├── layout.tsx                  # Layout con KPI cards y grid de gráficas
├── @sales/page.tsx            # Slot para ventas recientes
├── @bar_stats/page.tsx        # Slot para gráfica de barras
├── @pie_stats/page.tsx        # Slot para gráfica circular
└── @area_stats/page.tsx       # Slot para gráfica de área

frontend/src/features/overview/components/
├── recent-sales.tsx           # Lista de ventas recientes (MOCK)
├── recent-sales-skeleton.tsx  # Skeleton para loading state
├── bar-graph.tsx              # Gráfica de barras múltiples (MOCK)
├── bar-graph-skeleton.tsx     # Skeleton para loading state
├── pie-graph.tsx              # Gráfica circular con labels (MOCK)
├── pie-graph-skeleton.tsx     # Skeleton para loading state
├── area-graph.tsx             # Gráfica de área apilada (MOCK)
├── area-graph-skeleton.tsx    # Skeleton para loading state
└── overview.tsx               # Componente alternativo (no usado en parallel routes)
```

### Componentes Actuales y Sus Características:

#### 1. **RecentSales** (recent-sales.tsx)
- **Tipo:** Lista de transacciones
- **Elementos:** Avatar, nombre, email, monto
- **Datos mock:** 5 ventas hardcodeadas
- **Diseño:** Card con lista vertical, avatares circulares, montos alineados a la derecha

#### 2. **BarGraph** (bar-graph.tsx)
- **Tipo:** Gráfica de barras múltiples (Recharts)
- **Datos mock:** 6 meses (desktop vs mobile)
- **Características:** 
  - Patrón de rayas en una barra
  - Fondo con patrón de puntos
  - Badge con tendencia (-5.2%)
  - Tooltip personalizado
- **Colores:** `var(--chart-1)` y `var(--chart-2)`

#### 3. **PieGraph** (pie-graph.tsx)
- **Tipo:** Gráfica circular con donut (Recharts)
- **Datos mock:** 5 categorías (browsers)
- **Características:**
  - Labels internos con valores
  - Badge con tendencia (+5.2%)
  - Colores de chart-1 a chart-5
  - Inner radius 30, corner radius 8

#### 4. **AreaGraph** (area-graph.tsx)
- **Tipo:** Gráfica de área apilada (Recharts)
- **Datos mock:** 12 meses (desktop vs mobile)
- **Características:**
  - Áreas con patrón de puntos
  - Grid con líneas punteadas
  - Badge con tendencia (-5.2%)
  - Áreas apiladas (stackId='a')

#### 5. **KPI Cards** (layout.tsx)
- **Tipo:** 4 Cards de métricas clave en la parte superior
- **Cards:**
  1. Total Revenue - Ingresos totales
  2. New Customers - Nuevos clientes
  3. Active Accounts - Cuentas activas
  4. Growth Rate - Tasa de crecimiento
- **Elementos por card:**
  - CardDescription (título)
  - CardTitle (valor principal, tamaño 2xl/3xl)
  - CardAction (Badge con tendencia e icono)
  - CardFooter (descripción y contexto)
- **Diseño:** Grid responsive `grid-cols-1 md:grid-cols-2 lg:grid-cols-4`
- **Estilos:** Gradientes personalizados `from-green-50/50 to-amber-50/50`

### Layout y Distribución:
```tsx
<PageContainer>
  {/* Título */}
  <h2>ERP Frutos Secos - Dashboard 👋</h2>
  
  {/* 4 KPI Cards */}
  <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4'>
    {/* Total Revenue, New Customers, Active Accounts, Growth Rate */}
  </div>
  
  {/* Gráficas con Parallel Routes */}
  <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7'>
    <div className='col-span-4'>{bar_stats}</div>      {/* Compras vs Producción */}
    <div className='col-span-3'>{sales}</div>          {/* Recent Transactions */}
    <div className='col-span-4'>{area_stats}</div>     {/* Movimientos Inventario */}
    <div className='col-span-3'>{pie_stats}</div>      {/* Stock por Almacén */}
  </div>
</PageContainer>
```

### Librerías y Tecnologías Utilizadas:
- **Recharts** (Bar, BarChart, Pie, PieChart, Area, AreaChart, XAxis, CartesianGrid)
- **shadcn/ui** (Card, Badge, Avatar, ChartContainer, ChartTooltip, Skeleton)
- **Tabler Icons** (IconTrendingUp, IconTrendingDown)
- **TailwindCSS** para estilos
- **Server Components** con async/await
- **Parallel Routes** de Next.js 14+
- **Suspense** con Skeleton fallbacks

---

## 🔌 ENDPOINTS BFF DISPONIBLES

### Base URL: `http://localhost:3000`

### 1. MÓDULO COMPRAS (`/purchases` y `/api/resource`)

**Endpoints Guiados:**
```typescript
GET /purchases/orders/:id/prepare-receipt
// Respuesta: { success: true, data: { supplier, items[], grand_total, ... } }

GET /purchases/receipts/:id/prepare-quality-inspection
// Respuesta: { success: true, data: { item_code, sample_size, ... } }

GET /purchases/quality-inspections/:id/prepare-batch
// Respuesta: { success: true, data: { batch_id, batch_qty, ... } }
```

**Endpoints Genéricos (Resource Controller):**
```typescript
GET /api/resource/purchase-order?fields=["name","grand_total","transaction_date","status"]&limit=10
// Respuesta: { data: [{ name, grand_total, transaction_date, status }, ...] }

GET /api/resource/purchase-receipt?fields=["name","posting_date","grand_total","status"]
GET /api/resource/quality-inspection?fields=["name","status","report_date"]
GET /api/resource/batch?fields=["name","batch_qty","item_name"]
GET /api/resource/supplier?fields=["name","supplier_name"]
```

### 2. MÓDULO PRODUCCIÓN (`/production` y `/api/resource`)

**Endpoints Específicos:**
```typescript
POST /production/batch-qty
// Body: { item_code: string, warehouse: string }
// Respuesta: { batches: [{ batch_id, qty, expiry_date }] }
```

**Endpoints Genéricos:**
```typescript
GET /api/resource/work-order?fields=["name","qty","planned_start_date","status","produced_qty"]
GET /api/resource/bom?fields=["name","item","quantity"]
GET /api/resource/job-card?fields=["name","work_order","for_quantity","status"]
GET /api/resource/workstation?fields=["name","production_capacity"]
```

### 3. MÓDULO INVENTARIO (`/inventory` y `/api/resource`)

**Endpoints Específicos:**
```typescript
GET /inventory/status
// Respuesta: { total_stock: number, warehouses: [{ name, stock_qty }], ... }

POST /inventory/movement
// Body: { item_code, qty, from_warehouse, to_warehouse }

GET /inventory/movements/:productId
// Respuesta: { movements: [{ date, type, qty, warehouse }] }

POST /inventory/merma/:productId
// Body: { expectedQuantity: number, actualQuantity: number }
// Respuesta: { merma: number, percentage: number }

GET /inventory/packing-slips?fields=["name","posting_date","customer"]
GET /inventory/delivery-notes?fields=["name","posting_date","grand_total"]
```

**Endpoints Genéricos:**
```typescript
GET /api/resource/stock-entry?fields=["name","stock_entry_type","posting_date","total_amount"]
// stock_entry_type: "Material Receipt" | "Material Issue" | "Material Transfer"

GET /api/resource/warehouse?fields=["name","warehouse_name"]
GET /api/resource/item?fields=["name","item_name","stock_uom"]
```

### 4. MÓDULO VENTAS (`/ventas` y `/api/resource`)

**Endpoints Específicos:**
```typescript
GET /ventas/customers
// Respuesta: { data: [{ name, customer_name, customer_group }] }

GET /ventas/batches
// Respuesta: { data: [{ name, batch_id, qty }] }

GET /ventas/pos-profiles
GET /ventas/payment-modes
GET /ventas/pos-invoices?fields=["name","posting_date","grand_total","customer"]
GET /ventas/sales-invoices?fields=["name","posting_date","grand_total","status"]
```

**Endpoints Genéricos:**
```typescript
GET /api/resource/delivery-note?fields=["name","posting_date","grand_total"]
GET /api/resource/customer?fields=["name","customer_name"]
```

### Autenticación:
Todos los endpoints requieren header:
```typescript
Authorization: Bearer <JWT_TOKEN>
```

---

## 📊 DISEÑO DETALLADO DE CADA COMPONENTE

### 0. KPI CARDS (4 Cards Superiores)

**Objetivo:** Mostrar métricas clave del ERP en tiempo real.

**Estructura de Datos:**
```typescript
interface KPICard {
  title: string;           // "Total Revenue", "New Customers", etc.
  value: string | number;  // Valor principal a mostrar
  trend: number;           // Porcentaje de cambio (+12.5, -20, etc.)
  description: string;     // Texto descriptivo
  context: string;         // Contexto adicional
  icon: 'up' | 'down';    // Dirección de la tendencia
}
```

**Datos a Mostrar:**

#### Card 1: Total de Compras (Mes Actual)
```typescript
{
  title: "Total Compras",
  value: formatNumber(totalCompras, { minimumFractionDigits: 0, maximumFractionDigits: 2 }),
  trend: calculateTrend(currentMonth, previousMonth),
  description: "Compras del mes",
  context: "Comparado con mes anterior"
}
```

**Endpoint:** `GET /api/resource/purchase-order?fields=["grand_total","transaction_date"]&filters=[["transaction_date",">=","2026-04-01"]]`

**Lógica:**
```typescript
const currentMonthOrders = orders.filter(o => isCurrentMonth(o.transaction_date));
const totalCompras = currentMonthOrders.reduce((sum, o) => sum + o.grand_total, 0);
const previousMonthTotal = getPreviousMonthTotal(orders);
const trend = ((totalCompras - previousMonthTotal) / previousMonthTotal) * 100;
```

#### Card 2: Órdenes de Producción Activas
```typescript
{
  title: "Producción Activa",
  value: activeWorkOrders.length,
  trend: calculateTrend(currentActive, previousActive),
  description: "Órdenes en proceso",
  context: "Work Orders activas"
}
```

**Endpoint:** `GET /api/resource/work-order?fields=["status"]&filters=[["status","in",["In Process","Not Started"]]]`

**Lógica:**
```typescript
const activeWorkOrders = workOrders.filter(wo => 
  wo.status === 'In Process' || wo.status === 'Not Started'
);
```

#### Card 3: Stock Total en Almacenes
```typescript
{
  title: "Stock Total",
  value: formatNumber(totalStock, { minimumFractionDigits: 0 }),
  trend: calculateStockTrend(),
  description: "Unidades en inventario",
  context: "Todos los almacenes"
}
```

**Endpoint:** `GET /inventory/status` o calcular desde Stock Entries

**Lógica:**
```typescript
const totalStock = warehouses.reduce((sum, wh) => sum + wh.stock_qty, 0);
```

#### Card 4: Ventas del Mes
```typescript
{
  title: "Ventas Mes",
  value: formatNumber(totalVentas, { minimumFractionDigits: 0, maximumFractionDigits: 2 }),
  trend: calculateSalesTrend(),
  description: "Facturación mensual",
  context: "POS + Sales Invoices"
}
```

**Endpoints:**
```typescript
Promise.all([
  fetch('/ventas/pos-invoices?fields=["grand_total","posting_date"]'),
  fetch('/ventas/sales-invoices?fields=["grand_total","posting_date"]')
])
```

**Lógica:**
```typescript
const currentMonthSales = [...posInvoices, ...salesInvoices]
  .filter(inv => isCurrentMonth(inv.posting_date))
  .reduce((sum, inv) => sum + inv.grand_total, 0);
```

**Diseño Visual de cada Card:**
```tsx
<Card className='@container/card'>
  <CardHeader>
    <CardDescription>{kpi.title}</CardDescription>
    <CardTitle className='text-2xl font-semibold tabular-nums @[250px]/card:text-3xl'>
      {kpi.value}
    </CardTitle>
    <CardAction>
      <Badge variant='outline'>
        {kpi.icon === 'up' ? <IconTrendingUp /> : <IconTrendingDown />}
        {Math.abs(kpi.trend).toFixed(1)}%
      </Badge>
    </CardAction>
  </CardHeader>
  <CardFooter className='flex-col items-start gap-1.5 text-sm'>
    <div className='line-clamp-1 flex gap-2 font-medium'>
      {kpi.description} {kpi.icon === 'up' ? <IconTrendingUp className='size-4' /> : <IconTrendingDown className='size-4' />}
    </div>
    <div className='text-muted-foreground'>{kpi.context}</div>
  </CardFooter>
</Card>
```

**Estilos Personalizados:**
```tsx
className='*:data-[slot=card]:from-green-50/50 *:data-[slot=card]:to-amber-50/50 *:data-[slot=card]:border-amber-200 *:data-[slot=card]:shadow-amber-100 dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs md:grid-cols-2 lg:grid-cols-4'
```

---

### 1. RECENT TRANSACTIONS (Reemplaza RecentSales)

**Objetivo:** Mostrar las últimas 5 transacciones del sistema combinando todos los módulos.

**Estructura de Datos:**
```typescript
interface Transaction {
  id: string;              // name del documento
  module: 'Compras' | 'Producción' | 'Inventario' | 'Ventas';
  doctype: string;         // "Purchase Order", "Work Order", etc.
  date: string;            // ISO date
  amount: number;          // grand_total o qty
  status: string;          // "Draft", "Submitted", "Completed", etc.
  icon: React.ReactNode;   // Icono del módulo
  color: string;           // Color del módulo
}
```

**Endpoints a Consumir (en paralelo):**
```typescript
const [purchaseOrders, workOrders, stockEntries, posInvoices] = await Promise.all([
  fetch(`${BFF_URL}/api/resource/purchase-order?limit=2&order_by=creation desc`),
  fetch(`${BFF_URL}/api/resource/work-order?limit=1&order_by=creation desc`),
  fetch(`${BFF_URL}/api/resource/stock-entry?limit=1&order_by=creation desc`),
  fetch(`${BFF_URL}/ventas/pos-invoices?limit=1&order_by=creation desc`)
]);
```

**Lógica de Procesamiento:**
1. Combinar todas las respuestas en un array
2. Ordenar por fecha descendente (campo `creation` o `posting_date`)
3. Tomar las primeras 5 transacciones
4. Asignar icono y color según módulo:
   - Compras: `IconShoppingCart`, `var(--chart-1)`
   - Producción: `IconTool`, `var(--chart-2)`
   - Inventario: `IconPackage`, `var(--chart-3)`
   - Ventas: `IconCash`, `var(--chart-4)`

**Diseño Visual:**
```tsx
<Card className='h-full'>
  <CardHeader>
    <CardTitle>Transacciones Recientes</CardTitle>
    <CardDescription>Últimas operaciones del sistema</CardDescription>
  </CardHeader>
  <CardContent>
    <div className='space-y-8'>
      {transactions.map((tx) => (
        <div key={tx.id} className='flex items-center'>
          <Avatar className='h-9 w-9' style={{ backgroundColor: tx.color }}>
            <AvatarFallback>{tx.icon}</AvatarFallback>
          </Avatar>
          <div className='ml-4 space-y-1'>
            <p className='text-sm leading-none font-medium'>{tx.doctype}</p>
            <p className='text-muted-foreground text-sm'>{tx.id}</p>
          </div>
          <div className='ml-auto font-medium'>
            {formatNumber(tx.amount, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
          </div>
        </div>
      ))}
    </div>
  </CardContent>
</Card>
```

---

### 2. COMPRAS VS PRODUCCIÓN BAR CHART (Reemplaza BarGraph)

**Objetivo:** Comparar mensualmente el total de compras vs producción en los últimos 6 meses.

**Estructura de Datos:**
```typescript
interface MonthlyData {
  month: string;           // 'Ene', 'Feb', 'Mar', etc.
  compras: number;         // Total grand_total de Purchase Orders
  produccion: number;      // Total qty de Work Orders
}
```

**Endpoints a Consumir:**
```typescript
const [purchaseOrders, workOrders] = await Promise.all([
  fetch(`${BFF_URL}/api/resource/purchase-order?fields=["grand_total","transaction_date"]&limit=500`),
  fetch(`${BFF_URL}/api/resource/work-order?fields=["qty","planned_start_date"]&limit=500`)
]);
```

**Lógica de Procesamiento:**
```typescript
// 1. Obtener últimos 6 meses
const last6Months = getLast6Months(); // ['2026-04', '2026-03', ...]

// 2. Agrupar Purchase Orders por mes
const comprasByMonth = purchaseOrders.data.reduce((acc, po) => {
  const month = po.transaction_date.substring(0, 7); // '2026-04'
  acc[month] = (acc[month] || 0) + (po.grand_total || 0);
  return acc;
}, {});

// 3. Agrupar Work Orders por mes
const produccionByMonth = workOrders.data.reduce((acc, wo) => {
  const month = wo.planned_start_date.substring(0, 7);
  acc[month] = (acc[month] || 0) + (wo.qty || 0);
  return acc;
}, {});

// 4. Combinar datos
const chartData = last6Months.map(month => ({
  month: formatMonthName(month), // 'Ene', 'Feb', etc.
  compras: comprasByMonth[month] || 0,
  produccion: produccionByMonth[month] || 0
}));

// 5. Calcular tendencia
const currentMonth = chartData[chartData.length - 1];
const previousMonth = chartData[chartData.length - 2];
const trend = ((currentMonth.compras - previousMonth.compras) / previousMonth.compras) * 100;
```

**Diseño Visual:**
```tsx
<Card>
  <CardHeader>
    <CardTitle>
      Compras vs Producción
      <Badge variant='outline'>
        {trend > 0 ? <IconTrendingUp /> : <IconTrendingDown />}
        {Math.abs(trend).toFixed(1)}%
      </Badge>
    </CardTitle>
    <CardDescription>Últimos 6 meses</CardDescription>
  </CardHeader>
  <CardContent>
    <ChartContainer config={chartConfig}>
      <BarChart data={chartData}>
        {/* Mantener estructura exacta del BarGraph original */}
        <Bar dataKey='compras' fill='var(--color-compras)' radius={4} />
        <Bar dataKey='produccion' fill='var(--color-produccion)' shape={<CustomHatchedBar />} radius={4} />
      </BarChart>
    </ChartContainer>
  </CardContent>
</Card>
```

**ChartConfig:**
```typescript
const chartConfig = {
  compras: {
    label: 'Compras',
    color: 'var(--chart-1)'
  },
  produccion: {
    label: 'Producción',
    color: 'var(--chart-2)'
  }
} satisfies ChartConfig;
```

---

### 3. STOCK POR ALMACÉN PIE CHART (Reemplaza PieGraph)

**Objetivo:** Mostrar distribución de stock por almacén (top 5).

**Estructura de Datos:**
```typescript
interface WarehouseStock {
  warehouse: string;       // Nombre del almacén
  stock_qty: number;       // Cantidad total en stock
  fill: string;            // Color de la paleta
}
```

**Endpoints a Consumir:**
```typescript
// Opción 1: Si inventory/status retorna breakdown por warehouse
const inventoryStatus = await fetch(`${BFF_URL}/inventory/status`);

// Opción 2: Calcular manualmente
const [warehouses, stockEntries] = await Promise.all([
  fetch(`${BFF_URL}/api/resource/warehouse?fields=["name","warehouse_name"]`),
  fetch(`${BFF_URL}/api/resource/stock-entry?fields=["items","stock_entry_type"]&limit=1000`)
]);
```

**Lógica de Procesamiento:**
```typescript
// 1. Calcular stock por warehouse desde Stock Entries
const stockByWarehouse = {};

stockEntries.data.forEach(entry => {
  if (entry.stock_entry_type === 'Material Receipt') {
    entry.items?.forEach(item => {
      const wh = item.t_warehouse;
      stockByWarehouse[wh] = (stockByWarehouse[wh] || 0) + (item.qty || 0);
    });
  } else if (entry.stock_entry_type === 'Material Issue') {
    entry.items?.forEach(item => {
      const wh = item.s_warehouse;
      stockByWarehouse[wh] = (stockByWarehouse[wh] || 0) - (item.qty || 0);
    });
  }
});

// 2. Ordenar y tomar top 5
const top5Warehouses = Object.entries(stockByWarehouse)
  .sort(([, a], [, b]) => b - a)
  .slice(0, 5)
  .map(([warehouse, stock_qty], index) => ({
    warehouse,
    stock_qty,
    fill: `var(--chart-${index + 1})`
  }));

// 3. Calcular tendencia (comparar con mes anterior)
const trend = calculateTrend(top5Warehouses);
```

**Diseño Visual:**
```tsx
<Card className='flex h-full flex-col'>
  <CardHeader className='items-center pb-0'>
    <CardTitle>
      Stock por Almacén
      <Badge variant='outline'>
        {trend > 0 ? <IconTrendingUp /> : <IconTrendingDown />}
        {Math.abs(trend).toFixed(1)}%
      </Badge>
    </CardTitle>
    <CardDescription>Distribución actual</CardDescription>
  </CardHeader>
  <CardContent className='flex flex-1 items-center justify-center pb-0'>
    <ChartContainer config={chartConfig} className='mx-auto aspect-square max-h-[300px] min-h-[250px]'>
      <PieChart>
        <Pie
          data={chartData}
          innerRadius={30}
          dataKey='stock_qty'
          radius={10}
          cornerRadius={8}
          paddingAngle={4}
        >
          <LabelList
            dataKey='stock_qty'
            formatter={(value: number) => formatNumber(value, { minimumFractionDigits: 0 })}
          />
        </Pie>
      </PieChart>
    </ChartContainer>
  </CardContent>
</Card>
```

---

### 4. MOVIMIENTOS DE INVENTARIO AREA CHART (Reemplaza AreaGraph)

**Objetivo:** Mostrar tendencia de entradas vs salidas de inventario en los últimos 12 meses.

**Estructura de Datos:**
```typescript
interface MonthlyMovements {
  month: string;           // 'Ene', 'Feb', etc.
  entradas: number;        // Total Material Receipt
  salidas: number;         // Total Material Issue
}
```

**Endpoints a Consumir:**
```typescript
const stockEntries = await fetch(
  `${BFF_URL}/api/resource/stock-entry?fields=["stock_entry_type","posting_date","total_amount"]&limit=2000`
);
```

**Lógica de Procesamiento:**
```typescript
// 1. Obtener últimos 12 meses
const last12Months = getLast12Months();

// 2. Agrupar por tipo y mes
const movementsByMonth = stockEntries.data.reduce((acc, entry) => {
  const month = entry.posting_date.substring(0, 7);
  if (!acc[month]) {
    acc[month] = { entradas: 0, salidas: 0 };
  }
  
  if (entry.stock_entry_type === 'Material Receipt') {
    acc[month].entradas += entry.total_amount || 0;
  } else if (entry.stock_entry_type === 'Material Issue') {
    acc[month].salidas += entry.total_amount || 0;
  }
  
  return acc;
}, {});

// 3. Crear array de datos
const chartData = last12Months.map(month => ({
  month: formatMonthName(month),
  entradas: movementsByMonth[month]?.entradas || 0,
  salidas: movementsByMonth[month]?.salidas || 0
}));

// 4. Calcular tendencia
const trend = calculateMovementTrend(chartData);
```

**Diseño Visual:**
```tsx
<Card>
  <CardHeader>
    <CardTitle>
      Movimientos de Inventario
      <Badge variant='outline'>
        {trend > 0 ? <IconTrendingUp /> : <IconTrendingDown />}
        {Math.abs(trend).toFixed(1)}%
      </Badge>
    </CardTitle>
    <CardDescription>Entradas y salidas - Últimos 12 meses</CardDescription>
  </CardHeader>
  <CardContent>
    <ChartContainer config={chartConfig}>
      <AreaChart data={chartData}>
        <CartesianGrid vertical={false} strokeDasharray='3 3' />
        <XAxis
          dataKey='month'
          tickFormatter={(value) => value.slice(0, 3)}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <defs>
          <DottedBackgroundPattern config={chartConfig} />
        </defs>
        <Area
          dataKey='salidas'
          type='natural'
          fill='url(#dotted-background-pattern-salidas)'
          stroke='var(--color-salidas)'
          stackId='a'
        />
        <Area
          dataKey='entradas'
          type='natural'
          fill='url(#dotted-background-pattern-entradas)'
          stroke='var(--color-entradas)'
          stackId='a'
        />
      </AreaChart>
    </ChartContainer>
  </CardContent>
</Card>
```

---

## 🏗️ ESTRUCTURA DE IMPLEMENTACIÓN

### Archivos a Crear:

```
frontend/src/features/overview/
├── services/
│   ├── dashboard.service.ts                    # Servicio para consumir BFF
│   └── dashboard.types.ts                      # Tipos TypeScript
├── utils/
│   └── dashboard.utils.ts                      # Funciones helper (formateo, cálculos)
└── components/
    ├── kpi-cards.tsx                           # Nuevo componente para KPI Cards
    ├── kpi-cards-skeleton.tsx                  # Skeleton para KPI Cards
    ├── recent-transactions.tsx                 # Nuevo componente
    ├── recent-transactions-skeleton.tsx        # Skeleton para loading
    ├── compras-produccion-bar.tsx              # Nuevo componente
    ├── compras-produccion-bar-skeleton.tsx     # Skeleton para loading
    ├── stock-warehouse-pie.tsx                 # Nuevo componente
    ├── stock-warehouse-pie-skeleton.tsx        # Skeleton para loading
    ├── inventory-movements-area.tsx            # Nuevo componente
    └── inventory-movements-area-skeleton.tsx   # Skeleton para loading
```

### Archivos a Modificar:

```
frontend/src/app/dashboard/overview/
├── layout.tsx                        # Agregar KPI Cards con datos reales
├── @sales/page.tsx                   # Usar recent-transactions con Suspense
├── @bar_stats/page.tsx               # Usar compras-produccion-bar con Suspense
├── @pie_stats/page.tsx               # Usar stock-warehouse-pie con Suspense
└── @area_stats/page.tsx              # Usar inventory-movements-area con Suspense
```

### Ejemplo de Skeleton Component:

```tsx
// recent-transactions-skeleton.tsx
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export function RecentTransactionsSkeleton() {
  return (
    <Card className='h-full'>
      <CardHeader>
        <Skeleton className='h-6 w-[180px]' />
        <Skeleton className='h-4 w-[220px]' />
      </CardHeader>
      <CardContent>
        <div className='space-y-8'>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className='flex items-center'>
              <Skeleton className='h-9 w-9 rounded-full' />
              <div className='ml-4 space-y-1'>
                <Skeleton className='h-4 w-[140px]' />
                <Skeleton className='h-4 w-[100px]' />
              </div>
              <Skeleton className='ml-auto h-4 w-[90px]' />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
```

### Ejemplo de uso con Suspense:

```tsx
// @sales/page.tsx
import { Suspense } from 'react';
import { RecentTransactions } from '@/features/overview/components/recent-transactions';
import { RecentTransactionsSkeleton } from '@/features/overview/components/recent-transactions-skeleton';

export default async function Sales() {
  return (
    <Suspense fallback={<RecentTransactionsSkeleton />}>
      <RecentTransactions />
    </Suspense>
  );
}
```

---

## 🔧 IMPLEMENTACIÓN DEL SERVICIO

### dashboard.service.ts

```typescript
import axios, { AxiosInstance } from 'axios';

const BFF_URL = process.env.NEXT_PUBLIC_BFF_URL || 'http://localhost:3000';

class DashboardService {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: BFF_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Interceptor para agregar token
    this.api.interceptors.request.use((config) => {
      const token = this.getAuthToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });
  }

  private getAuthToken(): string | null {
    // Implementar según tu sistema de autenticación
    if (typeof window !== 'undefined') {
      return localStorage.getItem('auth_token');
    }
    return null;
  }

  // ==================== KPI CARDS ====================
  async getKPICards(): Promise<KPICard[]> {
    try {
      const [purchaseOrders, workOrders, inventoryStatus, salesData] = await Promise.all([
        this.api.get('/api/resource/purchase-order', {
          params: { 
            limit: 200, 
            fields: JSON.stringify(['grand_total', 'transaction_date']) 
          }
        }),
        this.api.get('/api/resource/work-order', {
          params: { 
            fields: JSON.stringify(['status']) 
          }
        }),
        this.api.get('/inventory/status').catch(() => ({ data: { total_stock: 0 } })),
        Promise.all([
          this.api.get('/ventas/pos-invoices', {
            params: { 
              limit: 200, 
              fields: JSON.stringify(['grand_total', 'posting_date']) 
            }
          }),
          this.api.get('/ventas/sales-invoices', {
            params: { 
              limit: 200, 
              fields: JSON.stringify(['grand_total', 'posting_date']) 
            }
          })
        ])
      ]);

      const kpiCards: KPICard[] = [
        this.calculateComprasKPI(purchaseOrders.data.data),
        this.calculateProduccionKPI(workOrders.data.data),
        this.calculateStockKPI(inventoryStatus.data),
        this.calculateVentasKPI(salesData[0].data.data, salesData[1].data.data)
      ];

      return kpiCards;
    } catch (error) {
      console.error('Error fetching KPI cards:', error);
      throw error;
    }
  }

  // ==================== RECENT TRANSACTIONS ====================
  async getRecentTransactions(): Promise<Transaction[]> {
    try {
      const [purchaseOrders, workOrders, stockEntries, posInvoices] = await Promise.all([
        this.api.get('/api/resource/purchase-order', {
          params: { limit: 2, order_by: 'creation desc', fields: JSON.stringify(['name', 'grand_total', 'transaction_date', 'status']) }
        }),
        this.api.get('/api/resource/work-order', {
          params: { limit: 1, order_by: 'creation desc', fields: JSON.stringify(['name', 'qty', 'planned_start_date', 'status']) }
        }),
        this.api.get('/api/resource/stock-entry', {
          params: { limit: 1, order_by: 'creation desc', fields: JSON.stringify(['name', 'total_amount', 'posting_date', 'stock_entry_type']) }
        }),
        this.api.get('/ventas/pos-invoices', {
          params: { limit: 1, order_by: 'creation desc', fields: JSON.stringify(['name', 'grand_total', 'posting_date', 'status']) }
        })
      ]);

      const transactions: Transaction[] = [
        ...this.mapPurchaseOrders(purchaseOrders.data.data),
        ...this.mapWorkOrders(workOrders.data.data),
        ...this.mapStockEntries(stockEntries.data.data),
        ...this.mapPOSInvoices(posInvoices.data.data)
      ];

      return transactions
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 5);
    } catch (error) {
      console.error('Error fetching recent transactions:', error);
      throw error;
    }
  }

  // ==================== COMPRAS VS PRODUCCIÓN ====================
  async getComprasProduccionData(): Promise<MonthlyData[]> {
    try {
      const [purchaseOrders, workOrders] = await Promise.all([
        this.api.get('/api/resource/purchase-order', {
          params: { 
            limit: 500, 
            fields: JSON.stringify(['grand_total', 'transaction_date']) 
          }
        }),
        this.api.get('/api/resource/work-order', {
          params: { 
            limit: 500, 
            fields: JSON.stringify(['qty', 'planned_start_date']) 
          }
        })
      ]);

      return this.processMonthlyComparison(
        purchaseOrders.data.data,
        workOrders.data.data
      );
    } catch (error) {
      console.error('Error fetching compras/produccion data:', error);
      throw error;
    }
  }

  // ==================== STOCK POR ALMACÉN ====================
  async getStockByWarehouse(): Promise<WarehouseStock[]> {
    try {
      // Intentar primero con inventory/status
      const inventoryStatus = await this.api.get('/inventory/status');
      
      if (inventoryStatus.data.warehouses) {
        return this.processWarehouseStock(inventoryStatus.data.warehouses);
      }

      // Fallback: calcular desde stock entries
      const stockEntries = await this.api.get('/api/resource/stock-entry', {
        params: { 
          limit: 1000, 
          fields: JSON.stringify(['items', 'stock_entry_type']) 
        }
      });

      return this.calculateStockByWarehouse(stockEntries.data.data);
    } catch (error) {
      console.error('Error fetching stock by warehouse:', error);
      throw error;
    }
  }

  // ==================== MOVIMIENTOS DE INVENTARIO ====================
  async getInventoryMovements(): Promise<MonthlyMovements[]> {
    try {
      const stockEntries = await this.api.get('/api/resource/stock-entry', {
        params: { 
          limit: 2000, 
          fields: JSON.stringify(['stock_entry_type', 'posting_date', 'total_amount']) 
        }
      });

      return this.processInventoryMovements(stockEntries.data.data);
    } catch (error) {
      console.error('Error fetching inventory movements:', error);
      throw error;
    }
  }

  // ==================== HELPER METHODS - KPI CARDS ====================
  private calculateComprasKPI(orders: any[]): KPICard {
    const currentMonth = new Date().toISOString().substring(0, 7);
    const previousMonth = new Date(new Date().setMonth(new Date().getMonth() - 1)).toISOString().substring(0, 7);
    
    const currentMonthOrders = orders.filter(o => o.transaction_date?.startsWith(currentMonth));
    const previousMonthOrders = orders.filter(o => o.transaction_date?.startsWith(previousMonth));
    
    const currentTotal = currentMonthOrders.reduce((sum, o) => sum + (o.grand_total || 0), 0);
    const previousTotal = previousMonthOrders.reduce((sum, o) => sum + (o.grand_total || 0), 0);
    
    const trend = previousTotal > 0 ? ((currentTotal - previousTotal) / previousTotal) * 100 : 0;
    
    return {
      title: 'Total Compras',
      value: currentTotal,
      trend,
      description: 'Compras del mes',
      context: 'Comparado con mes anterior',
      icon: trend >= 0 ? 'up' : 'down'
    };
  }

  private calculateProduccionKPI(workOrders: any[]): KPICard {
    const activeOrders = workOrders.filter(wo => 
      wo.status === 'In Process' || wo.status === 'Not Started'
    );
    
    // Simular tendencia (en producción real, comparar con mes anterior)
    const trend = 5.2;
    
    return {
      title: 'Producción Activa',
      value: activeOrders.length,
      trend,
      description: 'Órdenes en proceso',
      context: 'Work Orders activas',
      icon: 'up'
    };
  }

  private calculateStockKPI(inventoryData: any): KPICard {
    const totalStock = inventoryData.total_stock || 0;
    
    // Simular tendencia (en producción real, comparar con mes anterior)
    const trend = 2.3;
    
    return {
      title: 'Stock Total',
      value: totalStock,
      trend,
      description: 'Unidades en inventario',
      context: 'Todos los almacenes',
      icon: 'up'
    };
  }

  private calculateVentasKPI(posInvoices: any[], salesInvoices: any[]): KPICard {
    const currentMonth = new Date().toISOString().substring(0, 7);
    const previousMonth = new Date(new Date().setMonth(new Date().getMonth() - 1)).toISOString().substring(0, 7);
    
    const allInvoices = [...posInvoices, ...salesInvoices];
    
    const currentMonthSales = allInvoices
      .filter(inv => inv.posting_date?.startsWith(currentMonth))
      .reduce((sum, inv) => sum + (inv.grand_total || 0), 0);
    
    const previousMonthSales = allInvoices
      .filter(inv => inv.posting_date?.startsWith(previousMonth))
      .reduce((sum, inv) => sum + (inv.grand_total || 0), 0);
    
    const trend = previousMonthSales > 0 ? ((currentMonthSales - previousMonthSales) / previousMonthSales) * 100 : 0;
    
    return {
      title: 'Ventas Mes',
      value: currentMonthSales,
      trend,
      description: 'Facturación mensual',
      context: 'POS + Sales Invoices',
      icon: trend >= 0 ? 'up' : 'down'
    };
  }

  // ==================== HELPER METHODS ====================
  private mapPurchaseOrders(orders: any[]): Transaction[] {
    return orders.map(order => ({
      id: order.name,
      module: 'Compras',
      doctype: 'Purchase Order',
      date: order.transaction_date,
      amount: order.grand_total || 0,
      status: order.status,
      icon: 'IconShoppingCart',
      color: 'var(--chart-1)'
    }));
  }

  private mapWorkOrders(orders: any[]): Transaction[] {
    return orders.map(order => ({
      id: order.name,
      module: 'Producción',
      doctype: 'Work Order',
      date: order.planned_start_date,
      amount: order.qty || 0,
      status: order.status,
      icon: 'IconTool',
      color: 'var(--chart-2)'
    }));
  }

  private mapStockEntries(entries: any[]): Transaction[] {
    return entries.map(entry => ({
      id: entry.name,
      module: 'Inventario',
      doctype: entry.stock_entry_type,
      date: entry.posting_date,
      amount: entry.total_amount || 0,
      status: 'Completed',
      icon: 'IconPackage',
      color: 'var(--chart-3)'
    }));
  }

  private mapPOSInvoices(invoices: any[]): Transaction[] {
    return invoices.map(invoice => ({
      id: invoice.name,
      module: 'Ventas',
      doctype: 'POS Invoice',
      date: invoice.posting_date,
      amount: invoice.grand_total || 0,
      status: invoice.status,
      icon: 'IconCash',
      color: 'var(--chart-4)'
    }));
  }

  private processMonthlyComparison(purchaseOrders: any[], workOrders: any[]): MonthlyData[] {
    const last6Months = this.getLast6Months();
    
    const comprasByMonth = this.groupByMonth(purchaseOrders, 'transaction_date', 'grand_total');
    const produccionByMonth = this.groupByMonth(workOrders, 'planned_start_date', 'qty');

    return last6Months.map(month => ({
      month: this.formatMonthName(month),
      compras: comprasByMonth[month] || 0,
      produccion: produccionByMonth[month] || 0
    }));
  }

  private processWarehouseStock(warehouses: any[]): WarehouseStock[] {
    return warehouses
      .sort((a, b) => b.stock_qty - a.stock_qty)
      .slice(0, 5)
      .map((wh, index) => ({
        warehouse: wh.name,
        stock_qty: wh.stock_qty,
        fill: `var(--chart-${index + 1})`
      }));
  }

  private calculateStockByWarehouse(stockEntries: any[]): WarehouseStock[] {
    const stockByWarehouse: Record<string, number> = {};

    stockEntries.forEach(entry => {
      if (entry.stock_entry_type === 'Material Receipt') {
        entry.items?.forEach((item: any) => {
          const wh = item.t_warehouse;
          if (wh) {
            stockByWarehouse[wh] = (stockByWarehouse[wh] || 0) + (item.qty || 0);
          }
        });
      } else if (entry.stock_entry_type === 'Material Issue') {
        entry.items?.forEach((item: any) => {
          const wh = item.s_warehouse;
          if (wh) {
            stockByWarehouse[wh] = (stockByWarehouse[wh] || 0) - (item.qty || 0);
          }
        });
      }
    });

    return Object.entries(stockByWarehouse)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([warehouse, stock_qty], index) => ({
        warehouse,
        stock_qty,
        fill: `var(--chart-${index + 1})`
      }));
  }

  private processInventoryMovements(stockEntries: any[]): MonthlyMovements[] {
    const last12Months = this.getLast12Months();
    
    const movementsByMonth: Record<string, { entradas: number; salidas: number }> = {};

    stockEntries.forEach(entry => {
      const month = entry.posting_date.substring(0, 7);
      if (!movementsByMonth[month]) {
        movementsByMonth[month] = { entradas: 0, salidas: 0 };
      }

      if (entry.stock_entry_type === 'Material Receipt') {
        movementsByMonth[month].entradas += entry.total_amount || 0;
      } else if (entry.stock_entry_type === 'Material Issue') {
        movementsByMonth[month].salidas += entry.total_amount || 0;
      }
    });

    return last12Months.map(month => ({
      month: this.formatMonthName(month),
      entradas: movementsByMonth[month]?.entradas || 0,
      salidas: movementsByMonth[month]?.salidas || 0
    }));
  }

  private getLast6Months(): string[] {
    const months: string[] = [];
    const now = new Date();
    
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
    }
    
    return months;
  }

  private getLast12Months(): string[] {
    const months: string[] = [];
    const now = new Date();
    
    for (let i = 11; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
    }
    
    return months;
  }

  private formatMonthName(yearMonth: string): string {
    const [year, month] = yearMonth.split('-');
    const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    return monthNames[parseInt(month) - 1];
  }

  private groupByMonth(data: any[], dateField: string, valueField: string): Record<string, number> {
    return data.reduce((acc, item) => {
      const month = item[dateField]?.substring(0, 7);
      if (month) {
        acc[month] = (acc[month] || 0) + (item[valueField] || 0);
      }
      return acc;
    }, {});
  }
}

export const dashboardService = new DashboardService();
```

### dashboard.types.ts

```typescript
export interface KPICard {
  title: string;
  value: string | number;
  trend: number;
  description: string;
  context: string;
  icon: 'up' | 'down';
}

export interface Transaction {
  id: string;
  module: 'Compras' | 'Producción' | 'Inventario' | 'Ventas';
  doctype: string;
  date: string;
  amount: number;
  status: string;
  icon: string;
  color: string;
}

export interface MonthlyData {
  month: string;
  compras: number;
  produccion: number;
}

export interface WarehouseStock {
  warehouse: string;
  stock_qty: number;
  fill: string;
}

export interface MonthlyMovements {
  month: string;
  entradas: number;
  salidas: number;
}
```

---

## 🎨 ESPECIFICACIONES DE DISEÑO

### Paleta de Colores por Módulo:
```css
--chart-1: Compras (Azul)
--chart-2: Producción (Verde)
--chart-3: Inventario (Naranja)
--chart-4: Ventas (Púrpura)
--chart-5: Otros (Gris)
```

### Iconos por Módulo (Tabler Icons):
```typescript
import {
  IconShoppingCart,  // Compras
  IconTool,          // Producción
  IconPackage,       // Inventario
  IconCash,          // Ventas
  IconTrendingUp,    // Tendencia positiva
  IconTrendingDown   // Tendencia negativa
} from '@tabler/icons-react';
```

### Formateo de Números:
```typescript
import { formatNumber } from '@/lib/utils';

// Para montos con decimales
formatNumber(value, { minimumFractionDigits: 0, maximumFractionDigits: 2 })

// Para cantidades enteras
formatNumber(value, { minimumFractionDigits: 0, maximumFractionDigits: 0 })
```

---

## ✅ CRITERIOS DE ACEPTACIÓN

1. **Datos Reales:** ✅ Todas las gráficas consumen datos del BFF, no datos mock
2. **Diseño Consistente:** ✅ Mantener el estilo visual actual (cards, colores, tipografía)
3. **Responsive:** ✅ Funcionar correctamente en desktop, tablet y móvil
4. **Performance:** ✅ Loading states con skeletons mientras cargan datos
5. **Error Handling:** ✅ Mostrar mensajes amigables si falla la carga de datos
6. **Formateo de Números:** ✅ Usar `formatNumber` con locale `es-CO` para todos los valores
7. **Actualización:** ✅ Datos deben refrescarse automáticamente cada 5 minutos
8. **Accesibilidad:** ✅ Gráficas deben tener labels y ser accesibles
9. **TypeScript:** ✅ Tipado estricto sin `any` innecesarios
10. **Server Components:** ✅ Mantener patrón de Server Components con async/await

---

## 🚀 PLAN DE EJECUCIÓN

### Fase 1: Servicios y Tipos (2 horas)
- [ ] Crear `dashboard.service.ts` con todos los métodos
- [ ] Definir tipos TypeScript en `dashboard.types.ts`
- [ ] Implementar manejo de errores y retry logic
- [ ] Crear `dashboard.utils.ts` con funciones helper

### Fase 2: Componente Recent Transactions (1.5 horas)
- [ ] Crear `recent-transactions.tsx`
- [ ] Implementar lógica de fetching de datos
- [ ] Aplicar diseño con avatares e iconos
- [ ] Agregar loading state y error handling
- [ ] Modificar `@sales/page.tsx`

### Fase 3: Componente Compras vs Producción (1.5 horas)
- [ ] Crear `compras-produccion-bar.tsx`
- [ ] Implementar lógica de agrupación por mes
- [ ] Calcular tendencia
- [ ] Aplicar diseño con patrones y colores
- [ ] Modificar `@bar_stats/page.tsx`

### Fase 4: Componente Stock por Almacén (1.5 horas)
- [ ] Crear `stock-warehouse-pie.tsx`
- [ ] Implementar lógica de cálculo de stock
- [ ] Aplicar diseño con pie chart y labels
- [ ] Calcular tendencia
- [ ] Modificar `@pie_stats/page.tsx`

### Fase 5: Componente Movimientos de Inventario (1.5 horas)
- [ ] Crear `inventory-movements-area.tsx`
- [ ] Implementar lógica de agrupación por mes
- [ ] Aplicar diseño con áreas apiladas
- [ ] Calcular tendencia
- [ ] Modificar `@area_stats/page.tsx`

### Fase 6: Integración y Refinamiento (2 horas)
- [ ] Implementar auto-refresh cada 5 minutos
- [ ] Agregar skeletons de carga
- [ ] Testear con datos reales del BFF
- [ ] Validar formateo de números
- [ ] Verificar responsive design
- [ ] Optimizar performance

### Fase 7: Testing y Validación (1 hora)
- [ ] Probar con diferentes volúmenes de datos
- [ ] Testear error handling (BFF offline)
- [ ] Validar accesibilidad
- [ ] Verificar en diferentes navegadores
- [ ] Code review y refactoring

**Total estimado: 11 horas**

---

## 📝 NOTAS IMPORTANTES

### Restricciones:
- **NO modificar** la estructura de parallel routes existente
- **NO cambiar** las librerías de gráficas (mantener Recharts)
- **NO usar** datos mock en producción
- **NO eliminar** componentes existentes hasta verificar que los nuevos funcionan

### Mejores Prácticas:
- **USAR** los componentes shadcn/ui existentes
- **MANTENER** el patrón de Server Components con async/await
- **APLICAR** formateo de números con `formatNumber`
- **SEGUIR** las convenciones de código del proyecto (TypeScript strict, ESLint)
- **IMPLEMENTAR** error boundaries para cada componente
- **AGREGAR** logs para debugging

### Manejo de Errores:
```typescript
try {
  const data = await dashboardService.getRecentTransactions();
  return <RecentTransactions data={data} />;
} catch (error) {
  console.error('Error loading transactions:', error);
  return (
    <Card>
      <CardContent className="flex items-center justify-center h-40">
        <Alert variant="destructive">
          <AlertDescription>
            Error al cargar transacciones. Por favor, intente nuevamente.
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
}
```

### Loading States:
```typescript
<Suspense fallback={<TransactionsSkeleton />}>
  <RecentTransactions />
</Suspense>
```

---

## 🔍 VALIDACIÓN FINAL

Antes de considerar la tarea completa, verificar:

1. ✅ Todas las gráficas muestran datos reales del BFF
2. ✅ Los números están formateados con separadores de miles (estilo colombiano)
3. ✅ Las tendencias se calculan correctamente
4. ✅ Los colores y diseño coinciden con el dashboard original
5. ✅ Los loading states funcionan correctamente
6. ✅ El error handling muestra mensajes amigables
7. ✅ El dashboard es responsive en todos los tamaños de pantalla
8. ✅ No hay errores de TypeScript
9. ✅ No hay warnings en la consola
10. ✅ El auto-refresh funciona cada 5 minutos

---

**Fecha de creación:** 2026-04-14  
**Versión:** 1.0  
**Autor:** Memory Agent - ERP Frutos Secos
