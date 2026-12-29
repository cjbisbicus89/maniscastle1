'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FilterToggleButton } from '@/components/ui/filter-toggle-button';
import { TablePagination } from '@/components/ui/table-pagination';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  IconAlertTriangle,
  IconBan,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconEye,
  IconFileSpreadsheet,
  IconFileText,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconShieldCheck,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import Link from 'next/link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import ventasManagementService from '@/features/ventas/services/ventas-management.service';
import { SalesInvoice } from '@/features/ventas/types/ventas.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import CorporatePdfReport from '@/components/print/CorporatePdfReport';
import PrintWithSignaturesButton, { usePrintSignatures } from '@/components/print/PrintWithSignaturesButton';
import { buildArchiveExcelFilename, exportCorporateWorkbook, type ExcelSheetSpec } from '@/lib/export-excel';
import { ExcelExportDialog, formatAppliedFiltersSummary, type ExcelExportFilterValues } from '@/components/ui/excel-export-dialog';

const INVOICE_CANCEL_PRESET_REASONS = [
  'Error en precios, impuestos o cantidades facturadas',
  'Error en datos fiscales del cliente',
  'Pedido cancelado antes de despacho',
  'Factura de venta duplicada',
  'Otro motivo',
];

function isLeadershipRole(role?: { code: string; name: string } | null): boolean {
  if (!role) return false;
  const code = (role.code || '').toUpperCase();
  const name = (role.name || '').toLowerCase();
  return (
    code === 'ADMIN' ||
    code.includes('SUPERVISOR') ||
    code.includes('JEFE') ||
    name.includes('administrador') ||
    name.includes('jefe') ||
    name.includes('supervisor')
  );
}

function getInvoiceBadgeClass(status?: string, docstatus?: number): string {
  if (docstatus === 2 || status === 'Cancelled') {
    return 'bg-red-100 text-red-800 border-red-300';
  }
  if (docstatus === 0 || status === 'Draft') {
    return 'bg-slate-100 text-slate-700 border-slate-300';
  }
  if (status === 'Paid') {
    return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  }
  if (status === 'Overdue') {
    return 'bg-rose-100 text-rose-800 border-rose-300';
  }
  if (status === 'Partly Paid' || status === 'Unpaid') {
    return 'bg-amber-100 text-amber-900 border-amber-300';
  }
  return 'bg-blue-100 text-blue-800 border-blue-300';
}

