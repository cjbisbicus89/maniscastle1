'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMovementHistory } from '../hooks/useRealtimeStock';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { TablePagination } from '@/components/ui/table-pagination';
import {
  ArrowUpCircle,
  ArrowDownCircle,
  ArrowRightLeft,
  AlertTriangle,
  XCircle
} from 'lucide-react';
import { differenceInDays } from 'date-fns';
import type { MovementHistoryFilters } from '../types/realtime-stock.types';

function getBatchExpiryBadge(batch_no: string | null, expiry_date: string | null) {
  if (!batch_no) return null;
  if (!expiry_date) {
    return (
      <Badge variant='outline' className='text-[10px]'>
        {batch_no}
      </Badge>
    );
  }
  const days = differenceInDays(new Date(expiry_date), new Date());
  if (days < 0) {
    return (
      <div className='flex flex-col gap-0.5'>
        <div className='flex items-center gap-1'>
          <XCircle className='h-3 w-3 shrink-0 text-red-600' />
          <Badge variant='destructive' className='text-[10px]'>
            {batch_no}
          </Badge>
        </div>
        <span className='text-[10px] font-medium text-red-600'>Vencido ({Math.abs(days)}d)</span>
      </div>
    );
  }
  if (days <= 30) {
    return (
      <div className='flex flex-col gap-0.5'>
        <div className='flex items-center gap-1'>
          <AlertTriangle className='h-3 w-3 shrink-0 text-orange-500' />
          <Badge variant='destructive' className='bg-orange-500 text-[10px]'>
            {batch_no}
          </Badge>
        </div>
        <span className='text-[10px] font-medium text-orange-600'>{days}d restantes</span>
      </div>
    );
  }
  if (days <= 90) {
    return (
      <div className='flex flex-col gap-0.5'>
        <div className='flex items-center gap-1'>
          <AlertTriangle className='h-3 w-3 shrink-0 text-yellow-500' />
          <Badge variant='outline' className='border-yellow-400 text-[10px] text-yellow-700'>
            {batch_no}
          </Badge>
        </div>
        <span className='text-[10px] text-yellow-600'>{days}d restantes</span>
      </div>
    );
  }
  return (
    <div className='flex flex-col gap-0.5'>
      <Badge variant='outline' className='border-emerald-400 text-[10px] text-emerald-700'>
        {batch_no}
      </Badge>
      <span className='text-[10px] text-emerald-600'>{days}d restantes</span>
    </div>
  );
}

const fmt = (n: number, max = 2) =>
  new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: max
  }).format(n);

const PAGE_SIZE = 20;

export function MovementHistoryTable({
  filters = {}
}: {
  filters?: MovementHistoryFilters;
}) {
  const { data, isLoading, error } = useMovementHistory(filters);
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

  if (isLoading) return <TableSkeleton />;
  if (error) {
    return (
      <div className='rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700'>
        Error: {String(error)}
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className='rounded-xl border border-emerald-950/10 bg-white p-8 text-center text-sm text-muted-foreground shadow-xs dark:bg-card'>
        No hay movimientos con los filtros actuales.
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
                Tipo
              </TableHead>
              <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Fecha/Hora
              </TableHead>
              <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Usuario
              </TableHead>
              <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Producto
              </TableHead>
              <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Bodega
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Cantidad
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Saldo Post.
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Impacto COP
              </TableHead>
              <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Documento
              </TableHead>
              <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Descripción
              </TableHead>
              <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Lote
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedRows.map((m) => {
              const isEntry = m.movement_type === 'ENTRADA';
              const isTransfer = m.movement_type === 'TRANSFERENCIA';
              const isExit = m.movement_type === 'SALIDA';
              const colorQty = isEntry
                ? 'text-emerald-700'
                : isTransfer
                  ? 'text-blue-700'
                  : 'text-red-700';

              return (
                <TableRow key={m.name} className='hover:bg-emerald-50/30'>
                  <TableCell>
                    {isEntry && (
                      <span className='inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-emerald-700'>
                        <ArrowUpCircle className='h-4 w-4' /> ENTRADA
                      </span>
                    )}
                    {isExit && (
                      <span className='inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-red-600'>
                        <ArrowDownCircle className='h-4 w-4' /> SALIDA
                      </span>
                    )}
                    {isTransfer && (
                      <span className='inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-blue-600'>
                        <ArrowRightLeft className='h-4 w-4' /> TRANSFER
                      </span>
                    )}
                  </TableCell>
                  <TableCell className='whitespace-nowrap text-xs text-muted-foreground'>
                    <div>{m.posting_date}</div>
                    <div className='text-[10px] opacity-70'>{m.posting_time?.substring(0, 8)}</div>
                  </TableCell>
                  <TableCell className='text-xs text-muted-foreground'>{m.owner}</TableCell>
                  <TableCell className='font-mono text-xs font-semibold text-foreground'>
                    {m.item_code}
                  </TableCell>
                  <TableCell className='max-w-[200px] truncate text-xs text-muted-foreground'>
                    {isTransfer && m.from_warehouse && m.to_warehouse ? (
                      <span>
                        <b>{m.from_warehouse}</b> → <b>{m.to_warehouse}</b>
                      </span>
                    ) : (
                      m.warehouse
                    )}
                  </TableCell>
                  <TableCell className={`whitespace-nowrap text-right font-bold tabular-nums ${colorQty}`}>
                    {isEntry ? '+' : isTransfer ? '↔' : '-'}
                    {fmt(m.qty_display)} {m.stock_uom}
                  </TableCell>
                  <TableCell className='whitespace-nowrap text-right font-medium tabular-nums text-blue-700'>
                    {fmt(m.qty_after_transaction)} {m.stock_uom}
                  </TableCell>
                  <TableCell
                    className={`whitespace-nowrap text-right font-mono text-xs tabular-nums ${
                      m.value_impact >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {m.value_impact >= 0 ? '+' : ''}${fmt(m.value_impact, 0)}
                  </TableCell>
                  <TableCell>
                    <div className='flex flex-col'>
                      <Badge variant='secondary' className='w-fit text-[10px]'>
                        {m.voucher_type}
                      </Badge>
                      <span className='mt-0.5 text-xs text-muted-foreground'>{m.voucher_no}</span>
                    </div>
                  </TableCell>
                  <TableCell className='max-w-[220px] truncate text-xs'>
                    <div className='truncate font-medium' title={m.description}>
                      {m.description}
                    </div>
                    {m.voucher_metadata?.workflow_state && (
                      <Badge variant='outline' className='mt-0.5 text-[10px]'>
                        {m.voucher_metadata.workflow_state}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className='min-w-[120px]'>
                    {m.batch_no ? (
                      getBatchExpiryBadge(m.batch_no, m.batch_expiry_date)
                    ) : (
                      <span className='text-muted-foreground'>—</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <TablePagination
        page={safePage}
        totalPages={totalPages}
        totalItems={rows.length}
        pageSize={PAGE_SIZE}
        currentCount={paginatedRows.length}
        onPageChange={setCurrentPage}
        itemLabel='movimientos'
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
            {[...Array(11)].map((_, i) => (
              <TableHead key={i}>
                <Skeleton className='h-4 w-full' />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {[...Array(8)].map((_, i) => (
            <TableRow key={i}>
              {[...Array(11)].map((_, j) => (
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
