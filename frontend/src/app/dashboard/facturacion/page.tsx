'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FilterToggleButton } from '@/components/ui/filter-toggle-button';
import { TablePagination } from '@/components/ui/table-pagination';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  IconCash,
  IconCreditCard,
  IconEye,
  IconFileInvoice,
  IconFileSpreadsheet,
  IconPlus,
  IconPrinter,
  IconRefresh,
  IconSearch,
  IconWallet,
  IconX,
} from '@tabler/icons-react';
import ventasManagementService from '@/features/ventas/services/ventas-management.service';
import type { POSInvoice, PaymentEntry, SalesInvoice } from '@/features/ventas/types/ventas.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import {
  buildArchiveExcelFilename,
  exportCorporateWorkbook,
  type ExcelSheetSpec,
} from '@/lib/export-excel';
import {
  ExcelExportDialog,
  formatAppliedFiltersSummary,
  type ExcelExportFilterValues,
} from '@/components/ui/excel-export-dialog';

interface UnifiedInvoiceRow {
  id: string;
  kind: 'POS' | 'VENTA';
  customer: string;
  date: string;
  dueDate?: string;
  total: number;
  paid: number;
  pending: number;
  status: string;
  docstatus: number;
  href: string;
}

function getBillingBadgeClass(status: string, docstatus: number): string {
  if (docstatus === 2 || status === 'Cancelled') {
    return 'bg-red-100 text-red-800 border-red-300';
  }
  if (docstatus === 0 || status === 'Draft') {
    return 'bg-slate-100 text-slate-700 border-slate-300';
  }
  if (status === 'Paid' || status === 'Consolidated') {
    return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  }
  if (status === 'Overdue') {
    return 'bg-rose-100 text-rose-800 border-rose-300';
  }
  return 'bg-amber-100 text-amber-900 border-amber-300';
}

