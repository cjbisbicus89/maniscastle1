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

function translateVoucherType(raw?: string | null): { label: string; badgeClass: string } {
  const val = String(raw || '').trim();
  const lower = val.toLowerCase();
  if (lower === 'stock entry' || lower.includes('stock entry') || lower.includes('movimiento')) {
    return {
      label: 'Despacho / Mov.',
      badgeClass: 'border-blue-200 bg-blue-50 text-blue-800'
    };
  }
  if (lower === 'purchase receipt' || lower.includes('recepción') || lower.includes('recepcion')) {
    return {
      label: 'Recepción Compra',
      badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800'
    };
  }
  if (lower === 'pos invoice' || lower.includes('pos')) {
    return {
      label: 'Venta POS',
      badgeClass: 'border-teal-200 bg-teal-50 text-teal-800'
    };
  }
  if (lower === 'sales invoice' || lower.includes('factura') || lower.includes('venta')) {
    return {
      label: 'Factura Venta',
      badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-800'
    };
  }
  if (lower === 'delivery note' || lower.includes('entrega')) {
    return {
      label: 'Nota de Entrega',
      badgeClass: 'border-amber-200 bg-amber-50 text-amber-800'
    };
  }
  if (lower === 'stock reconciliation' || lower.includes('ajuste') || lower.includes('concili')) {
    return {
      label: 'Ajuste Inventario',
      badgeClass: 'border-purple-200 bg-purple-50 text-purple-800'
    };
  }
  return {
    label: val || 'Documento',
    badgeClass: 'border-slate-200 bg-slate-50 text-slate-700'
  };
}

