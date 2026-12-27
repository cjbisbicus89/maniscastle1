'use client';

import { use } from 'react';
import Link from 'next/link';
import { ArrowLeft, RefreshCw, Package, Warehouse, TrendingUp, Layers, AlertTriangle, XCircle } from 'lucide-react';
import { differenceInDays } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCurrentStock, useBatchFefo } from '@/features/inventario/hooks/useRealtimeStock';
import { StockEvolutionChart } from '@/features/inventario/components/StockEvolutionChart';
import { FefoBatchList } from '@/features/inventario/components/FefoBatchList';
import { MovementHistoryTable } from '@/features/inventario/components/MovementHistoryTable';

interface PageProps {
  params: Promise<{ itemCode: string; warehouse: string }>;
}

const fmt = (n: number, max = 2) =>
  new Intl.NumberFormat('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: max }).format(n);

function StockWidgets({ item_code, warehouse }: { item_code: string; warehouse: string }) {
  const { data, isLoading, refetch } = useCurrentStock({ item_code, warehouse, limit: 1 });
  const balance = data?.data?.[0];

  return (
    <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'>
      <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
        <CardHeader className='flex flex-row items-center justify-between pb-2'>
          <CardTitle className='text-sm font-medium text-muted-foreground'>Stock Actual</CardTitle>
          <Package className='h-4 w-4 text-green-600' />
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className='h-8 bg-muted animate-pulse rounded' />
          ) : (
            <p className='text-2xl font-bold text-green-700'>
              {fmt(balance?.actual_qty ?? 0)} <span className='text-sm font-normal text-muted-foreground'>{balance?.stock_uom}</span>
            </p>
          )}
        </CardContent>
      </Card>

      <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
        <CardHeader className='flex flex-row items-center justify-between pb-2'>
          <CardTitle className='text-sm font-medium text-muted-foreground'>Reservado</CardTitle>
          <Layers className='h-4 w-4 text-orange-500' />
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className='h-8 bg-muted animate-pulse rounded' />
          ) : (
            <p className='text-2xl font-bold text-orange-600'>
              {fmt(balance?.reserved_qty ?? 0)} <span className='text-sm font-normal text-muted-foreground'>{balance?.stock_uom}</span>
            </p>
          )}
        </CardContent>
      </Card>

      <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
        <CardHeader className='flex flex-row items-center justify-between pb-2'>
          <CardTitle className='text-sm font-medium text-muted-foreground'>Proyectado</CardTitle>
          <TrendingUp className='h-4 w-4 text-blue-500' />
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className='h-8 bg-muted animate-pulse rounded' />
          ) : (
            <p className='text-2xl font-bold text-blue-600'>
              {fmt(balance?.projected_qty ?? 0)} <span className='text-sm font-normal text-muted-foreground'>{balance?.stock_uom}</span>
            </p>
          )}
        </CardContent>
      </Card>

      <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
        <CardHeader className='flex flex-row items-center justify-between pb-2'>
          <CardTitle className='text-sm font-medium text-muted-foreground'>Valor Inventario</CardTitle>
          <Warehouse className='h-4 w-4 text-purple-500' />
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className='h-8 bg-muted animate-pulse rounded' />
          ) : (
            <div>
              <p className='text-2xl font-bold font-mono'>
                ${fmt(balance?.stock_value ?? 0, 0)}
              </p>
              <p className='text-xs text-muted-foreground mt-0.5'>
                Costo unit.: ${fmt(balance?.valuation_rate ?? 0, 2)}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <div className='col-span-full flex justify-end'>
        <Button variant='ghost' size='sm' onClick={() => refetch()} className='gap-1.5'>
          <RefreshCw className='h-3.5 w-3.5' />
          Actualizar
        </Button>
      </div>
    </div>
  );
}

