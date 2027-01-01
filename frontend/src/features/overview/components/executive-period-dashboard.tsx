'use client';

import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
import { realtimeStockService } from '@/features/inventario/services/realtime-stock.service';
import ventasManagementService from '@/features/ventas/services/ventas-management.service';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import {
  ArrowDownCircle,
  ArrowRightLeft,
  ArrowUpCircle,
  CalendarDays,
  Package,
  Printer,
  RefreshCw,
  Scale,
  TrendingDown,
  TrendingUp,
  Wallet
} from 'lucide-react';

type AccountingPeriod = 'DAY' | 'WEEK' | 'FORTNIGHT' | 'MONTH' | 'ALL';
type StockDirectionFilter = 'ALL' | 'EXITS' | 'ENTRIES';

interface AccountingRow {
  id: string;
  date: string;
  type: 'Venta POS' | 'Factura Venta' | 'Compra';
  party: string;
  income: number;
  expense: number;
}

const PERIOD_OPTIONS: Array<{ key: AccountingPeriod; label: string }> = [
  { key: 'DAY', label: 'Hoy (Día)' },
  { key: 'WEEK', label: 'Semana (7d)' },
  { key: 'FORTNIGHT', label: 'Quincena (15d)' },
  { key: 'MONTH', label: 'Mes (30d)' },
  { key: 'ALL', label: 'Todo' }
];

const fmtCop = (n: number) =>
  `$${new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(Math.round(Number(n) || 0))}`;

const fmtQty = (n: number) =>
  new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(Number(n) || 0);

function getPeriodCutoff(period: AccountingPeriod): string | null {
  if (period === 'ALL') return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  if (period === 'DAY') {
    return now.toISOString().slice(0, 10);
  }
  const daysBack = period === 'WEEK' ? 6 : period === 'FORTNIGHT' ? 14 : 29;
  const start = new Date(now.getTime() - daysBack * 86400000);
  return start.toISOString().slice(0, 10);
}

function isInPeriod(dateStr: string | undefined, cutoff: string | null): boolean {
  if (!cutoff) return true;
  if (!dateStr) return false;
  return dateStr.slice(0, 10) >= cutoff;
}

function extractList<T>(res: any): T[] {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.data?.data)) return res.data.data;
  return [];
}

const TABLE_PAGE_SIZE = 8;