export default function FacturacionCentroPage() {
  const { translateStatus } = useStatusTranslation();
  const { getPermissionForPath } = useDynamicMenu();

  const factPerm = getPermissionForPath('/dashboard/facturacion');
  const posPerm = getPermissionForPath('/dashboard/ventas/pos');
  const ventasPerm = getPermissionForPath('/dashboard/ventas/listado');
  const canCreateInvoice = Boolean(factPerm?.canCreate || ventasPerm?.canCreate);
  const canCreatePos = Boolean(factPerm?.canCreate || posPerm?.canCreate);

  const [salesInvoices, setSalesInvoices] = useState<SalesInvoice[]>([]);
  const [posInvoices, setPosInvoices] = useState<POSInvoice[]>([]);
  const [payments, setPayments] = useState<PaymentEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState<'ALL' | 'POS' | 'VENTA'>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const loadBillingData = async () => {
    setLoading(true);
    try {
      const [siRes, posRes, payRes] = await Promise.allSettled([
        ventasManagementService.getSalesInvoices({
          page: 1,
          page_size: 100,
          order_by: 'creation',
          order: 'desc',
        }),
        ventasManagementService.getPOSInvoices({
          page: 1,
          page_size: 100,
          order_by: 'creation',
          order: 'desc',
        }),
        ventasManagementService.getPaymentEntries({ page: 1, page_size: 100 }),
      ]);

      const extract = <T,>(r: PromiseSettledResult<any>): T[] => {
        if (r.status !== 'fulfilled') return [];
        const d = r.value?.data;
        if (Array.isArray(d)) return d;
        if (Array.isArray(d?.data)) return d.data;
        return [];
      };

      setSalesInvoices(extract<SalesInvoice>(siRes));
      setPosInvoices(extract<POSInvoice>(posRes));
      setPayments(extract<PaymentEntry>(payRes));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBillingData();
  }, []);

  const inRange = (dateStr?: string) => {
    if (!dateStr) return true;
    const d = dateStr.slice(0, 10);
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  };

  const unifiedRows = useMemo<UnifiedInvoiceRow[]>(() => {
    const posRows: UnifiedInvoiceRow[] = posInvoices.map((p) => {
      const total = Number(p.grand_total || 0);
      const paid = Number(p.paid_amount || 0);
      return {
        id: p.name,
        kind: 'POS',
        customer: p.customer_name || p.customer || 'Cliente Contado',
        date: p.posting_date || '',
        total,
        paid,
        pending: Math.max(0, total - paid),
        status: p.status || '',
        docstatus: Number(p.docstatus ?? 0),
        href: `/dashboard/ventas/pos/detalle/${encodeURIComponent(p.name)}`,
      };
    });

    const siRows: UnifiedInvoiceRow[] = salesInvoices.map((s) => {
      const total = Number(s.grand_total || 0);
      const paid = Number(s.paid_amount || 0);
      const pending =
        s.outstanding_amount !== undefined
          ? Math.max(0, Number(s.outstanding_amount))
          : Math.max(0, total - paid);
      return {
        id: s.name,
        kind: 'VENTA',
        customer: s.customer_name || s.customer || 'Cliente',
        date: s.posting_date || '',
        dueDate: s.due_date,
        total,
        paid,
        pending,
        status: s.status || '',
        docstatus: Number(s.docstatus ?? 0),
        href: `/dashboard/ventas/listado/detalle/${encodeURIComponent(s.name)}`,
      };
    });

    return [...siRows, ...posRows].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [salesInvoices, posInvoices]);

  const filteredRows = useMemo(() => {
    return unifiedRows.filter((row) => {
      if (channelFilter !== 'ALL' && row.kind !== channelFilter) return false;
      if (!inRange(row.date)) return false;
      if (statusFilter !== 'ALL') {
        const isCancelled = row.docstatus === 2 || row.status === 'Cancelled';
        const isDraft = row.docstatus === 0 || row.status === 'Draft';
        if (statusFilter === 'Cancelled' && !isCancelled) return false;
        else if (statusFilter === 'Draft' && !isDraft) return false;
        else if (
          statusFilter !== 'Cancelled' &&
          statusFilter !== 'Draft' &&
          (isCancelled || isDraft || row.status !== statusFilter)
        ) {
          return false;
        }
      }
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return row.id.toLowerCase().includes(q) || row.customer.toLowerCase().includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unifiedRows, channelFilter, statusFilter, dateFrom, dateTo, searchQuery]);

  const activeRows = useMemo(
    () => filteredRows.filter((r) => r.docstatus !== 2 && r.status !== 'Cancelled'),
    [filteredRows]
  );

  const PAGE_SIZE = 20;
  const [currentPage, setCurrentPage] = useState(1);
  useEffect(() => {
    setCurrentPage(1);
  }, [channelFilter, statusFilter, dateFrom, dateTo, searchQuery, unifiedRows.length]);
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(
    () => filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredRows, safePage]
  );

  const totalBilled = useMemo(
    () => activeRows.reduce((acc, r) => acc + r.total, 0),
    [activeRows]
  );

  const totalCollected = useMemo(
    () => activeRows.reduce((acc, r) => acc + r.paid, 0),
    [activeRows]
  );

  const totalPending = useMemo(
    () => activeRows.reduce((acc, r) => acc + r.pending, 0),
    [activeRows]
  );

  const filteredPayments = useMemo(
    () => payments.filter((p) => inRange(p.posting_date)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [payments, dateFrom, dateTo]
  );

  const hasActiveFilters = Boolean(
    searchQuery || channelFilter !== 'ALL' || statusFilter !== 'ALL' || dateFrom || dateTo
  );

  const clearFilters = () => {
    setSearchQuery('');
    setChannelFilter('ALL');
    setStatusFilter('ALL');
    setDateFrom('');
    setDateTo('');
  };

  const handleExportExcel = async (vals: ExcelExportFilterValues) => {
    try {
      const [salesRes, posRes] = await Promise.all([
        ventasManagementService.getSalesInvoices({
          page: 1,
          page_size: 1000,
          order_by: 'creation',
          order: 'desc',
        }),
        ventasManagementService.getPOSInvoices({
          page: 1,
          page_size: 1000,
          order_by: 'creation',
          order: 'desc',
        }),
      ]);

      const rawSales: SalesInvoice[] = Array.isArray(salesRes?.data?.data)
        ? salesRes.data.data
        : Array.isArray(salesRes?.data)
          ? salesRes.data
          : [];
      const rawPos: POSInvoice[] = Array.isArray(posRes?.data?.data)
        ? posRes.data.data
        : Array.isArray(posRes?.data)
          ? posRes.data
          : [];

      const allDocs = [
        ...rawSales.map((inv) => {
          const total = Number(inv.grand_total || 0);
          const pending = Number(inv.outstanding_amount || 0);
          return {
            id: inv.name,
            kind: 'VENTA' as const,
            channel: 'Factura Venta',
            customer: inv.customer_name || inv.customer || 'Cliente',
            date: String(inv.posting_date || '').slice(0, 10),
            total,
            paid: Math.max(0, total - pending),
            pending,
            status: inv.docstatus === 2 ? 'Anulada' : translateStatus(inv.status || ''),
            rawStatus: inv.status || '',
            docstatus: inv.docstatus ?? 0,
          };
        }),
        ...rawPos.map((pos) => {
          const total = Number(pos.grand_total || 0);
          const paid = Number(pos.paid_amount || 0);
          return {
            id: pos.name,
            kind: 'POS' as const,
            channel: 'POS Contado',
            customer: pos.customer_name || pos.customer || 'Cliente Contado',
            date: String(pos.posting_date || '').slice(0, 10),
            total,
            paid,
            pending: Math.max(0, total - paid),
            status: pos.docstatus === 2 ? 'Anulada' : translateStatus(pos.status || ''),
            rawStatus: pos.status || '',
            docstatus: pos.docstatus ?? 0,
          };
        }),
      ].filter((r) => {
        if (vals.dateFrom && r.date && r.date < vals.dateFrom) return false;
        if (vals.dateTo && r.date && r.date > vals.dateTo) return false;
        if (vals.pointOfSale === 'POS' && r.kind !== 'POS') return false;
        if (vals.pointOfSale === 'VENTA' && r.kind !== 'VENTA') return false;
        if (vals.party) {
          const q = vals.party.toLowerCase();
          if (!r.customer.toLowerCase().includes(q) && !r.id.toLowerCase().includes(q)) return false;
        }
        if (vals.status !== 'ALL') {
          if (vals.status === 'Cancelled' && r.docstatus !== 2) return false;
          if (vals.status !== 'Cancelled' && r.rawStatus !== vals.status) return false;
        }
        return true;
      });

      if (allDocs.length === 0) {
        toast.info('No hay documentos de facturación en el rango seleccionado.');
        return;
      }

      const appliedFilters = formatAppliedFiltersSummary(vals, {
        pointOfSaleLabel: 'Canal',
        partyLabel: 'Cliente',
      });
      const sheets: ExcelSheetSpec[] = [];

      if (vals.includeSummary) {
        const grouped = new Map<string, { channel: string; count: number; total: number; paid: number; pending: number }>();
        for (const r of allDocs) {
          const cur = grouped.get(r.channel) || { channel: r.channel, count: 0, total: 0, paid: 0, pending: 0 };
          cur.count += 1;
          if (r.docstatus !== 2) {
            cur.total += r.total;
            cur.paid += r.paid;
            cur.pending += r.pending;
          }
          grouped.set(r.channel, cur);
        }
        sheets.push({
          sheetName: 'Resumen por Canal',
          title: 'Resumen Ejecutivo de Facturación y Cartera por Canal',
          appliedFilters,
          columns: [
            { header: 'Canal / Punto de Venta', key: 'channel', format: 'text', minWidth: 26 },
            { header: 'Documentos', key: 'count', format: 'number', minWidth: 14, sum: true },
            { header: 'Total Facturado COP', key: 'total', format: 'currency', minWidth: 20, sum: true },
            { header: 'Recaudado COP', key: 'paid', format: 'currency', minWidth: 20, sum: true },
            { header: 'Saldo Pendiente COP', key: 'pending', format: 'currency', minWidth: 20, sum: true },
          ],
          rows: Array.from(grouped.values()),
          totalLabel: 'TOTAL CONSOLIDADO',
        });
      }

      sheets.push({
        sheetName: 'Detalle Facturación',
        title: 'Libro Oficial de Facturación y Cartera',
        appliedFilters,
        columns: [
          { header: 'ID Documento', key: 'id', format: 'text', minWidth: 24 },
          { header: 'Canal', key: 'channel', format: 'center', minWidth: 16 },
          { header: 'Cliente', key: 'customer', format: 'text', minWidth: 30 },
          { header: 'Fecha', key: 'date', format: 'date', minWidth: 15 },
          { header: 'Total COP', key: 'total', format: 'currency', minWidth: 18, sum: true },
          { header: 'Recaudado COP', key: 'paid', format: 'currency', minWidth: 18, sum: true },
          { header: 'Saldo Pendiente COP', key: 'pending', format: 'currency', minWidth: 20, sum: true },
          { header: 'Estado', key: 'status', format: 'center', minWidth: 16 },
        ],
        rows: allDocs.map((r) => ({
          id: r.id,
          channel: r.channel,
          customer: r.customer,
          date: r.date,
          total: r.total,
          paid: r.paid,
          pending: r.pending,
          status: r.status,
        })),
        totalLabel: 'TOTAL FACTURACIÓN Y CARTERA',
      });

      await exportCorporateWorkbook({
        filename: buildArchiveExcelFilename('Facturacion_Cartera', {
          dateFrom: vals.dateFrom,
          dateTo: vals.dateTo,
          scopeLabel: vals.pointOfSale !== 'ALL' ? vals.pointOfSale : undefined,
        }),
        issuedBy: 'Centro de Facturación y Cartera',
        signatureSlots: vals.signatureSlots,
        sheets,
      });
      toast.success(`Excel corporativo generado con ${allDocs.length} documentos.`);
    } catch {
      toast.error('Error al generar el Excel de facturación.');
    }
  };

  return (
    <PageContainer
      scrollable={true}
      pageTitle='Centro de Facturación y Cartera'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2 print:hidden'>
          <Button
            variant='outline'
            size='sm'
            onClick={() => window.print()}
            disabled={loading || filteredRows.length === 0}
            className='h-9 gap-1.5 border-emerald-700/30 bg-white text-xs font-semibold text-emerald-800 hover:bg-emerald-50'
          >
            <IconPrinter className='h-4 w-4' />
            Exportar PDF
          </Button>
          <Button
            variant='outline'
            size='sm'
            onClick={() => setExportOpen(true)}
            disabled={loading}
            className='h-9 gap-1.5 border-emerald-700/30 bg-emerald-50/60 text-xs font-semibold text-emerald-800 hover:bg-emerald-100'
          >
            <IconFileSpreadsheet className='h-4 w-4' />
            Exportar Excel
          </Button>
          <Button
            variant='outline'
            size='sm'
            onClick={loadBillingData}
            disabled={loading}
            className='h-9 gap-1.5 bg-white text-xs'
          >
            <IconRefresh className='h-4 w-4' />
            Actualizar
          </Button>
          {canCreatePos && (
            <Link href='/dashboard/ventas/pos/nueva'>
              <Button variant='outline' size='sm' className='h-9 gap-1.5 bg-white text-xs'>
                <IconCash className='h-4 w-4' />
                Nueva Venta POS
              </Button>
            </Link>
          )}
          {canCreateInvoice && (
            <Link href='/dashboard/ventas/listado/nueva'>
              <Button
                size='sm'
                className='h-9 gap-1.5 bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800'
              >
                <IconPlus className='h-4 w-4' />
                Nueva Factura
              </Button>
            </Link>
          )}
        </div>
      }
    >
      <div className='space-y-5'>
        <div className='hidden items-center justify-between border-b-2 border-emerald-800 pb-3 print:flex'>
          <div className='flex items-center gap-3'>
            <img src='/logo-real.png' alt="Mani's Castle" className='h-11 w-auto object-contain' />
            <div>
              <p className='text-base font-bold text-emerald-900'>Mani&apos;s Castle S.A.S.</p>
              <p className='text-xs font-semibold uppercase tracking-wide text-slate-600'>
                Libro Consolidado de Facturación y Cartera
              </p>
            </div>
          </div>
          <div className='text-right text-xs text-slate-600'>
            <p className='font-semibold text-slate-900'>
              Periodo: {dateFrom || 'Inicio'} — {dateTo || 'Actual'}
            </p>
            <p>Emitido: {new Date().toLocaleString('es-CO')}</p>
          </div>
        </div>

        {/* KPIs Financieros compactos */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
              Total Facturado
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
              {loading ? '...' : `$${totalBilled.toLocaleString('es-CO')}`}
            </p>
          </div>

          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
              Total Recaudado
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>
              {loading ? '...' : `$${totalCollected.toLocaleString('es-CO')}`}
            </p>
          </div>

          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-700'>
              Cartera Pendiente
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>
              {loading ? '...' : `$${totalPending.toLocaleString('es-CO')}`}
            </p>
          </div>

          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
              Distribución Canal
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
              {loading ? '...' : `${posInvoices.length} POS / ${salesInvoices.length} Fac`}
            </p>
          </div>
        </div>

        {/* Libro Consolidado de Facturación */}
        <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
          <CardHeader className='border-b border-emerald-950/10 pb-3.5'>
            <CardTitle className='text-base font-bold'>Libro Consolidado de Facturación</CardTitle>
          </CardHeader>
          <CardContent className='space-y-4 pt-4'>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadBillingData();
              }}
              className='flex flex-col gap-2.5 print:hidden'
            >
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <div className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
                  <div className='relative min-w-0 flex-1 sm:max-w-sm'>
                    <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                    <Input
                      placeholder='Buscar por ID de factura o cliente...'
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className='h-9 bg-white pl-9 pr-8 text-xs'
                    />
                    {searchQuery && (
                      <button
                        type='button'
                        onClick={() => setSearchQuery('')}
                        aria-label='Limpiar búsqueda'
                        className='absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                      >
                        <IconX className='h-3.5 w-3.5' />
                      </button>
                    )}
                  </div>
                  <Button
                    type='submit'
                    size='sm'
                    className='h-9 shrink-0 gap-1.5 bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800'
                  >
                    <IconSearch className='h-3.5 w-3.5' />
                    Buscar
                  </Button>
                </div>

                <FilterToggleButton
                  open={showFilters}
                  onToggle={() => setShowFilters((v) => !v)}
                  hasSearch={Boolean(searchQuery.trim())}
                  activeCount={
                    (channelFilter !== 'ALL' ? 1 : 0) +
                    (statusFilter !== 'ALL' ? 1 : 0) +
                    (dateFrom ? 1 : 0) +
                    (dateTo ? 1 : 0)
                  }
                  onClear={clearFilters}
                />
              </div>

              {showFilters && (
                <div className='grid grid-cols-1 gap-2.5 border-t border-emerald-950/10 pt-2.5 sm:grid-cols-2 lg:grid-cols-4'>
                  <div className='flex flex-col gap-1'>
                    <Label className='text-[11px] font-medium text-muted-foreground'>Canal</Label>
                    <select
                      className='flex h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs font-medium'
                      value={channelFilter}
                      onChange={(e) => setChannelFilter(e.target.value as 'ALL' | 'POS' | 'VENTA')}
                    >
                      <option value='ALL'>Todos los canales</option>
                      <option value='POS'>Punto de Venta (POS)</option>
                      <option value='VENTA'>Facturas de Venta</option>
                    </select>
                  </div>

                  <div className='flex flex-col gap-1'>
                    <Label className='text-[11px] font-medium text-muted-foreground'>Estado</Label>
                    <select
                      className='flex h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs font-medium'
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                    >
                      <option value='ALL'>Todos los estados</option>
                      <option value='Paid'>Pagada</option>
                      <option value='Partly Paid'>Pago Parcial</option>
                      <option value='Unpaid'>Pendiente</option>
                      <option value='Overdue'>Vencida</option>
                      <option value='Draft'>Borrador</option>
                      <option value='Cancelled'>Anulada</option>
                    </select>
                  </div>

                  <div className='flex flex-col gap-1'>
                    <Label className='text-[11px] font-medium text-muted-foreground'>Desde</Label>
                    <Input
                      type='date'
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className='h-9 bg-white text-xs'
                    />
                  </div>

                  <div className='flex flex-col gap-1'>
                    <Label className='text-[11px] font-medium text-muted-foreground'>Hasta</Label>
                    <Input
                      type='date'
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className='h-9 bg-white text-xs'
                    />
                  </div>
                </div>
              )}
            </form>

            {loading ? (
              <div className='py-10 text-center text-sm text-muted-foreground'>
                Cargando documentos de facturación...
              </div>
            ) : (
              <div className='overflow-x-auto rounded-lg border border-emerald-950/10'>
                <Table>
                  <TableHeader className='bg-muted/35'>
                    <TableRow>
                      <TableHead className='text-[11px] font-semibold uppercase'>ID Documento</TableHead>
                      <TableHead className='text-[11px] font-semibold uppercase'>Canal</TableHead>
                      <TableHead className='text-[11px] font-semibold uppercase'>Cliente</TableHead>
                      <TableHead className='text-[11px] font-semibold uppercase'>Fecha</TableHead>
                      <TableHead className='text-right text-[11px] font-semibold uppercase'>Total</TableHead>
                      <TableHead className='text-right text-[11px] font-semibold uppercase'>Pagado</TableHead>
                      <TableHead className='text-right text-[11px] font-semibold uppercase'>Pendiente</TableHead>
                      <TableHead className='text-[11px] font-semibold uppercase'>Estado</TableHead>
                      <TableHead className='text-right text-[11px] font-semibold uppercase'>Acción</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className='py-8 text-center text-sm text-muted-foreground'>
                          No hay documentos de facturación con los filtros aplicados.
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedRows.map((row) => {
                        const isCancelled = row.docstatus === 2 || row.status === 'Cancelled';
                        return (
                          <TableRow key={`${row.kind}-${row.id}`} className={isCancelled ? 'opacity-60' : ''}>
                            <TableCell className='font-mono text-xs font-semibold'>
                              {row.id}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant='outline'
                                className={
                                  row.kind === 'POS'
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                    : 'border-blue-300 bg-blue-50 text-blue-800'
                                }
                              >
                                {row.kind === 'POS' ? 'POS' : 'Factura'}
                              </Badge>
                            </TableCell>
                            <TableCell className='font-medium'>{row.customer}</TableCell>
                            <TableCell>{row.date || '-'}</TableCell>
                            <TableCell className='text-right font-semibold'>
                              ${row.total.toLocaleString('es-CO')}
                            </TableCell>
                            <TableCell className='text-right'>
                              ${row.paid.toLocaleString('es-CO')}
                            </TableCell>
                            <TableCell className='text-right font-medium text-amber-800'>
                              ${row.pending.toLocaleString('es-CO')}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant='outline'
                                className={getBillingBadgeClass(row.status, row.docstatus)}
                              >
                                {isCancelled ? 'Anulada' : translateStatus(row.status)}
                              </Badge>
                            </TableCell>
                            <TableCell className='text-right'>
                              <Link href={row.href}>
                                <Button variant='outline' size='sm' className='h-8 bg-white px-2.5 text-xs'>
                                  <IconEye className='mr-1 h-3.5 w-3.5' />
                                  Ver
                                </Button>
                              </Link>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
            {!loading && filteredRows.length > 0 && (
              <TablePagination
                className='mt-3'
                page={safePage}
                totalPages={totalPages}
                totalItems={filteredRows.length}
                pageSize={PAGE_SIZE}
                currentCount={paginatedRows.length}
                onPageChange={setCurrentPage}
                loading={loading}
                itemLabel='documentos'
              />
            )}
          </CardContent>
        </Card>
        <div className='mt-8 hidden grid-cols-3 gap-8 pt-6 text-center text-xs text-slate-700 print:grid'>
          <div className='border-t border-slate-400 pt-2'>
            <p className='font-semibold'>Facturación y Cartera</p>
            <p className='text-[11px] text-slate-500'>Elaboración de soporte</p>
          </div>
          <div className='border-t border-slate-400 pt-2'>
            <p className='font-semibold'>Contabilidad</p>
            <p className='text-[11px] text-slate-500'>Revisión y conciliación</p>
          </div>
          <div className='border-t border-slate-400 pt-2'>
            <p className='font-semibold'>Vo. Bo. Gerencia</p>
            <p className='text-[11px] text-slate-500'>Mani&apos;s Castle S.A.S.</p>
          </div>
        </div>
      </div>
      <ExcelExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        title='Exportar Facturación y Cartera (Excel)'
        pointOfSaleLabel='Canal / Punto de Venta'
        pointOfSaleOptions={[
          { value: 'POS', label: 'Solo Ventas POS (Contado)' },
          { value: 'VENTA', label: 'Solo Facturas de Venta' },
        ]}
        partyLabel='Cliente'
        statusOptions={[
          { value: 'Paid', label: 'Pagada' },
          { value: 'Unpaid', label: 'Pendiente' },
          { value: 'Partly Paid', label: 'Pago Parcial' },
          { value: 'Overdue', label: 'Vencida' },
          { value: 'Cancelled', label: 'Anulada' },
        ]}
        initialValues={{
          dateFrom,
          dateTo,
          pointOfSale: channelFilter === 'ALL' ? 'ALL' : channelFilter,
          party: searchQuery,
        }}
        onExport={handleExportExcel}
      />
    </PageContainer>
  );
}
