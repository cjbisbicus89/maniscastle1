'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCurrentStock } from '../hooks/useRealtimeStock';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { TablePagination } from '@/components/ui/table-pagination';
import { Eye } from 'lucide-react';
import type { StockCurrentFilters } from '../types/realtime-stock.types';

const fmt = (n: number, max = 2) =>
  new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: max
  }).format(n);

const PAGE_SIZE = 20;

export function StockCurrentTable({ filters = {} }: { filters?: StockCurrentFilters }) {
  const router = useRouter();
  const { data, isLoading, error } = useCurrentStock(filters);
  const rows = data?.data || [];

  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [filters, rows.length]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(
    () => rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [rows, safePage]
  );

  const handleView = (item_code: string, warehouse: string) => {
    router.push(
      `/dashboard/inventario/stock/${encodeURIComponent(item_code)}/${encodeURIComponent(warehouse)}`
    );
  };

  if (isLoading) return <TableSkeleton />;
  if (error) {
    return (
      <div className='rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700'>
        Error cargando stock: {String(error)}
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className='rounded-xl border border-emerald-950/10 bg-white p-8 text-center text-sm text-muted-foreground shadow-xs dark:bg-card'>
        No hay stock disponible con los filtros actuales.
      </div>
    );
  }

  return (
    <div className='space-y-3'>
      <div className='overflow-hidden rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
        <Table>
          <TableHeader className='bg-slate-50/80 dark:bg-muted/40'>
            <TableRow>
              <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Producto
              </TableHead>
              <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Bodega
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Stock Actual
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Reservado
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Por Recibir
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Proyectado
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Valor COP
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Costo Unit.
              </TableHead>
              <TableHead className='text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                UOM
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Acciones
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedRows.map((bin) => (
              <TableRow key={bin.name} className='hover:bg-emerald-50/30'>
                <TableCell className='font-mono text-xs font-semibold text-foreground'>
                  {bin.item_code}
                </TableCell>
                <TableCell className='text-xs text-muted-foreground'>{bin.warehouse}</TableCell>
                <TableCell className='text-right font-bold tabular-nums text-emerald-700'>
                  {fmt(bin.actual_qty)}
                </TableCell>
                <TableCell className='text-right tabular-nums text-orange-600'>
                  {fmt(bin.reserved_qty)}
                </TableCell>
                <TableCell className='text-right tabular-nums text-amber-600'>
                  {fmt(bin.ordered_qty)}
                </TableCell>
                <TableCell className='text-right font-medium tabular-nums text-blue-600'>
                  {fmt(bin.projected_qty)}
                </TableCell>
                <TableCell className='text-right font-mono text-xs tabular-nums'>
                  ${fmt(bin.stock_value, 0)}
                </TableCell>
                <TableCell className='text-right font-mono text-xs tabular-nums text-muted-foreground'>
                  ${fmt(bin.valuation_rate, 2)}
                </TableCell>
                <TableCell className='text-center'>
                  <Badge variant='outline' className='text-[11px]'>
                    {bin.stock_uom}
                  </Badge>
                </TableCell>
                <TableCell className='text-right whitespace-nowrap'>
                  <Button
                    size='sm'
                    variant='outline'
                    className='h-7 px-2.5 text-xs'
                    onClick={() => handleView(bin.item_code, bin.warehouse)}
                  >
                    <Eye className='mr-1 h-3.5 w-3.5' />
                    Ver
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter className='border-t bg-slate-50/80 dark:bg-muted/30'>
            <TableRow>
              <TableCell className='text-xs font-semibold' colSpan={2}>
                Total general: {rows.length} registros
              </TableCell>
              <TableCell className='text-right font-bold tabular-nums text-emerald-700'>
                {fmt(rows.reduce((s, r) => s + r.actual_qty, 0))}
              </TableCell>
              <TableCell colSpan={3} />
              <TableCell className='text-right font-mono text-xs font-bold tabular-nums'>
                ${fmt(rows.reduce((s, r) => s + r.stock_value, 0), 0)}
              </TableCell>
              <TableCell colSpan={3} />
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      <TablePagination
        page={safePage}
        totalPages={totalPages}
        totalItems={rows.length}
        pageSize={PAGE_SIZE}
        currentCount={paginatedRows.length}
        onPageChange={setCurrentPage}
        itemLabel='registros'
      />
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className='overflow-hidden rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
      <Table>
        <TableHeader className='bg-slate-50/80'>
          <TableRow>
            {[...Array(10)].map((_, i) => (
              <TableHead key={i}>
                <Skeleton className='h-4 w-full' />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {[...Array(6)].map((_, i) => (
            <TableRow key={i}>
              {[...Array(10)].map((_, j) => (
                <TableCell key={j}>
                  <Skeleton className='h-4 w-full' />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
