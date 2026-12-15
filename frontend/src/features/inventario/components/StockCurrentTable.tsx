'use client';

import { useRouter } from 'next/navigation';
import { useCurrentStock } from '../hooks/useRealtimeStock';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Eye } from 'lucide-react';
import type { StockCurrentFilters } from '../types/realtime-stock.types';

const fmt = (n: number, max = 2) =>
  new Intl.NumberFormat('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: max }).format(n);

export function StockCurrentTable({ filters = {} }: { filters?: StockCurrentFilters }) {
  const router = useRouter();
  const { data, isLoading, error } = useCurrentStock(filters);
  const rows = data?.data || [];

  const handleView = (item_code: string, warehouse: string) => {
    router.push(
      `/dashboard/inventario/stock/${encodeURIComponent(item_code)}/${encodeURIComponent(warehouse)}`
    );
  };

  if (isLoading) return <TableSkeleton />;
  if (error) {
    return (
      <div className='p-6 border rounded-md bg-red-50 text-red-700'>
        Error cargando stock: {String(error)}
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className='p-6 border rounded-md bg-muted/30 text-center text-muted-foreground'>
        No hay stock disponible con los filtros actuales.
      </div>
    );
  }

  return (
    <div className='rounded-md border overflow-x-auto'>
      <table className='w-full text-sm'>
        <thead className='bg-muted/50 sticky top-0'>
          <tr>
            <th className='p-3 text-left'>Producto</th>
            <th className='p-3 text-left'>Bodega</th>
            <th className='p-3 text-right'>Stock Actual</th>
            <th className='p-3 text-right'>Reservado</th>
            <th className='p-3 text-right'>Por Recibir</th>
            <th className='p-3 text-right'>Proyectado</th>
            <th className='p-3 text-right'>Valor COP</th>
            <th className='p-3 text-right'>Costo Unit.</th>
            <th className='p-3 text-center'>UOM</th>
            <th className='p-3 text-center'>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((bin) => (
            <tr key={bin.name} className='border-t hover:bg-muted/30'>
              <td className='p-3 font-medium'>{bin.item_code}</td>
              <td className='p-3 text-muted-foreground text-xs'>{bin.warehouse}</td>
              <td className='p-3 text-right font-bold text-green-700'>{fmt(bin.actual_qty)}</td>
              <td className='p-3 text-right text-orange-600'>{fmt(bin.reserved_qty)}</td>
              <td className='p-3 text-right text-amber-600'>{fmt(bin.ordered_qty)}</td>
              <td className='p-3 text-right text-blue-600 font-medium'>{fmt(bin.projected_qty)}</td>
              <td className='p-3 text-right font-mono'>${fmt(bin.stock_value, 0)}</td>
              <td className='p-3 text-right text-xs text-muted-foreground font-mono'>${fmt(bin.valuation_rate, 2)}</td>
              <td className='p-3 text-center'>
                <Badge variant='outline'>{bin.stock_uom}</Badge>
              </td>
              <td className='p-3 text-center'>
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() => handleView(bin.item_code, bin.warehouse)}
                >
                  <Eye className='h-3 w-3 mr-1' />
                  Ver
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className='bg-muted/30 border-t-2'>
          <tr>
            <td className='p-3 font-semibold' colSpan={2}>Total: {rows.length} registros</td>
            <td className='p-3 text-right font-bold text-green-700'>
              {fmt(rows.reduce((s, r) => s + r.actual_qty, 0))}
            </td>
            <td colSpan={3}></td>
            <td className='p-3 text-right font-bold'>
              ${fmt(rows.reduce((s, r) => s + r.stock_value, 0), 0)}
            </td>
            <td colSpan={3}></td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className='rounded-md border'>
      <table className='w-full'>
        <thead className='bg-muted/50'>
          <tr>
            {[...Array(10)].map((_, i) => (
              <th key={i} className='p-3'>
                <Skeleton className='h-4 w-full' />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...Array(6)].map((_, i) => (
            <tr key={i} className='border-t'>
              {[...Array(10)].map((_, j) => (
                <td key={j} className='p-3'>
                  <Skeleton className='h-4 w-full' />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