function getBatchExpiryBadge(batch_no: string | null, expiry_date: string | null) {
  if (!batch_no) return null;
  if (!expiry_date) {
    return (
      <Badge variant='outline' className='mt-1 border-slate-200 bg-slate-50 text-[10px] font-mono text-slate-700'>
        Lote: {batch_no}
      </Badge>
    );
  }
  const days = differenceInDays(new Date(expiry_date), new Date());
  if (days < 0) {
    return (
      <div className='mt-1 flex flex-wrap items-center gap-1'>
        <XCircle className='h-3 w-3 shrink-0 text-red-600' />
        <Badge variant='destructive' className='text-[10px] font-mono'>
          {batch_no}
        </Badge>
        <span className='text-[10px] font-medium text-red-600'>Vencido ({Math.abs(days)}d)</span>
      </div>
    );
  }
  if (days <= 30) {
    return (
      <div className='mt-1 flex flex-wrap items-center gap-1'>
        <AlertTriangle className='h-3 w-3 shrink-0 text-amber-600' />
        <Badge variant='outline' className='border-amber-300 bg-amber-50 text-[10px] font-mono text-amber-900'>
          {batch_no}
        </Badge>
        <span className='text-[10px] font-medium text-amber-700'>{days}d</span>
      </div>
    );
  }
  return (
    <div className='mt-1 flex flex-wrap items-center gap-1'>
      <Badge variant='outline' className='border-emerald-200 bg-emerald-50/70 text-[10px] font-mono text-emerald-800'>
        {batch_no}
      </Badge>
      <span className='text-[10px] text-emerald-700'>{days}d</span>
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

  const stats = useMemo(() => {
    let entries = 0;
    let exits = 0;
    let netImpact = 0;
    for (const r of rows) {
      if (r.movement_type === 'ENTRADA') entries++;
      else if (r.movement_type === 'SALIDA') exits++;
      netImpact += Number(r.value_impact || 0);
    }
    return {
      total: rows.length,
      entries,
      exits,
      netImpact
    };
  }, [rows]);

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
    <div className='space-y-4'>
      {/* 4 KPIs ejecutivos uniformes */}
      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
            Total Movimientos
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
            {stats.total}
          </p>
        </div>

        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
            Entradas (+)
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>
            {stats.entries}
          </p>
        </div>

        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-rose-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-rose-700'>
            Salidas (−)
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-rose-700'>
            {stats.exits}
          </p>
        </div>

        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
            Impacto Neto COP
          </p>
          <p
            className={`mt-1 truncate text-2xl font-bold leading-none tabular-nums ${
              stats.netImpact >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {stats.netImpact >= 0 ? '+' : ''}${fmt(stats.netImpact, 0)}
          </p>
        </div>
      </div>

      {/* Tabla compacta de 6 columnas (sin desbordamiento en escritorio) */}
      <div className='overflow-hidden rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
        <Table>
          <TableHeader className='bg-slate-50/80 dark:bg-muted/40'>
            <TableRow>
              <TableHead className='w-[150px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Fecha / Tipo
              </TableHead>
              <TableHead className='min-w-[190px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Producto / Lote
              </TableHead>
              <TableHead className='min-w-[160px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Bodega
              </TableHead>
              <TableHead className='w-[130px] text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Cant. / Saldo
              </TableHead>
              <TableHead className='w-[115px] text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Impacto COP
              </TableHead>
              <TableHead className='min-w-[210px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Documento / Detalle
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
                  : 'text-rose-700';
              const voucher = translateVoucherType(m.voucher_type);

              return (
                <TableRow key={m.name} className='hover:bg-emerald-50/30'>
                  {/* Fecha, tipo y usuario */}
                  <TableCell className='whitespace-nowrap align-top'>
                    <div className='flex items-center gap-1.5'>
                      {isEntry && (
                        <span className='inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-200'>
                          <ArrowUpCircle className='h-3 w-3' /> ENTRADA
                        </span>
                      )}
                      {isExit && (
                        <span className='inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-800 ring-1 ring-rose-200'>
                          <ArrowDownCircle className='h-3 w-3' /> SALIDA
                        </span>
                      )}
                      {isTransfer && (
                        <span className='inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-800 ring-1 ring-blue-200'>
                          <ArrowRightLeft className='h-3 w-3' /> TRASLADO
                        </span>
                      )}
                    </div>
                    <div className='mt-1 text-xs font-medium text-slate-700'>
                      {m.posting_date}{' '}
                      <span className='text-[10px] text-muted-foreground'>
                        {m.posting_time?.substring(0, 5)}
                      </span>
                    </div>
                    <div className='truncate max-w-[140px] text-[10px] text-muted-foreground' title={m.owner}>
                      {m.owner}
                    </div>
                  </TableCell>

                  {/* Producto y Lote */}
                  <TableCell className='align-top'>
                    <div className='font-mono text-xs font-semibold text-foreground break-words'>
                      {m.item_code}
                    </div>
                    {m.batch_no && getBatchExpiryBadge(m.batch_no, m.batch_expiry_date)}
                  </TableCell>

                  {/* Bodega */}
                  <TableCell className='align-top text-xs text-slate-600'>
                    {isTransfer && m.from_warehouse && m.to_warehouse ? (
                      <div className='space-y-0.5'>
                        <div className='font-medium text-slate-700'>{m.from_warehouse}</div>
                        <div className='text-[11px] text-blue-700'>→ {m.to_warehouse}</div>
                      </div>
                    ) : (
                      <span className='font-medium text-slate-700'>{m.warehouse}</span>
                    )}
                  </TableCell>

                  {/* Cantidad y Saldo posterior */}
                  <TableCell className='whitespace-nowrap align-top text-right tabular-nums'>
                    <div className={`text-sm font-bold ${colorQty}`}>
                      {isEntry ? '+' : isTransfer ? '↔ ' : '−'}
                      {fmt(m.qty_display)} {m.stock_uom}
                    </div>
                    <div className='mt-0.5 text-[11px] font-medium text-slate-500'>
                      Saldo: <span className='text-blue-700'>{fmt(m.qty_after_transaction)} {m.stock_uom}</span>
                    </div>
                  </TableCell>

                  {/* Impacto COP */}
                  <TableCell
                    className={`whitespace-nowrap align-top text-right font-mono text-xs font-semibold tabular-nums ${
                      m.value_impact >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {m.value_impact >= 0 ? '+' : ''}${fmt(m.value_impact, 0)}
                  </TableCell>

                  {/* Documento y Descripción */}
                  <TableCell className='align-top'>
                    <div className='flex flex-wrap items-center gap-1.5'>
                      <Badge variant='outline' className={`text-[10px] font-semibold ${voucher.badgeClass}`}>
                        {voucher.label}
                      </Badge>
                      <span className='font-mono text-[11px] font-medium text-slate-600'>
                        {m.voucher_no}
                      </span>
                    </div>
                    {m.description && (
                      <div
                        className='mt-1 max-w-[240px] truncate text-xs text-slate-700'
                        title={m.description}
                      >
                        {m.description}
                      </div>
                    )}
                    {m.voucher_metadata?.workflow_state && (
                      <Badge variant='outline' className='mt-1 border-slate-200 bg-slate-50 text-[10px] text-slate-700'>
                        {m.voucher_metadata.workflow_state}
                      </Badge>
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
            {[...Array(6)].map((_, i) => (
              <TableHead key={i}>
                <Skeleton className='h-4 w-full' />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {[...Array(8)].map((_, i) => (
            <TableRow key={i}>
              {[...Array(6)].map((_, j) => (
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
