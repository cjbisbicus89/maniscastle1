'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useCurrentStock } from '../hooks/useRealtimeStock';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import type { Batch } from '@/features/compras/types/purchase.types';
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
import { AlertTriangle, CheckCircle2, Eye, ShieldAlert, XCircle } from 'lucide-react';
import type { StockCurrentFilters } from '../types/realtime-stock.types';

const fmt = (n: number, max = 2) =>
  new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: max
  }).format(n);

const PAGE_SIZE = 20;

type RotationFilter = 'ALL' | 'EXPIRING_SOON' | 'EXPIRED' | 'QUARANTINE';

interface ItemFefoSummary {
  status: 'EXPIRED' | 'EXPIRING_SOON' | 'VALID' | 'NO_BATCH';
  daysLeft: number | null;
  urgentBatch: Batch | null;
  expiredCount: number;
  expiringSoonCount: number;
  quarantineCount: number;
  quarantineBatches: Batch[];
  activeBatchesCount: number;
}

function getDaysUntil(expiryDate?: string): number | null {
  if (!expiryDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${expiryDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(exp.getTime())) return null;
  return Math.ceil((exp.getTime() - today.getTime()) / 86400000);
}

export function StockCurrentTable({ filters = {} }: { filters?: StockCurrentFilters }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { data, isLoading, error } = useCurrentStock(filters);
  const rows = data?.data || [];

  // Consultar lotes vía BFF para cruzar alertas FEFO (vencidos / por vencer <= 30d) y Cuarentena
  const { data: batchesRaw } = useQuery({
    queryKey: ['inventory', 'current-stock', 'batches-fefo'],
    queryFn: async (): Promise<Batch[]> => {
      try {
        const res = await purchaseManagementService.getBatches({
          page: 1,
          page_size: 300,
          order_by: 'expiry_date',
          order: 'asc'
        });
        const list = res?.data?.data || (Array.isArray(res?.data) ? (res.data as unknown as Batch[]) : []);
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    },
    staleTime: 30_000
  });

  const batches = batchesRaw || [];
  const [rotationFilter, setRotationFilter] = useState<RotationFilter>('ALL');
  const [togglingBatch, setTogglingBatch] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const fefoByItem = useMemo(() => {
    const map = new Map<string, ItemFefoSummary>();
    const grouped = new Map<string, Batch[]>();

    for (const b of batches) {
      const code = String(b.item || '').trim();
      if (!code) continue;
      if (!grouped.has(code)) grouped.set(code, []);
      grouped.get(code)!.push(b);
    }

    for (const [itemCode, itemBatches] of grouped.entries()) {
      const quarantineBatches = itemBatches.filter((b) => Boolean(b.disabled));
      const activeBatches = itemBatches.filter((b) => !b.disabled);

      let expiredCount = 0;
      let expiringSoonCount = 0;
      let urgentBatch: Batch | null = null;
      let minDays: number | null = null;

      for (const b of activeBatches) {
        const d = getDaysUntil(b.expiry_date);
        if (d !== null) {
          if (d <= 0) expiredCount++;
          else if (d <= 30) expiringSoonCount++;
          if (minDays === null || d < minDays) {
            minDays = d;
            urgentBatch = b;
          }
        }
      }

      let status: ItemFefoSummary['status'] = 'NO_BATCH';
      if (expiredCount > 0) status = 'EXPIRED';
      else if (expiringSoonCount > 0) status = 'EXPIRING_SOON';
      else if (activeBatches.length > 0) status = 'VALID';

      map.set(itemCode, {
        status,
        daysLeft: minDays,
        urgentBatch,
        expiredCount,
        expiringSoonCount,
        quarantineCount: quarantineBatches.length,
        quarantineBatches,
        activeBatchesCount: activeBatches.length
      });
    }

    return map;
  }, [batches]);

  const rotationCounts = useMemo(() => {
    let expiringSoon = 0;
    let expired = 0;
    let quarantine = 0;
    for (const r of rows) {
      const info = fefoByItem.get(r.item_code);
      if (!info) continue;
      if (info.status === 'EXPIRING_SOON') expiringSoon++;
      if (info.status === 'EXPIRED') expired++;
      if (info.quarantineCount > 0) quarantine++;
    }
    return {
      all: rows.length,
      expiringSoon,
      expired,
      quarantine
    };
  }, [rows, fefoByItem]);

  const filteredRows = useMemo(() => {
    const list = rows.filter((bin) => {
      const info = fefoByItem.get(bin.item_code);
      if (rotationFilter === 'EXPIRING_SOON') return info?.status === 'EXPIRING_SOON';
      if (rotationFilter === 'EXPIRED') return info?.status === 'EXPIRED';
      if (rotationFilter === 'QUARANTINE') return Boolean(info && info.quarantineCount > 0);
      return true;
    });

    // Ordenar prioridad FEFO: vencidos y por vencer primero para facilitar la rotación en planta
    const rank = (itemCode: string) => {
      const info = fefoByItem.get(itemCode);
      if (!info) return 4;
      if (info.status === 'EXPIRED') return 0;
      if (info.status === 'EXPIRING_SOON') return 1;
      if (info.quarantineCount > 0) return 2;
      return 3;
    };

    return [...list].sort((a, b) => {
      const ra = rank(a.item_code);
      const rb = rank(b.item_code);
      if (ra !== rb) return ra - rb;
      const da = fefoByItem.get(a.item_code)?.daysLeft ?? 99999;
      const db = fefoByItem.get(b.item_code)?.daysLeft ?? 99999;
      if (da !== db) return da - db;
      return a.item_code.localeCompare(b.item_code);
    });
  }, [rows, fefoByItem, rotationFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filters, rotationFilter, rows.length]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(
    () => filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredRows, safePage]
  );

  const handleView = (item_code: string, warehouse: string) => {
    router.push(
      `/dashboard/inventario/stock/${encodeURIComponent(item_code)}/${encodeURIComponent(warehouse)}`
    );
  };

  const handleQuickQuarantine = async (batch: Batch) => {
    try {
      setTogglingBatch(batch.name);
      await purchaseManagementService.updateBatch(batch.name, { disabled: 1 });
      toast.success(`Lote ${batch.batch_id || batch.name} enviado a Cuarentena.`);
      await qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] });
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo enviar el lote a cuarentena.');
    } finally {
      setTogglingBatch(null);
    }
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
    <div className='space-y-4'>
      {/* 4 KPIs ejecutivos de Stock, Rotación FEFO y Cuarentena */}
      <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <button
          type='button'
          onClick={() => setRotationFilter('ALL')}
          className={`flex min-h-[76px] flex-col justify-center rounded-xl border bg-white px-4 py-3 text-left shadow-xs transition dark:bg-card ${
            rotationFilter === 'ALL'
              ? 'border-emerald-600 ring-1 ring-emerald-600/20'
              : 'border-emerald-950/10 hover:border-emerald-400'
          }`}
        >
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
            Registros en Stock
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
            {rotationCounts.all}
          </p>
        </button>

        <button
          type='button'
          onClick={() =>
            setRotationFilter((cur) => (cur === 'EXPIRING_SOON' ? 'ALL' : 'EXPIRING_SOON'))
          }
          className={`flex min-h-[76px] flex-col justify-center rounded-xl border bg-white px-4 py-3 text-left shadow-xs transition dark:bg-card ${
            rotationFilter === 'EXPIRING_SOON'
              ? 'border-amber-600 ring-1 ring-amber-600/25'
              : 'border-amber-200/80 hover:border-amber-400'
          }`}
        >
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-800'>
            Por Vencer (≤30d · Rotar)
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>
            {rotationCounts.expiringSoon}
          </p>
        </button>

        <button
          type='button'
          onClick={() => setRotationFilter((cur) => (cur === 'EXPIRED' ? 'ALL' : 'EXPIRED'))}
          className={`flex min-h-[76px] flex-col justify-center rounded-xl border bg-white px-4 py-3 text-left shadow-xs transition dark:bg-card ${
            rotationFilter === 'EXPIRED'
              ? 'border-rose-600 ring-1 ring-rose-600/25'
              : 'border-rose-200/80 hover:border-rose-400'
          }`}
        >
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-rose-800'>
            Lotes Vencidos
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-rose-700'>
            {rotationCounts.expired}
          </p>
        </button>

        <button
          type='button'
          onClick={() => setRotationFilter((cur) => (cur === 'QUARANTINE' ? 'ALL' : 'QUARANTINE'))}
          className={`flex min-h-[76px] flex-col justify-center rounded-xl border bg-white px-4 py-3 text-left shadow-xs transition dark:bg-card ${
            rotationFilter === 'QUARANTINE'
              ? 'border-purple-600 ring-1 ring-purple-600/25'
              : 'border-purple-200/80 hover:border-purple-400'
          }`}
        >
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-purple-800'>
            En Cuarentena
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-purple-700'>
            {rotationCounts.quarantine}
          </p>
        </button>
      </div>

      {/* Filtros rápidos de Rotación FEFO y Cuarentena */}
      <div className='flex flex-wrap items-center gap-2 rounded-xl border border-emerald-950/10 bg-white p-2 shadow-xs dark:bg-card print:hidden'>
        <Button
          type='button'
          size='sm'
          variant={rotationFilter === 'ALL' ? 'default' : 'ghost'}
          onClick={() => setRotationFilter('ALL')}
          className={
            rotationFilter === 'ALL'
              ? 'h-8 bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800'
              : 'h-8 text-xs text-slate-700 hover:bg-emerald-50'
          }
        >
          Todos ({rotationCounts.all})
        </Button>
        <Button
          type='button'
          size='sm'
          variant={rotationFilter === 'EXPIRING_SOON' ? 'default' : 'ghost'}
          onClick={() => setRotationFilter('EXPIRING_SOON')}
          className={
            rotationFilter === 'EXPIRING_SOON'
              ? 'h-8 gap-1.5 bg-amber-600 text-xs font-semibold text-white hover:bg-amber-700'
              : 'h-8 gap-1.5 text-xs text-amber-800 hover:bg-amber-50'
          }
        >
          <AlertTriangle className='h-3.5 w-3.5' />
          Por Vencer ≤30d ({rotationCounts.expiringSoon})
        </Button>
        <Button
          type='button'
          size='sm'
          variant={rotationFilter === 'EXPIRED' ? 'default' : 'ghost'}
          onClick={() => setRotationFilter('EXPIRED')}
          className={
            rotationFilter === 'EXPIRED'
              ? 'h-8 gap-1.5 bg-rose-600 text-xs font-semibold text-white hover:bg-rose-700'
              : 'h-8 gap-1.5 text-xs text-rose-700 hover:bg-rose-50'
          }
        >
          <XCircle className='h-3.5 w-3.5' />
          Vencidos ({rotationCounts.expired})
        </Button>
        <Button
          type='button'
          size='sm'
          variant={rotationFilter === 'QUARANTINE' ? 'default' : 'ghost'}
          onClick={() => setRotationFilter('QUARANTINE')}
          className={
            rotationFilter === 'QUARANTINE'
              ? 'h-8 gap-1.5 bg-purple-700 text-xs font-semibold text-white hover:bg-purple-800'
              : 'h-8 gap-1.5 text-xs text-purple-800 hover:bg-purple-50'
          }
        >
          <ShieldAlert className='h-3.5 w-3.5' />
          En Cuarentena ({rotationCounts.quarantine})
        </Button>
      </div>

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
              <TableHead className='min-w-[175px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Rotación FEFO / Cuarentena
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Stock Actual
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
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 print:hidden'>
                Acciones
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className='py-8 text-center text-sm text-muted-foreground'>
                  No hay productos en stock con este filtro de vencimiento o cuarentena.
                </TableCell>
              </TableRow>
            ) : (
              paginatedRows.map((bin) => {
                const fefo = fefoByItem.get(bin.item_code);
                const isExpired = fefo?.status === 'EXPIRED';
                const isExpiringSoon = fefo?.status === 'EXPIRING_SOON';
                const hasQuarantine = Boolean(fefo && fefo.quarantineCount > 0);

                return (
                  <TableRow
                    key={bin.name}
                    className={
                      isExpired
                        ? 'bg-rose-50/40 hover:bg-rose-50/70'
                        : isExpiringSoon
                          ? 'bg-amber-50/35 hover:bg-amber-50/65'
                          : 'hover:bg-emerald-50/30'
                    }
                  >
                    <TableCell className='align-top'>
                      <div className='font-mono text-xs font-semibold text-foreground'>
                        {bin.item_code}
                      </div>
                      <div className='mt-0.5 text-[11px] text-muted-foreground'>
                        Costo unit.: ${fmt(bin.valuation_rate, 2)}
                      </div>
                    </TableCell>

                    <TableCell className='align-top text-xs text-muted-foreground'>
                      {bin.warehouse}
                    </TableCell>

                    <TableCell className='align-top'>
                      <div className='flex flex-col gap-1'>
                        {isExpired && fefo?.urgentBatch && (
                          <div className='flex flex-wrap items-center gap-1'>
                            <Badge
                              variant='outline'
                              className='border-rose-300 bg-rose-100 text-[10px] font-semibold text-rose-800'
                            >
                              <XCircle className='mr-1 h-3 w-3' />
                              Vencido ({Math.abs(fefo.daysLeft ?? 0)}d)
                            </Badge>
                            <span className='font-mono text-[10px] text-rose-700'>
                              {fefo.urgentBatch.batch_id || fefo.urgentBatch.name}
                            </span>
                          </div>
                        )}

                        {!isExpired && isExpiringSoon && fefo?.urgentBatch && (
                          <div className='flex flex-wrap items-center gap-1'>
                            <Badge
                              variant='outline'
                              className='border-amber-300 bg-amber-100 text-[10px] font-semibold text-amber-900'
                            >
                              <AlertTriangle className='mr-1 h-3 w-3' />
                              Rotar · vence en {fefo.daysLeft}d
                            </Badge>
                            <span className='font-mono text-[10px] text-amber-800'>
                              {fefo.urgentBatch.batch_id || fefo.urgentBatch.name}
                            </span>
                          </div>
                        )}

                        {!isExpired && !isExpiringSoon && fefo?.status === 'VALID' && (
                          <Badge
                            variant='outline'
                            className='w-fit border-emerald-200 bg-emerald-50 text-[10px] font-medium text-emerald-800'
                          >
                            <CheckCircle2 className='mr-1 h-3 w-3' />
                            {fefo.daysLeft !== null ? `Vigente (${fefo.daysLeft}d)` : 'Vigente'}
                          </Badge>
                        )}

                        {(!fefo || fefo.status === 'NO_BATCH') && !hasQuarantine && (
                          <span className='text-[11px] text-muted-foreground'>Sin lote con fecha</span>
                        )}

                        {hasQuarantine && fefo && (
                          <Badge
                            variant='outline'
                            className='w-fit border-purple-300 bg-purple-100 text-[10px] font-semibold text-purple-900'
                            title={fefo.quarantineBatches
                              .map((b) => b.batch_id || b.name)
                              .join(', ')}
                          >
                            <ShieldAlert className='mr-1 h-3 w-3' />
                            Cuarentena ({fefo.quarantineCount}{' '}
                            {fefo.quarantineCount === 1 ? 'lote' : 'lotes'})
                          </Badge>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className='whitespace-nowrap align-top text-right tabular-nums'>
                      <div className='font-bold text-emerald-700'>
                        {fmt(bin.actual_qty)}{' '}
                        <span className='text-[11px] font-medium text-muted-foreground'>
                          {bin.stock_uom}
                        </span>
                      </div>
                      {bin.reserved_qty > 0 && (
                        <div className='text-[10px] text-orange-600'>
                          Res.: {fmt(bin.reserved_qty)}
                        </div>
                      )}
                    </TableCell>

                    <TableCell className='whitespace-nowrap align-top text-right tabular-nums text-amber-600'>
                      {fmt(bin.ordered_qty)}
                    </TableCell>

                    <TableCell className='whitespace-nowrap align-top text-right font-medium tabular-nums text-blue-600'>
                      {fmt(bin.projected_qty)}
                    </TableCell>

                    <TableCell className='whitespace-nowrap align-top text-right font-mono text-xs font-semibold tabular-nums'>
                      ${fmt(bin.stock_value, 0)}
                    </TableCell>

                    <TableCell className='whitespace-nowrap align-top text-right print:hidden'>
                      <div className='inline-flex items-center justify-end gap-1'>
                        <Button
                          size='sm'
                          variant='outline'
                          className='h-7 px-2.5 text-xs'
                          onClick={() => handleView(bin.item_code, bin.warehouse)}
                        >
                          <Eye className='mr-1 h-3.5 w-3.5' />
                          Ver
                        </Button>
                        {isExpired && fefo?.urgentBatch && (
                          <Button
                            size='sm'
                            variant='outline'
                            disabled={togglingBatch === fefo.urgentBatch.name}
                            onClick={() => handleQuickQuarantine(fefo.urgentBatch!)}
                            title='Enviar lote vencido a Cuarentena para bloquear consumo'
                            className='h-7 border-purple-300 bg-purple-50 px-2 text-xs text-purple-800 hover:bg-purple-100'
                          >
                            <ShieldAlert className='mr-1 h-3.5 w-3.5' />
                            Cuarentena
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
          <TableFooter className='border-t bg-slate-50/80 dark:bg-muted/30'>
            <TableRow>
              <TableCell className='text-xs font-semibold' colSpan={3}>
                Total mostrado: {filteredRows.length} registros
              </TableCell>
              <TableCell className='text-right font-bold tabular-nums text-emerald-700'>
                {fmt(filteredRows.reduce((s, r) => s + r.actual_qty, 0))}
              </TableCell>
              <TableCell colSpan={2} />
              <TableCell className='text-right font-mono text-xs font-bold tabular-nums'>
                ${fmt(filteredRows.reduce((s, r) => s + r.stock_value, 0), 0)}
              </TableCell>
              <TableCell className='print:hidden' />
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      <TablePagination
        page={safePage}
        totalPages={totalPages}
        totalItems={filteredRows.length}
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
            {[...Array(8)].map((_, i) => (
              <TableHead key={i}>
                <Skeleton className='h-4 w-full' />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {[...Array(6)].map((_, i) => (
            <TableRow key={i}>
              {[...Array(8)].map((_, j) => (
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