export default function ListadoVentasPage() {
  const qc = useQueryClient();
  const { t } = useTranslation(['sales', 'common']);
  const { translateStatus } = useStatusTranslation();
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/ventas/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canCancel = Boolean(hasLeadership && (routePerm?.canDelete || routePerm?.canEdit));
  const canDeleteDraft = Boolean(hasLeadership && routePerm?.canDelete);

  const [invoices, setInvoices] = useState<SalesInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modales
  const [submitTarget, setSubmitTarget] = useState<SalesInvoice | null>(null);
  const [submittingDraft, setSubmittingDraft] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<SalesInvoice | null>(null);
  const [cancelPreset, setCancelPreset] = useState(INVOICE_CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<SalesInvoice | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadInvoices = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await ventasManagementService.getSalesInvoices({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });

      if (response.success && response.data) {
        setInvoices(response.data.data || []);
        setTotal(response.data.total || response.data.total_count || 0);
      } else if (Array.isArray(response)) {
        setInvoices(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setInvoices(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoices(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'Cancelled' && inv.docstatus !== 2 && inv.status !== 'Cancelled') {
          return false;
        }
        if (statusFilter === 'Draft' && inv.docstatus !== 0 && inv.status !== 'Draft') {
          return false;
        }
        if (
          statusFilter !== 'Cancelled' &&
          statusFilter !== 'Draft' &&
          inv.status !== statusFilter
        ) {
          return false;
        }
      }
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        inv.name?.toLowerCase().includes(q) ||
        inv.customer_name?.toLowerCase().includes(q) ||
        inv.customer?.toLowerCase().includes(q)
      );
    });
  }, [invoices, searchQuery, statusFilter]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadInvoices(newPage);
  };

  const effectiveCancelReason = useMemo(() => {
    const extra = cancelDetails.trim();
    if (cancelPreset === 'Otro motivo') return extra;
    return extra ? `${cancelPreset} — ${extra}` : cancelPreset;
  }, [cancelPreset, cancelDetails]);

  const handleConfirmSubmit = async () => {
    if (!submitTarget) return;
    setSubmittingDraft(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await ventasManagementService.updateSalesInvoice(submitTarget.name, { docstatus: 1 });
      qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] });
      setSuccessMsg(`Factura de venta ${submitTarget.name} confirmada y stock descontado en el sistema.`);
      setSubmitTarget(null);
      await loadInvoices(currentPage);
    } catch (err: any) {
      setError(err?.message || 'Error al confirmar factura de venta.');
      setSubmitTarget(null);
    } finally {
      setSubmittingDraft(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    if (cancelConfirmId.trim() !== cancelTarget.name) return;
    if (effectiveCancelReason.trim().length < 6) {
      setCancelModalError('Indica un motivo de anulación (mínimo 6 caracteres).');
      return;
    }

    setCancelling(true);
    setCancelModalError(null);
    setSuccessMsg(null);
    try {
      await ventasManagementService.cancelSalesInvoice(
        cancelTarget.name,
        effectiveCancelReason.trim()
      );
      qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] });
      setSuccessMsg(
        `Factura ${cancelTarget.name} anulada y stock restaurado correctamente. Motivo registrado: "${effectiveCancelReason.trim()}".`
      );
      setCancelTarget(null);
      await loadInvoices(currentPage);
    } catch (err: any) {
      setCancelModalError(err?.message || 'No se pudo anular la factura de venta en el sistema.');
    } finally {
      setCancelling(false);
    }
  };

  const handleConfirmDeleteDraft = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await ventasManagementService.deleteSalesInvoice(deleteTarget.name);
      setSuccessMsg(`Borrador de factura ${deleteTarget.name} eliminado correctamente.`);
      setDeleteTarget(null);
      await loadInvoices(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo eliminar el borrador de factura.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const pdfSignatureLabels = useMemo<[string, string, string]>(
    () => ['Elaborado por (Ventas)', 'Revisado por (Cartera)', 'Aprobado por (Gerencia)'],
    [],
  );
  const { slots: pdfSignatureSlots, setSlots: setPdfSignatureSlots } = usePrintSignatures(
    'VENTAS-FACTURAS-LISTADO',
    pdfSignatureLabels,
  );

  const handleExportExcel = async (vals: ExcelExportFilterValues) => {
    const res = await ventasManagementService.getSalesInvoices({
      page: 1,
      page_size: 1000,
      order_by: 'creation',
      order: 'desc',
    });
    const raw: SalesInvoice[] = Array.isArray(res?.data?.data)
      ? res.data.data
      : Array.isArray(res?.data)
        ? res.data
        : [];
    const filtered = raw.filter((inv) => {
      const d = String(inv.posting_date || '').slice(0, 10);
      if (vals.dateFrom && d && d < vals.dateFrom) return false;
      if (vals.dateTo && d && d > vals.dateTo) return false;
      if (vals.party) {
        const q = vals.party.toLowerCase();
        const hay = `${inv.name} ${inv.customer_name || ''} ${inv.customer || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (vals.status !== 'ALL') {
        if (vals.status === 'Cancelled' && inv.docstatus !== 2) return false;
        if (vals.status === 'Draft' && inv.docstatus !== 0) return false;
        if (vals.status !== 'Cancelled' && vals.status !== 'Draft' && inv.status !== vals.status) return false;
      }
      return true;
    });
    const appliedFilters = formatAppliedFiltersSummary(vals, { partyLabel: 'Cliente' });
    const sheets: ExcelSheetSpec[] = [];
    if (vals.includeSummary) {
      const byCust = new Map<string, { customer: string; count: number; total: number; paid: number; pending: number }>();
      for (const inv of filtered) {
        const name = inv.customer_name || inv.customer || 'Cliente';
        const grandTotal = Number(inv.grand_total || 0);
        const pending = Number(inv.outstanding_amount || 0);
        const paid = Math.max(0, grandTotal - pending);
        const cur = byCust.get(name) || { customer: name, count: 0, total: 0, paid: 0, pending: 0 };
        cur.count += 1;
        if (inv.docstatus !== 2) {
          cur.total += grandTotal;
          cur.paid += paid;
          cur.pending += pending;
        }
        byCust.set(name, cur);
      }
      sheets.push({
        sheetName: 'Resumen por Cliente',
        title: 'Resumen Ejecutivo de Facturación por Cliente',
        appliedFilters,
        columns: [
          { header: 'Cliente', key: 'customer', format: 'text', minWidth: 32 },
          { header: 'Facturas', key: 'count', format: 'number', minWidth: 14, sum: true },
          { header: 'Total COP', key: 'total', format: 'currency', minWidth: 20, sum: true },
          { header: 'Recaudado COP', key: 'paid', format: 'currency', minWidth: 20, sum: true },
          { header: 'Saldo Pendiente COP', key: 'pending', format: 'currency', minWidth: 20, sum: true },
        ],
        rows: Array.from(byCust.values()),
        totalLabel: 'TOTAL POR CLIENTES',
      });
    }
    sheets.push({
      sheetName: 'Detalle Facturas',
      title: 'Listado Oficial de Facturas de Ventas',
      appliedFilters,
      columns: [
        { header: 'Código Factura', key: 'code', format: 'text', minWidth: 24 },
        { header: 'Cliente', key: 'customer', format: 'text', minWidth: 30 },
        { header: 'Fecha Emisión', key: 'postingDate', format: 'date', minWidth: 15 },
        { header: 'Vencimiento', key: 'dueDate', format: 'date', minWidth: 15 },
        { header: 'Total COP', key: 'total', format: 'currency', minWidth: 18, sum: true },
        { header: 'Recaudado COP', key: 'paid', format: 'currency', minWidth: 18, sum: true },
        { header: 'Saldo Pendiente COP', key: 'pending', format: 'currency', minWidth: 20, sum: true },
        { header: 'Estado', key: 'status', format: 'center', minWidth: 16 },
      ],
      rows: filtered.map((inv) => {
        const grandTotal = Number(inv.grand_total || 0);
        const pending = Number(inv.outstanding_amount || 0);
        const paid = Math.max(0, grandTotal - pending);
        return {
          code: inv.name,
          customer: inv.customer_name || inv.customer || '',
          postingDate: inv.posting_date || '',
          dueDate: inv.due_date || '',
          total: grandTotal,
          paid,
          pending,
          status: translateStatus(
            inv.status || (inv.docstatus === 0 ? 'Draft' : inv.docstatus === 2 ? 'Cancelled' : '')
          ),
        };
      }),
      totalLabel: 'TOTAL FACTURAS DE VENTAS',
    });
    await exportCorporateWorkbook({
      filename: buildArchiveExcelFilename('Facturas_Ventas', {
        dateFrom: vals.dateFrom,
        dateTo: vals.dateTo,
      }),
      issuedBy: activeRole?.name || 'Comercial / Ventas',
        signatureSlots: vals.signatureSlots,
      sheets,
    });
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <>
    <div className='space-y-5 p-3 sm:p-4 lg:p-6 print:hidden'>
      {/* Cabecera ejecutiva blanca */}
      <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
            <IconFileText className='h-4 w-4' />
          </span>
          <h1 className='text-base leading-tight font-bold tracking-tight text-foreground sm:text-lg lg:text-xl'>
            Facturas de Ventas
          </h1>
        </div>

        <div className='flex w-full flex-wrap items-center gap-2 lg:w-auto'>
          <PrintWithSignaturesButton
              documentCode='VENTAS-FACTURAS-LISTADO'
              signatureLabels={pdfSignatureLabels}
              slots={pdfSignatureSlots}
              onChangeSlots={setPdfSignatureSlots}
              buttonLabel='Exportar PDF'
              className='h-9 gap-1.5 border-emerald-700/30 bg-white text-xs font-semibold text-emerald-800 hover:bg-emerald-50 print:hidden'
            />
            <Button
            onClick={() => setExportDialogOpen(true)}
            variant='outline'
            size='sm'
            disabled={loading}
            className='h-9 gap-1.5 whitespace-nowrap border-emerald-700/30 bg-emerald-50/60 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100'
          >
            <IconFileSpreadsheet className='h-4 w-4' />
            Exportar Excel
          </Button>
          <Button
            onClick={() => loadInvoices(currentPage)}
            variant='outline'
            size='sm'
            className='h-9 gap-1.5 whitespace-nowrap border-emerald-950/15 bg-white px-3 text-xs font-medium hover:bg-emerald-50/70'
          >
            <IconRefresh className='h-4 w-4' /> {t('common:refresh')}
          </Button>
          {canCreate && (
            <Link href='/dashboard/ventas/listado/nueva'>
              <Button size='sm' className='h-9 gap-1.5 whitespace-nowrap bg-emerald-700 px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-800'>
                <IconPlus className='h-4 w-4' /> Nueva Factura
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* KPIs ejecutivos */}
      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
            Total Facturas
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{total}</p>
        </div>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
            Confirmadas
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>
            {invoices.filter((i) => i.docstatus === 1).length}
          </p>
        </div>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
            Borradores
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
            {invoices.filter((i) => i.docstatus === 0).length}
          </p>
        </div>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
            Monto Página Actual
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>
            $
            {invoices
              .filter((i) => i.docstatus !== 2)
              .reduce((acc, i) => acc + Number(i.grand_total || 0), 0)
              .toLocaleString('es-CO')}
          </p>
        </div>
      </div>

      {/* Búsqueda y filtros ejecutivos desplegables */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setCurrentPage(1);
        }}
        className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card'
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
            activeCount={statusFilter !== 'ALL' ? 1 : 0}
            onClear={() => { setSearchQuery(''); setStatusFilter('ALL'); }}
          />
        </div>

        {showFilters && (
          <div className='grid grid-cols-1 gap-2.5 border-t border-emerald-950/10 pt-2.5 sm:max-w-xs'>
            <div className='flex flex-col gap-1'>
              <span className='text-[11px] font-medium text-muted-foreground'>Estado</span>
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
          </div>
        )}
      </form>

      {successMsg && (
        <Alert className='border-emerald-300 bg-emerald-50 text-emerald-900'>
          <IconCheck className='h-4 w-4 text-emerald-600' />
          <AlertDescription className='flex items-center justify-between gap-2'>
            <span>{successMsg}</span>
            <button type='button' onClick={() => setSuccessMsg(null)}>
              <IconX className='h-4 w-4' />
            </button>
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant='destructive'>
          <AlertDescription className='flex items-center justify-between gap-2'>
            <span>{error}</span>
            <button type='button' onClick={() => setError(null)}>
              <IconX className='h-4 w-4' />
            </button>
          </AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className='rounded-xl border border-emerald-950/10 bg-white py-10 text-center text-sm text-muted-foreground'>
          {t('common:loading')}
        </div>
      ) : (
        <>
          <div className='overflow-x-auto rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
            <Table>
              <TableHeader className='bg-muted/35'>
                <TableRow>
                  <TableHead className='w-[175px] text-[11px] font-semibold uppercase'>ID Factura</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase'>Cliente</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase'>Fecha</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase'>Vencimiento</TableHead>
                  <TableHead className='text-right text-[11px] font-semibold uppercase'>Total</TableHead>
                  <TableHead className='text-right text-[11px] font-semibold uppercase'>Pagado</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase'>Estado</TableHead>
                  <TableHead className='text-right text-[11px] font-semibold uppercase'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInvoices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className='py-8 text-center text-sm text-muted-foreground'>
                      No hay facturas de venta con ese filtro en esta página.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredInvoices.map((invoice) => {
                    const isCancelled = invoice.docstatus === 2 || invoice.status === 'Cancelled';
                    const isDraft = invoice.docstatus === 0 || invoice.status === 'Draft';
                    const isSubmitted = !isCancelled && !isDraft;

                    return (
                      <TableRow key={invoice.name} className={isCancelled ? 'opacity-60' : ''}>
                        <TableCell className='font-mono text-xs font-semibold'>
                          {invoice.name}
                        </TableCell>
                        <TableCell className='font-medium'>
                          {invoice.customer_name || invoice.customer}
                        </TableCell>
                        <TableCell>{invoice.posting_date}</TableCell>
                        <TableCell>{invoice.due_date || '-'}</TableCell>
                        <TableCell className='text-right font-semibold'>
                          ${Number(invoice.grand_total || 0).toLocaleString('es-CO')}
                        </TableCell>
                        <TableCell className='text-right'>
                          ${Number(invoice.paid_amount || 0).toLocaleString('es-CO')}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant='outline'
                            className={getInvoiceBadgeClass(invoice.status, invoice.docstatus)}
                          >
                            {isCancelled ? 'Anulada' : translateStatus(invoice.status || '')}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-right whitespace-nowrap'>
                          <div className='inline-flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap'>
                            <Link
                              href={`/dashboard/ventas/listado/detalle/${encodeURIComponent(invoice.name)}`}
                            >
                              <Button variant='outline' size='sm' className='h-8 bg-white px-2.5 text-xs'>
                                <IconEye className='mr-1 h-3.5 w-3.5' />
                                Ver
                              </Button>
                            </Link>

                            {canEdit && isDraft && (
                              <Button
                                size='sm'
                                className='h-8 bg-emerald-700 px-2.5 text-xs text-white hover:bg-emerald-800'
                                onClick={() => setSubmitTarget(invoice)}
                              >
                                <IconCheck className='mr-1 h-3.5 w-3.5' />
                                Confirmar
                              </Button>
                            )}

                            {canCancel && isSubmitted && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-8 border-red-200 bg-white px-2.5 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => {
                                  setCancelTarget(invoice);
                                  setCancelPreset(INVOICE_CANCEL_PRESET_REASONS[0]);
                                  setCancelDetails('');
                                  setCancelConfirmId('');
                                  setCancelModalError(null);
                                }}
                              >
                                <IconBan className='mr-1 h-3.5 w-3.5' />
                                Anular
                              </Button>
                            )}

                            {canDeleteDraft && isDraft && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-8 border-red-200 bg-white px-2.5 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => setDeleteTarget(invoice)}
                              >
                                <IconTrash className='mr-1 h-3.5 w-3.5' />
                                Eliminar
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {total > 0 && (
            <TablePagination
              page={currentPage}
              totalPages={totalPages}
              totalItems={total}
              pageSize={pageSize}
              onPageChange={handlePageChange}
              loading={loading}
            />
          )}
        </>
      )}

      {/* Modal Confirmar Factura */}
      <Dialog open={Boolean(submitTarget)} onOpenChange={(open) => !open && setSubmitTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-emerald-700'>
              <IconCheck className='h-5 w-5' />
              Confirmar y Emitir Factura
            </DialogTitle>
            <DialogDescription>
              Al confirmar la factura <strong>{submitTarget?.name}</strong> por{' '}
              <strong>${Number(submitTarget?.grand_total || 0).toLocaleString('es-CO')}</strong>,
              quedará registrada oficialmente en el sistema (<code>docstatus = 1</code>).
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className='gap-2 sm:gap-0'>
            <Button
              variant='outline'
              onClick={() => setSubmitTarget(null)}
              disabled={submittingDraft}
            >
              Cancelar
            </Button>
            <Button onClick={handleConfirmSubmit} disabled={submittingDraft}>
              <IconCheck className='mr-1.5 h-4 w-4' />
              {submittingDraft ? 'Confirmando...' : 'Confirmar Factura'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Anular Factura */}
      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Anular Factura de Venta
            </DialogTitle>
            <DialogDescription>
              Esta acción anulará la factura (<strong>docstatus = 2</strong>) en el sistema bajo
              auditoría de jefatura ({activeRole?.name}).
            </DialogDescription>
          </DialogHeader>

          {cancelTarget && (
            <div className='space-y-4 py-1'>
              <div className='space-y-1.5'>
                <Label htmlFor='si-cancel-preset'>Motivo principal de anulación *</Label>
                <select
                  id='si-cancel-preset'
                  className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                  value={cancelPreset}
                  onChange={(e) => setCancelPreset(e.target.value)}
                >
                  {INVOICE_CANCEL_PRESET_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='si-cancel-details'>
                  Observación / detalle{' '}
                  {cancelPreset === 'Otro motivo' ? '(obligatorio)' : '(opcional)'}
                </Label>
                <Input
                  id='si-cancel-details'
                  placeholder='Ej: Se emite nueva factura con NIT corregido...'
                  value={cancelDetails}
                  onChange={(e) => setCancelDetails(e.target.value)}
                />
              </div>

              <div className='space-y-1.5'>
                <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                  Para confirmar, escribe exactamente el ID de la factura:{' '}
                  <span className='select-all font-mono font-bold'>{cancelTarget.name}</span>
                </div>
                <Input
                  placeholder={cancelTarget.name}
                  value={cancelConfirmId}
                  onChange={(e) => setCancelConfirmId(e.target.value)}
                  autoComplete='off'
                />
              </div>

              {cancelModalError && (
                <Alert variant='destructive'>
                  <AlertDescription className='text-xs'>{cancelModalError}</AlertDescription>
                </Alert>
              )}
            </div>
          )}

          <DialogFooter className='gap-2 sm:gap-0'>
            <Button
              type='button'
              variant='outline'
              onClick={() => setCancelTarget(null)}
              disabled={cancelling}
            >
              Volver
            </Button>
            <Button
              type='button'
              variant='destructive'
              onClick={handleConfirmCancel}
              disabled={
                cancelling ||
                !cancelTarget ||
                cancelConfirmId.trim() !== cancelTarget.name ||
                effectiveCancelReason.trim().length < 6
              }
            >
              <IconBan className='mr-1.5 h-4 w-4' />
              {cancelling ? 'Anulando...' : 'Confirmar Anulación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Eliminar Borrador */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='text-red-700'>Eliminar Borrador de Factura</DialogTitle>
            <DialogDescription>
              ¿Deseas eliminar el borrador <strong>{deleteTarget?.name}</strong>? Esta acción no se
              puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className='gap-2 sm:gap-0'>
            <Button variant='outline' onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancelar
            </Button>
            <Button variant='destructive' onClick={handleConfirmDeleteDraft} disabled={deleting}>
              <IconTrash className='mr-1.5 h-4 w-4' />
              {deleting ? 'Eliminando...' : 'Eliminar Borrador'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ExcelExportDialog
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
        title='Exportar Facturas de Ventas (Excel)'
        partyLabel='Cliente'
        statusOptions={[
          { value: 'Paid', label: 'Pagada' },
          { value: 'Unpaid', label: 'Pendiente' },
          { value: 'Partly Paid', label: 'Pago Parcial' },
          { value: 'Overdue', label: 'Vencida' },
          { value: 'Draft', label: 'Borrador' },
          { value: 'Cancelled', label: 'Anulada' },
        ]}
        onExport={handleExportExcel}
      />
    </div>
    <CorporatePdfReport
      title='Reporte Oficial de Facturas de Ventas (Tiempo Real)'
      subtitle='Facturación Comercial y Cartera'
      kpis={[
        { label: 'Total Facturas', value: total },
        { label: 'Confirmadas', value: filteredInvoices.filter((i) => i.docstatus === 1).length },
        { label: 'Borradores', value: filteredInvoices.filter((i) => i.docstatus === 0).length },
        { label: 'Monto Visible COP', value: `$${Math.round(filteredInvoices.filter((i) => i.docstatus !== 2).reduce((a, i) => a + Number(i.grand_total || 0), 0)).toLocaleString('es-CO')}` },
      ]}
      columns={[
        { header: 'Código Factura', key: 'code' },
        { header: 'Cliente', key: 'customer' },
        { header: 'Fecha Emisión', key: 'date', align: 'center' },
        { header: 'Vencimiento', key: 'due', align: 'center' },
        { header: 'Total COP', key: 'total', align: 'right' },
        { header: 'Saldo Pendiente', key: 'pending', align: 'right' },
        { header: 'Estado', key: 'status', align: 'center' },
      ]}
      rows={filteredInvoices.map((inv) => ({
        code: inv.name,
        customer: inv.customer_name || inv.customer || '—',
        date: inv.posting_date || '—',
        due: inv.due_date || '—',
        total: `$${Math.round(Number(inv.grand_total || 0)).toLocaleString('es-CO')}`,
        pending: `$${Math.round(Number(inv.outstanding_amount || 0)).toLocaleString('es-CO')}`,
        status: translateStatus(inv.status || (inv.docstatus === 0 ? 'Draft' : inv.docstatus === 2 ? 'Cancelled' : '')),
      }))}
      totalsRow={{
        code: 'TOTAL FACTURAS',
        total: `$${Math.round(filteredInvoices.filter((i) => i.docstatus !== 2).reduce((a, i) => a + Number(i.grand_total || 0), 0)).toLocaleString('es-CO')}`,
        pending: `$${Math.round(filteredInvoices.filter((i) => i.docstatus !== 2).reduce((a, i) => a + Number(i.outstanding_amount || 0), 0)).toLocaleString('es-CO')}`,
      }}
      signatureLabels={pdfSignatureLabels}
      signatureSlots={pdfSignatureSlots}
    />
    </>
  );
}