export function ExecutivePeriodDashboard() {
  const qc = useQueryClient();
  const [period, setPeriod] = useState<AccountingPeriod>('MONTH');
  const [stockFilter, setStockFilter] = useState<StockDirectionFilter>('ALL');
  const [stockPage, setStockPage] = useState(1);
  const [acctPage, setAcctPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);

  const { data: stockRes, isLoading: loadingStock } = useQuery({
    queryKey: ['executive', 'current-stock'],
    queryFn: () => realtimeStockService.getCurrentStock({ only_positive: true, limit: 300 }),
    staleTime: 30_000
  });

  const { data: movementsRes, isLoading: loadingMovements } = useQuery({
    queryKey: ['executive', 'movements'],
    queryFn: () => realtimeStockService.getMovementHistory({ limit: 300 }),
    staleTime: 30_000
  });

  const { data: posRes, isLoading: loadingPos } = useQuery({
    queryKey: ['executive', 'pos-invoices'],
    queryFn: () =>
      ventasManagementService.getPOSInvoices({
        page: 1,
        page_size: 200,
        order_by: 'creation',
        order: 'desc'
      }),
    staleTime: 30_000
  });

  const { data: salesRes, isLoading: loadingSales } = useQuery({
    queryKey: ['executive', 'sales-invoices'],
    queryFn: () =>
      ventasManagementService.getSalesInvoices({
        page: 1,
        page_size: 200,
        order_by: 'creation',
        order: 'desc'
      }),
    staleTime: 30_000
  });

  const { data: poRes, isLoading: loadingPo } = useQuery({
    queryKey: ['executive', 'purchase-orders'],
    queryFn: () =>
      purchaseManagementService.getPurchaseOrders({
        page: 1,
        page_size: 200,
        order_by: 'creation',
        order: 'desc'
      }),
    staleTime: 30_000
  });

  const isLoading = loadingStock || loadingMovements || loadingPos || loadingSales || loadingPo;

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      await qc.invalidateQueries({ queryKey: ['executive'] });
    } finally {
      setRefreshing(false);
    }
  };

  const cutoff = useMemo(() => getPeriodCutoff(period), [period]);
  const periodLabel = PERIOD_OPTIONS.find((p) => p.key === period)?.label || 'Mes';

  // Stock real en bodega (valor COP y unidades totales)
  const stockTotals = useMemo(() => {
    const bins = extractList<any>(stockRes);
    const totalValue = bins.reduce((acc, b) => acc + Number(b.stock_value || 0), 0);
    const totalUnits = bins.reduce((acc, b) => acc + Number(b.actual_qty || 0), 0);
    return { totalValue, totalUnits, skuCount: bins.length };
  }, [stockRes]);

  // Libro contable consolidado del período (Ventas POS + Facturas vs Compras)
  const accountingRows = useMemo<AccountingRow[]>(() => {
    const pos = extractList<any>(posRes).filter(
      (p) => Number(p.docstatus) !== 2 && p.status !== 'Cancelled' && isInPeriod(p.posting_date, cutoff)
    );
    const sales = extractList<any>(salesRes).filter(
      (s) => Number(s.docstatus) !== 2 && s.status !== 'Cancelled' && isInPeriod(s.posting_date, cutoff)
    );
    const posIds = new Set(pos.map((p) => p.name));

    const posRows: AccountingRow[] = pos.map((p) => ({
      id: p.name,
      date: (p.posting_date || '').slice(0, 10),
      type: 'Venta POS',
      party: p.customer_name || p.customer || 'Cliente Contado',
      income: Number(p.grand_total || 0),
      expense: 0
    }));

    const saleRows: AccountingRow[] = sales
      .filter((s) => !posIds.has(s.name))
      .map((s) => ({
        id: s.name,
        date: (s.posting_date || '').slice(0, 10),
        type: 'Factura Venta',
        party: s.customer_name || s.customer || 'Cliente',
        income: Number(s.grand_total || 0),
        expense: 0
      }));

    const poRows: AccountingRow[] = extractList<any>(poRes)
      .filter(
        (po) =>
          Number(po.docstatus) !== 2 &&
          po.status !== 'Cancelled' &&
          isInPeriod(po.transaction_date, cutoff)
      )
      .map((po) => ({
        id: po.name,
        date: (po.transaction_date || '').slice(0, 10),
        type: 'Compra',
        party: po.supplier_name || po.supplier || 'Proveedor',
        income: 0,
        expense: Number(po.grand_total || 0)
      }));

    return [...posRows, ...saleRows, ...poRows].sort((a, b) => b.date.localeCompare(a.date));
  }, [posRes, salesRes, poRes, cutoff]);

  const accountingTotals = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    for (const r of accountingRows) {
      totalIncome += r.income;
      totalExpense += r.expense;
    }
    return {
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense
    };
  }, [accountingRows]);

  // Movimientos y descuentos del stock en el período
  const periodMovements = useMemo(() => {
    const all = extractList<any>(movementsRes).filter((m) => isInPeriod(m.posting_date, cutoff));
    if (stockFilter === 'EXITS') {
      return all.filter((m) => m.movement_type === 'SALIDA');
    }
    if (stockFilter === 'ENTRIES') {
      return all.filter((m) => m.movement_type === 'ENTRADA');
    }
    return all;
  }, [movementsRes, cutoff, stockFilter]);

  const movementTotals = useMemo(() => {
    let totalEntriesQty = 0;
    let totalExitsQty = 0;
    let netImpactCop = 0;
    for (const m of periodMovements) {
      const qty = Math.abs(Number(m.qty_display ?? m.actual_qty ?? 0));
      if (m.movement_type === 'ENTRADA') totalEntriesQty += qty;
      else if (m.movement_type === 'SALIDA') totalExitsQty += qty;
      netImpactCop += Number(m.value_impact || 0);
    }
    return { totalEntriesQty, totalExitsQty, netImpactCop };
  }, [periodMovements]);

  const stockTotalPages = Math.max(1, Math.ceil(periodMovements.length / TABLE_PAGE_SIZE));
  const safeStockPage = Math.min(stockPage, stockTotalPages);
  const paginatedMovements = useMemo(
    () =>
      periodMovements.slice(
        (safeStockPage - 1) * TABLE_PAGE_SIZE,
        safeStockPage * TABLE_PAGE_SIZE
      ),
    [periodMovements, safeStockPage]
  );

  const acctTotalPages = Math.max(1, Math.ceil(accountingRows.length / TABLE_PAGE_SIZE));
  const safeAcctPage = Math.min(acctPage, acctTotalPages);
  const paginatedAccounting = useMemo(
    () =>
      accountingRows.slice((safeAcctPage - 1) * TABLE_PAGE_SIZE, safeAcctPage * TABLE_PAGE_SIZE),
    [accountingRows, safeAcctPage]
  );

  return (
    <div className='w-full min-w-0 max-w-full space-y-4'>
      {/* Membrete corporativo solo para impresión / PDF Ejecutivo */}
      <div className='hidden items-center justify-between border-b-2 border-emerald-800 pb-3 print:flex'>
        <div className='flex items-center gap-3'>
          <img
            src='/logo-real.png'
            alt="Mani's Castle"
            className='h-11 w-auto object-contain'
          />
          <div>
            <p className='text-base font-bold text-emerald-900'>Mani&apos;s Castle S.A.S.</p>
            <p className='text-xs font-semibold uppercase tracking-wide text-slate-600'>
              Corte Contable y Control de Descuentos de Stock — {periodLabel}
            </p>
          </div>
        </div>
        <div className='text-right text-xs text-slate-600'>
          <p className='font-semibold text-slate-900'>Período: {periodLabel}</p>
          <p>Emitido: {new Date().toLocaleString('es-CO')}</p>
        </div>
      </div>

      {/* Selector de Período Contable + Acciones */}
      <div className='flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-950/10 bg-white p-2.5 shadow-xs dark:bg-card print:hidden'>
        <div className='flex flex-wrap items-center gap-1.5'>
          <span className='mr-1 inline-flex items-center gap-1.5 px-1.5 text-xs font-semibold text-slate-600'>
            <CalendarDays className='h-3.5 w-3.5 text-emerald-700' />
            Corte:
          </span>
          {PERIOD_OPTIONS.map((opt) => (
            <Button
              key={opt.key}
              type='button'
              size='sm'
              variant={period === opt.key ? 'default' : 'ghost'}
              onClick={() => {
                setPeriod(opt.key);
                setStockPage(1);
                setAcctPage(1);
              }}
              className={
                period === opt.key
                  ? 'h-7 bg-emerald-700 px-2 text-[11px] font-semibold text-white hover:bg-emerald-800 sm:h-8 sm:px-3 sm:text-xs'
                  : 'h-7 px-2 text-[11px] text-slate-700 hover:bg-emerald-50 sm:h-8 sm:px-2.5 sm:text-xs'
              }
            >
              {opt.label}
            </Button>
          ))}
        </div>

        <div className='flex items-center gap-2'>
          <Button
            type='button'
            size='sm'
            variant='outline'
            disabled={refreshing}
            onClick={handleRefresh}
            className='h-8 gap-1.5 bg-white text-xs'
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Actualizar
          </Button>
          <Button
            type='button'
            size='sm'
            variant='outline'
            onClick={() => window.print()}
            className='h-8 gap-1.5 border-emerald-700/30 bg-white text-xs font-semibold text-emerald-800 hover:bg-emerald-50'
          >
            <Printer className='h-3.5 w-3.5' />
            Exportar PDF
          </Button>
        </div>
      </div>

      {/* 4 KPIs Contables y de Stock Real (estilo empresarial limpio: 1 col móvil, 2 tablet, 4 PC) */}
      <div className='grid w-full min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
        <div className='flex min-h-[82px] min-w-0 items-center gap-3.5 overflow-hidden rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs transition-shadow hover:shadow-sm dark:bg-card'>
          <span className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
            <TrendingUp className='h-5 w-5' />
          </span>
          <div className='min-w-0 flex-1'>
            <p className='truncate text-xs font-medium text-slate-500'>
              Ingresos / Ventas ({periodLabel})
            </p>
            <p className='mt-0.5 truncate text-xl font-bold leading-tight tracking-tight tabular-nums text-slate-900 sm:text-2xl'>
              {isLoading ? '...' : fmtCop(accountingTotals.totalIncome)}
            </p>
          </div>
        </div>

        <div className='flex min-h-[82px] min-w-0 items-center gap-3.5 overflow-hidden rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs transition-shadow hover:shadow-sm dark:bg-card'>
          <span className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200/70'>
            <Wallet className='h-5 w-5' />
          </span>
          <div className='min-w-0 flex-1'>
            <p className='truncate text-xs font-medium text-slate-500'>
              Egresos / Compras ({periodLabel})
            </p>
            <p className='mt-0.5 truncate text-xl font-bold leading-tight tracking-tight tabular-nums text-slate-900 sm:text-2xl'>
              {isLoading ? '...' : fmtCop(accountingTotals.totalExpense)}
            </p>
          </div>
        </div>

        <div className='flex min-h-[82px] min-w-0 items-center gap-3.5 overflow-hidden rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs transition-shadow hover:shadow-sm dark:bg-card'>
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${
              accountingTotals.netBalance >= 0
                ? 'bg-teal-50 text-teal-700 ring-teal-200/70'
                : 'bg-rose-50 text-rose-700 ring-rose-200/70'
            }`}
          >
            <Scale className='h-5 w-5' />
          </span>
          <div className='min-w-0 flex-1'>
            <p className='truncate text-xs font-medium text-slate-500'>
              Balance Neto ({periodLabel})
            </p>
            <p
              className={`mt-0.5 truncate text-xl font-bold leading-tight tracking-tight tabular-nums sm:text-2xl ${
                accountingTotals.netBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {isLoading
                ? '...'
                : `${accountingTotals.netBalance >= 0 ? '+' : ''}${fmtCop(accountingTotals.netBalance)}`}
            </p>
          </div>
        </div>

        <div className='flex min-h-[82px] min-w-0 items-center gap-3.5 overflow-hidden rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs transition-shadow hover:shadow-sm dark:bg-card'>
          <span className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-sky-200/70'>
            <Package className='h-5 w-5' />
          </span>
          <div className='min-w-0 flex-1'>
            <p className='truncate text-xs font-medium text-slate-500'>
              Stock Real ({fmtQty(stockTotals.totalUnits)} u.)
            </p>
            <p className='mt-0.5 truncate text-xl font-bold leading-tight tracking-tight tabular-nums text-slate-900 sm:text-2xl'>
              {isLoading ? '...' : fmtCop(stockTotals.totalValue)}
            </p>
          </div>
        </div>
      </div>

      {/* Dos tablas contables y de descuentos de stock */}
      <div className='grid w-full min-w-0 grid-cols-1 gap-4 xl:grid-cols-12'>
        {/* Tabla 1: Libro Contable del Período (Ingresos vs Egresos) */}
        <Card className='min-w-0 max-w-full overflow-hidden rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card xl:col-span-6'>
          <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-2 border-b border-emerald-950/10 pb-3'>
            <div>
              <CardTitle className='text-sm font-bold text-foreground'>
                Resumen Contable — {periodLabel}
              </CardTitle>
              <p className='text-[11px] text-muted-foreground'>
                Sumatoria de ingresos (Ventas POS + Facturas) vs egresos (Compras)
              </p>
            </div>
            <Badge
              variant='outline'
              className={
                accountingTotals.netBalance >= 0
                  ? 'border-emerald-300 bg-emerald-50 text-[11px] font-semibold text-emerald-800'
                  : 'border-rose-300 bg-rose-50 text-[11px] font-semibold text-rose-800'
              }
            >
              {accountingTotals.netBalance >= 0 ? (
                <TrendingUp className='mr-1 h-3 w-3' />
              ) : (
                <TrendingDown className='mr-1 h-3 w-3' />
              )}
              {accountingRows.length} registros
            </Badge>
          </CardHeader>
          <CardContent className='p-0'>
            <div className='overflow-x-auto'>
              <Table>
                <TableHeader className='bg-slate-50/80'>
                  <TableRow>
                    <TableHead className='text-[11px] font-semibold uppercase text-slate-500'>
                      Fecha / Doc.
                    </TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase text-slate-500'>
                      Tercero / Tipo
                    </TableHead>
                    <TableHead className='text-right text-[11px] font-semibold uppercase text-emerald-700'>
                      Ingreso
                    </TableHead>
                    <TableHead className='text-right text-[11px] font-semibold uppercase text-rose-700'>
                      Egreso
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedAccounting.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className='py-8 text-center text-xs text-muted-foreground'
                      >
                        No hay operaciones contables en este período ({periodLabel}).
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedAccounting.map((r) => (
                      <TableRow key={`${r.type}-${r.id}`} className='hover:bg-emerald-50/25'>
                        <TableCell className='whitespace-nowrap text-xs'>
                          <div className='font-medium text-slate-800'>{r.date}</div>
                          <div className='font-mono text-[10px] text-muted-foreground'>{r.id}</div>
                        </TableCell>
                        <TableCell className='text-xs'>
                          <div className='max-w-[170px] truncate font-medium text-foreground'>
                            {r.party}
                          </div>
                          <Badge
                            variant='outline'
                            className={
                              r.type === 'Compra'
                                ? 'mt-0.5 border-amber-200 bg-amber-50 text-[10px] text-amber-800'
                                : 'mt-0.5 border-emerald-200 bg-emerald-50 text-[10px] text-emerald-800'
                            }
                          >
                            {r.type}
                          </Badge>
                        </TableCell>
                        <TableCell className='whitespace-nowrap text-right font-mono text-xs font-semibold tabular-nums text-emerald-700'>
                          {r.income > 0 ? `+${fmtCop(r.income)}` : '—'}
                        </TableCell>
                        <TableCell className='whitespace-nowrap text-right font-mono text-xs font-semibold tabular-nums text-rose-700'>
                          {r.expense > 0 ? `-${fmtCop(r.expense)}` : '—'}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
                <TableFooter className='border-t bg-slate-50/90'>
                  <TableRow>
                    <TableCell colSpan={2} className='text-xs font-bold text-slate-800'>
                      TOTALES ({periodLabel})
                    </TableCell>
                    <TableCell className='whitespace-nowrap text-right font-mono text-xs font-bold tabular-nums text-emerald-700'>
                      +{fmtCop(accountingTotals.totalIncome)}
                    </TableCell>
                    <TableCell className='whitespace-nowrap text-right font-mono text-xs font-bold tabular-nums text-rose-700'>
                      -{fmtCop(accountingTotals.totalExpense)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
            {accountingRows.length > TABLE_PAGE_SIZE && (
              <div className='p-2.5 print:hidden'>
                <TablePagination
                  page={safeAcctPage}
                  totalPages={acctTotalPages}
                  totalItems={accountingRows.length}
                  pageSize={TABLE_PAGE_SIZE}
                  currentCount={paginatedAccounting.length}
                  onPageChange={setAcctPage}
                  itemLabel='operaciones'
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Tabla 2: Descuentos y Movimientos del Stock del Período */}
        <Card className='min-w-0 max-w-full overflow-hidden rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card xl:col-span-6'>
          <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-2 border-b border-emerald-950/10 pb-3'>
            <div>
              <CardTitle className='text-sm font-bold text-foreground'>
                Descuentos y Movimientos de Stock — {periodLabel}
              </CardTitle>
              <p className='text-[11px] text-muted-foreground'>
                Salidas descontadas del stock, ingresos y saldo resultante
              </p>
            </div>
            <div className='flex items-center gap-1 print:hidden'>
              <Button
                type='button'
                size='sm'
                variant={stockFilter === 'ALL' ? 'default' : 'ghost'}
                onClick={() => {
                  setStockFilter('ALL');
                  setStockPage(1);
                }}
                className={
                  stockFilter === 'ALL'
                    ? 'h-7 bg-slate-800 px-2 text-[11px] text-white'
                    : 'h-7 px-2 text-[11px] text-slate-600'
                }
              >
                Todos
              </Button>
              <Button
                type='button'
                size='sm'
                variant={stockFilter === 'EXITS' ? 'default' : 'ghost'}
                onClick={() => {
                  setStockFilter('EXITS');
                  setStockPage(1);
                }}
                className={
                  stockFilter === 'EXITS'
                    ? 'h-7 bg-rose-600 px-2 text-[11px] text-white'
                    : 'h-7 px-2 text-[11px] text-rose-700'
                }
              >
                Descuentos (−)
              </Button>
              <Button
                type='button'
                size='sm'
                variant={stockFilter === 'ENTRIES' ? 'default' : 'ghost'}
                onClick={() => {
                  setStockFilter('ENTRIES');
                  setStockPage(1);
                }}
                className={
                  stockFilter === 'ENTRIES'
                    ? 'h-7 bg-emerald-700 px-2 text-[11px] text-white'
                    : 'h-7 px-2 text-[11px] text-emerald-700'
                }
              >
                Ingresos (+)
              </Button>
            </div>
          </CardHeader>
          <CardContent className='p-0'>
            <div className='overflow-x-auto'>
              <Table>
                <TableHeader className='bg-slate-50/80'>
                  <TableRow>
                    <TableHead className='text-[11px] font-semibold uppercase text-slate-500'>
                      Fecha / Tipo
                    </TableHead>
                    <TableHead className='text-[11px] font-semibold uppercase text-slate-500'>
                      Producto / Bodega
                    </TableHead>
                    <TableHead className='text-right text-[11px] font-semibold uppercase text-slate-500'>
                      Cant. / Saldo
                    </TableHead>
                    <TableHead className='text-right text-[11px] font-semibold uppercase text-slate-500'>
                      Impacto COP
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedMovements.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className='py-8 text-center text-xs text-muted-foreground'
                      >
                        No hay movimientos de stock en este período ({periodLabel}).
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedMovements.map((m: any) => {
                      const isEntry = m.movement_type === 'ENTRADA';
                      const isExit = m.movement_type === 'SALIDA';
                      return (
                        <TableRow key={m.name} className='hover:bg-emerald-50/25'>
                          <TableCell className='whitespace-nowrap text-xs'>
                            <div className='flex items-center gap-1'>
                              {isEntry && (
                                <span className='inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-200'>
                                  <ArrowUpCircle className='h-2.5 w-2.5' /> INGRESO
                                </span>
                              )}
                              {isExit && (
                                <span className='inline-flex items-center gap-0.5 rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800 ring-1 ring-rose-200'>
                                  <ArrowDownCircle className='h-2.5 w-2.5' /> DESCUENTO
                                </span>
                              )}
                              {!isEntry && !isExit && (
                                <span className='inline-flex items-center gap-0.5 rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-800 ring-1 ring-blue-200'>
                                  <ArrowRightLeft className='h-2.5 w-2.5' /> TRASLADO
                                </span>
                              )}
                            </div>
                            <div className='mt-0.5 text-[10px] text-muted-foreground'>
                              {m.posting_date}
                            </div>
                          </TableCell>
                          <TableCell className='text-xs'>
                            <div className='font-mono text-xs font-semibold text-foreground'>
                              {m.item_code}
                            </div>
                            <div className='max-w-[160px] truncate text-[10px] text-muted-foreground'>
                              {m.warehouse}
                            </div>
                          </TableCell>
                          <TableCell className='whitespace-nowrap text-right tabular-nums'>
                            <div
                              className={`text-xs font-bold ${
                                isEntry
                                  ? 'text-emerald-700'
                                  : isExit
                                    ? 'text-rose-700'
                                    : 'text-blue-700'
                              }`}
                            >
                              {isEntry ? '+' : isExit ? '−' : '↔ '}
                              {fmtQty(m.qty_display ?? m.actual_qty)} {m.stock_uom}
                            </div>
                            <div className='text-[10px] text-muted-foreground'>
                              Saldo: {fmtQty(m.qty_after_transaction)}
                            </div>
                          </TableCell>
                          <TableCell
                            className={`whitespace-nowrap text-right font-mono text-xs font-semibold tabular-nums ${
                              Number(m.value_impact || 0) >= 0
                                ? 'text-emerald-700'
                                : 'text-rose-700'
                            }`}
                          >
                            {Number(m.value_impact || 0) >= 0 ? '+' : ''}
                            {fmtCop(Number(m.value_impact || 0))}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
                <TableFooter className='border-t bg-slate-50/90'>
                  <TableRow>
                    <TableCell colSpan={2} className='text-xs font-bold text-slate-800'>
                      SUMAS ({periodLabel})
                    </TableCell>
                    <TableCell className='whitespace-nowrap text-right text-[11px] font-bold tabular-nums'>
                      <span className='text-emerald-700'>+{fmtQty(movementTotals.totalEntriesQty)}</span>
                      {' / '}
                      <span className='text-rose-700'>−{fmtQty(movementTotals.totalExitsQty)}</span>
                    </TableCell>
                    <TableCell
                      className={`whitespace-nowrap text-right font-mono text-xs font-bold tabular-nums ${
                        movementTotals.netImpactCop >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {movementTotals.netImpactCop >= 0 ? '+' : ''}
                      {fmtCop(movementTotals.netImpactCop)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
            {periodMovements.length > TABLE_PAGE_SIZE && (
              <div className='p-2.5 print:hidden'>
                <TablePagination
                  page={safeStockPage}
                  totalPages={stockTotalPages}
                  totalItems={periodMovements.length}
                  pageSize={TABLE_PAGE_SIZE}
                  currentCount={paginatedMovements.length}
                  onPageChange={setStockPage}
                  itemLabel='movimientos'
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Pie de firmas solo al imprimir / Exportar PDF */}
      <div className='mt-8 hidden grid-cols-3 gap-8 pt-6 text-center text-xs text-slate-700 print:grid'>
        <div className='border-t border-slate-400 pt-2'>
          <p className='font-semibold'>Elaborado por</p>
          <p className='text-[11px] text-slate-500'>Administración / Inventario</p>
        </div>
        <div className='border-t border-slate-400 pt-2'>
          <p className='font-semibold'>Revisado por</p>
          <p className='text-[11px] text-slate-500'>Contabilidad</p>
        </div>
        <div className='border-t border-slate-400 pt-2'>
          <p className='font-semibold'>Aprobado por</p>
          <p className='text-[11px] text-slate-500'>Gerencia · Mani&apos;s Castle S.A.S.</p>
        </div>
      </div>
    </div>
  );
}