function FefoAlert({ item_code, warehouse }: { item_code: string; warehouse: string }) {
  const { data } = useBatchFefo(item_code, warehouse);
  const batches = data?.data ?? [];

  const expired = batches.filter(
    (b) => b.expiry_date && differenceInDays(new Date(b.expiry_date), new Date()) < 0
  );
  const critical = batches.filter((b) => {
    if (!b.expiry_date) return false;
    const d = differenceInDays(new Date(b.expiry_date), new Date());
    return d >= 0 && d <= 30;
  });
  const warning = batches.filter((b) => {
    if (!b.expiry_date) return false;
    const d = differenceInDays(new Date(b.expiry_date), new Date());
    return d > 30 && d <= 90;
  });

  if (!expired.length && !critical.length && !warning.length) return null;

  return (
    <div className='flex flex-col gap-2'>
      {expired.length > 0 && (
        <div className='flex items-start gap-2 rounded-md border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-800'>
          <XCircle className='h-4 w-4 mt-0.5 flex-shrink-0' />
          <span>
            <strong>{expired.length} lote{expired.length > 1 ? 's' : ''} VENCIDO{expired.length > 1 ? 'S' : ''}:</strong>{' '}
            {expired.map((b) => b.batch_no).join(', ')}
          </span>
        </div>
      )}
      {critical.length > 0 && (
        <div className='flex items-start gap-2 rounded-md border border-orange-300 bg-orange-50 px-4 py-2.5 text-sm text-orange-800'>
          <AlertTriangle className='h-4 w-4 mt-0.5 flex-shrink-0' />
          <span>
            <strong>{critical.length} lote{critical.length > 1 ? 's' : ''} vence en ≤30 días:</strong>{' '}
            {critical.map((b) => `${b.batch_no} (${differenceInDays(new Date(b.expiry_date!), new Date())}d)`).join(', ')}
          </span>
        </div>
      )}
      {warning.length > 0 && (
        <div className='flex items-start gap-2 rounded-md border border-yellow-300 bg-yellow-50 px-4 py-2.5 text-sm text-yellow-800'>
          <AlertTriangle className='h-4 w-4 mt-0.5 flex-shrink-0' />
          <span>
            <strong>{warning.length} lote{warning.length > 1 ? 's' : ''} vence en ≤90 días:</strong>{' '}
            {warning.map((b) => `${b.batch_no} (${differenceInDays(new Date(b.expiry_date!), new Date())}d)`).join(', ')}
          </span>
        </div>
      )}
    </div>
  );
}

export default function StockDetail360Page({ params }: PageProps) {
  const { itemCode, warehouse } = use(params);
  const item_code = decodeURIComponent(itemCode);
  const warehouseName = decodeURIComponent(warehouse);

  return (
    <div className='flex flex-col gap-5 p-3 sm:p-4 lg:p-6'>
      {/* Cabecera ejecutiva blanca */}
      <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex flex-wrap items-center gap-3'>
          <Link href='/dashboard/inventario/stock'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 whitespace-nowrap bg-white'>
              <ArrowLeft className='h-4 w-4' />
              Volver
            </Button>
          </Link>
          <div className='flex flex-wrap items-center gap-2'>
            <h1 className='text-base font-bold tracking-tight text-foreground sm:text-lg'>{item_code}</h1>
            <Badge variant='outline' className='border-emerald-200 bg-emerald-50 font-mono text-xs text-emerald-800'>
              Vista 360°
            </Badge>
            <span className='flex items-center gap-1 text-xs text-muted-foreground'>
              <Warehouse className='h-3.5 w-3.5' />
              {warehouseName}
            </span>
          </div>
        </div>
      </div>

      {/* Alertas FEFO */}
      <FefoAlert item_code={item_code} warehouse={warehouseName} />

      {/* Widgets de stock */}
      <StockWidgets item_code={item_code} warehouse={warehouseName} />

      {/* Gráfico de evolución */}
      <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
        <CardHeader>
          <CardTitle className='text-base flex items-center gap-2'>
            <TrendingUp className='h-4 w-4 text-green-600' />
            Evolución de Stock
          </CardTitle>
        </CardHeader>
        <CardContent>
          <StockEvolutionChart item_code={item_code} warehouse={warehouseName} />
        </CardContent>
      </Card>

      {/* Tabs: Historial + Lotes FEFO */}
      <Tabs defaultValue='historial'>
        <TabsList>
          <TabsTrigger value='historial'>Historial de Movimientos</TabsTrigger>
          <TabsTrigger value='fefo'>Lotes FEFO</TabsTrigger>
        </TabsList>

        <TabsContent value='historial' className='mt-4'>
          <MovementHistoryTable
            filters={{ item_code, warehouse: warehouseName, limit: 100 }}
          />
        </TabsContent>

        <TabsContent value='fefo' className='mt-4'>
          <FefoBatchList item_code={item_code} warehouse={warehouseName} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
