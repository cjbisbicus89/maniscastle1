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
  IconCash,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconEye,
  IconFileSpreadsheet,
  IconPlus,
  IconPrinter,
  IconRefresh,
  IconReportMoney,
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
import { POSInvoice } from '@/features/ventas/types/ventas.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import CorporatePdfReport from '@/components/print/CorporatePdfReport';
import PrintWithSignaturesButton, { usePrintSignatures } from '@/components/print/PrintWithSignaturesButton';
import { buildArchiveExcelFilename, exportCorporateWorkbook, type ExcelSheetSpec } from '@/lib/export-excel';
import { ExcelExportDialog, formatAppliedFiltersSummary, type ExcelExportFilterValues } from '@/components/ui/excel-export-dialog';

const POS_CANCEL_PRESET_REASONS = [
  'Error en productos o cantidades cobradas',
  'Error en medio de pago registrado',
  'Devolución inmediata del cliente en mostrador',
  'Ticket POS duplicado',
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

function getPosBadgeClass(status?: string, docstatus?: number): string {
  if (docstatus === 2 || status === 'Cancelled') {
    return 'bg-red-100 text-red-800 border-red-300';
  }
  if (docstatus === 0 || status === 'Draft') {
    return 'bg-slate-100 text-slate-700 border-slate-300';
  }
  if (status === 'Paid' || status === 'Consolidated') {
    return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  }
  if (status === 'Return' || status === 'Credit Note Issued') {
    return 'bg-amber-100 text-amber-900 border-amber-300';
  }
  return 'bg-blue-100 text-blue-800 border-blue-300';
}

export default function POSPage() {
  const qc = useQueryClient();
  const { t } = useTranslation(['sales', 'common']);
  const { translateStatus } = useStatusTranslation();
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/ventas/pos');
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canCancel = Boolean(hasLeadership && (routePerm?.canDelete || routePerm?.canEdit));
  const canDeleteDraft = Boolean(hasLeadership && routePerm?.canDelete);

  const [invoices, setInvoices] = useState<POSInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const pdfSignatureLabels = useMemo<[string, string, string]>(
    () => ['Cajero / Punto de Venta', 'Revisado por (Caja)', 'Aprobado por (Gerencia)'],
    [],
  );
  const { slots: pdfSignatureSlots, setSlots: setPdfSignatureSlots } = usePrintSignatures(
    'VENTAS-POS-LISTADO',
    pdfSignatureLabels,
  );
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modales
  const [submitTarget, setSubmitTarget] = useState<POSInvoice | null>(null);
  const [submittingDraft, setSubmittingDraft] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<POSInvoice | null>(null);
  const [cancelPreset, setCancelPreset] = useState(POS_CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<POSInvoice | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Estado para Cierre de Caja Diario POS
  const [closingOpen, setClosingOpen] = useState(false);
  const [closingDate, setClosingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [closingInvoices, setClosingInvoices] = useState<POSInvoice[]>([]);
  const [loadingClosing, setLoadingClosing] = useState(false);

  const openCashClosing = async () => {
    setClosingOpen(true);
    setLoadingClosing(true);
    try {
      const res = await ventasManagementService.getPOSInvoices({ page_size: 200, page: 1 });
      const raw = res?.data as unknown;
      const list = Array.isArray(raw)
        ? (raw as POSInvoice[])
        : Array.isArray((raw as { data?: POSInvoice[] })?.data)
          ? ((raw as { data: POSInvoice[] }).data)
          : [];
      setClosingInvoices(list);
    } catch {
      setClosingInvoices(invoices);
    } finally {
      setLoadingClosing(false);
    }
  };

  const closingSummary = useMemo(() => {
    const dayRows = closingInvoices.filter((inv) => (inv.posting_date || '').startsWith(closingDate));
    const confirmed = dayRows.filter((i) => i.docstatus === 1);
    const drafts = dayRows.filter((i) => i.docstatus === 0);
    const cancelled = dayRows.filter((i) => i.docstatus === 2);
    const totalSales = confirmed.reduce((acc, i) => acc + Number(i.grand_total || 0), 0);
    const totalCancelled = cancelled.reduce((acc, i) => acc + Number(i.grand_total || 0), 0);
    const avgTicket = confirmed.length > 0 ? totalSales / confirmed.length : 0;
    return { dayRows, confirmed, drafts, cancelled, totalSales, totalCancelled, avgTicket };
  }, [closingInvoices, closingDate]);

  const loadInvoices = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await ventasManagementService.getPOSInvoices({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });

      if (response.success && response.data) {
        setInvoices(response.data.data || []);
        setTotal(response.data.total || 0);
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
      await ventasManagementService.updatePOSInvoice(submitTarget.name, { docstatus: 1 });
      qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] });
      setSuccessMsg(`Venta POS ${submitTarget.name} confirmada y stock descontado correctamente.`);
      setSubmitTarget(null);
      await loadInvoices(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo confirmar la venta POS.');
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
      await ventasManagementService.cancelPOSInvoice(
        cancelTarget.name,
        effectiveCancelReason.trim()
      );
      qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] });
      setSuccessMsg(
        `Venta POS ${cancelTarget.name} anulada y stock restaurado correctamente. Motivo registrado: "${effectiveCancelReason.trim()}".`
      );
      setCancelTarget(null);
      await loadInvoices(currentPage);
    } catch (err: any) {
      setCancelModalError(err?.message || 'No se pudo anular la venta POS en el sistema.');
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
      await ventasManagementService.deletePOSInvoice(deleteTarget.name);
      setSuccessMsg(`Borrador POS ${deleteTarget.name} eliminado correctamente.`);
      setDeleteTarget(null);
      await loadInvoices(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo eliminar el borrador POS.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <>
    <div className='space-y-5 p-3 sm:p-4 lg:p-6 print:hidden'>
      {/* Cabecera ejecutiva blanca */}
      <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
            <IconCash className='h-4 w-4' />
          </span>
          <h1 className='text-base leading-tight font-bold tracking-tight text-foreground sm:text-lg lg:text-xl'>
            Ventas al Contado (POS)
          </h1>
        </div>

        <div className='flex w-full flex-wrap items-center gap-2 lg:w-auto print:hidden'>
          <PrintWithSignaturesButton
              documentCode='VENTAS-POS-LISTADO'
              signatureLabels={pdfSignatureLabels}
              slots={pdfSignatureSlots}
              onChangeSlots={setPdfSignatureSlots}
              buttonLabel='Exportar PDF'
              className='h-9 gap-1.5 border-emerald-700/30 bg-white text-xs font-semibold text-emerald-800 hover:bg-emerald-50 print:hidden'
            />
            <Button
            type='button'
            onClick={() => setExportDialogOpen(true)}
            variant='outline'
            size='sm'
            disabled={loading}
            className='h-9 gap-1.5 whitespace-nowrap border-emerald-700/30 bg-emerald-50/60 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100'
          >
            <IconFileSpreadsheet className='h-4 w-4' /> Exportar Excel
          </Button>
          <Button
            type='button'
            onClick={openCashClosing}
            variant='outline'
            size='sm'
            className='h-9 gap-1.5 whitespace-nowrap border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-50'
          >
            <IconReportMoney className='h-4 w-4' /> Cierre de Caja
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
            <Link href='/dashboard/ventas/pos/nueva'>
              <Button size='sm' className='h-9 gap-1.5 whitespace-nowrap bg-emerald-700 px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-800'>
                <IconPlus className='h-4 w-4' /> Nueva Venta POS
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* KPIs ejecutivos */}
      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
            Total Tickets POS
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{total}</p>
        </div>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
            Confirmadas / Pagadas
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
                placeholder='Buscar por ID de ticket o cliente...'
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
                <option value='Consolidated'>Consolidada</option>
                <option value='Unpaid'>Pendiente</option>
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
                  <TableHead className='w-[175px] text-[11px] font-semibold uppercase'>ID Ticket POS</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase'>Cliente</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase'>Fecha</TableHead>
                  <TableHead className='text-right text-[11px] font-semibold uppercase'>Total</TableHead>
                  <TableHead className='text-right text-[11px] font-semibold uppercase'>Pagado</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase'>Estado</TableHead>
                  <TableHead className='text-right text-[11px] font-semibold uppercase'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInvoices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className='py-8 text-center text-sm text-muted-foreground'>
                      No hay ventas POS con ese filtro en esta página.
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
                        <TableCell className='text-right font-semibold'>
                          ${Number(invoice.grand_total || 0).toLocaleString('es-CO')}
                        </TableCell>
                        <TableCell className='text-right'>
                          ${Number(invoice.paid_amount || 0).toLocaleString('es-CO')}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant='outline'
                            className={getPosBadgeClass(invoice.status, invoice.docstatus)}
                          >
                            {isCancelled ? 'Anulada' : translateStatus(invoice.status || '')}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-right whitespace-nowrap'>
                          <div className='inline-flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap'>
                            <Link
                              href={`/dashboard/ventas/pos/detalle/${encodeURIComponent(invoice.name)}`}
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
                                  setCancelPreset(POS_CANCEL_PRESET_REASONS[0]);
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

      {/* Modal Confirmar Borrador POS */}
      <Dialog open={Boolean(submitTarget)} onOpenChange={(open) => !open && setSubmitTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-emerald-700'>
              <IconCheck className='h-5 w-5' />
              Confirmar Venta POS
            </DialogTitle>
            <DialogDescription>
              ¿Confirmar y emitir la venta POS <strong>{submitTarget?.name}</strong> por{' '}
              <strong>${Number(submitTarget?.grand_total || 0).toLocaleString('es-CO')}</strong>?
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
              {submittingDraft ? 'Confirmando...' : 'Confirmar Venta'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Anular Venta POS */}
      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Anular Venta POS
            </DialogTitle>
            <DialogDescription>
              Esta acción anulará el ticket POS (<strong>docstatus = 2</strong>) en el sistema bajo
              auditoría de jefatura ({activeRole?.name}).
            </DialogDescription>
          </DialogHeader>

          {cancelTarget && (
            <div className='space-y-4 py-1'>
              <div className='space-y-1.5'>
                <Label htmlFor='pos-cancel-preset'>Motivo principal de anulación *</Label>
                <select
                  id='pos-cancel-preset'
                  className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                  value={cancelPreset}
                  onChange={(e) => setCancelPreset(e.target.value)}
                >
                  {POS_CANCEL_PRESET_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='pos-cancel-details'>
                  Observación / detalle{' '}
                  {cancelPreset === 'Otro motivo' ? '(obligatorio)' : '(opcional)'}
                </Label>
                <Input
                  id='pos-cancel-details'
                  placeholder='Ej: Cliente cambió de método de pago a transferencia...'
                  value={cancelDetails}
                  onChange={(e) => setCancelDetails(e.target.value)}
                />
              </div>

              <div className='space-y-1.5'>
                <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                  Para confirmar, escribe exactamente el ID de la venta POS:{' '}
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
            <DialogTitle className='text-red-700'>Eliminar Borrador POS</DialogTitle>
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

      {/* Modal Cierre de Caja Diario POS */}
      <Dialog open={closingOpen} onOpenChange={setClosingOpen}>
        <DialogContent className='max-w-2xl'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-emerald-800'>
              <IconReportMoney className='h-5 w-5' />
              Cierre de Caja Diario (POS)
            </DialogTitle>
            <DialogDescription>
              Consolidado de ventas de mostrador por fecha para cuadre de turno y gerencia.
            </DialogDescription>
          </DialogHeader>

          <div className='space-y-4'>
            <div className='flex flex-wrap items-end justify-between gap-2 rounded-lg border border-emerald-950/10 bg-slate-50/70 p-3'>
              <div className='space-y-1'>
                <Label className='text-xs font-medium'>Fecha de cierre</Label>
                <Input
                  type='date'
                  value={closingDate}
                  onChange={(e) => setClosingDate(e.target.value)}
                  className='h-9 w-44 bg-white text-xs'
                />
              </div>
              <Button
                type='button'
                size='sm'
                onClick={() => window.print()}
                disabled={loadingClosing}
                className='h-9 gap-1.5 bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800'
              >
                <IconPrinter className='h-4 w-4' />
                Imprimir / Guardar PDF
              </Button>
            </div>

            {loadingClosing ? (
              <div className='py-8 text-center text-sm text-muted-foreground'>
                Calculando cierre de caja...
              </div>
            ) : (
              <>
                <div className='grid grid-cols-2 gap-2.5 sm:grid-cols-4'>
                  <div className='rounded-xl border border-emerald-200/80 bg-white px-3.5 py-2.5'>
                    <p className='text-[10px] font-semibold uppercase tracking-wide text-emerald-700'>
                      Total Vendido
                    </p>
                    <p className='mt-1 text-lg font-bold tabular-nums text-emerald-700'>
                      ${closingSummary.totalSales.toLocaleString('es-CO')}
                    </p>
                  </div>
                  <div className='rounded-xl border border-emerald-950/10 bg-white px-3.5 py-2.5'>
                    <p className='text-[10px] font-semibold uppercase tracking-wide text-muted-foreground'>
                      Tickets Pagados
                    </p>
                    <p className='mt-1 text-lg font-bold tabular-nums text-foreground'>
                      {closingSummary.confirmed.length}
                    </p>
                  </div>
                  <div className='rounded-xl border border-emerald-950/10 bg-white px-3.5 py-2.5'>
                    <p className='text-[10px] font-semibold uppercase tracking-wide text-muted-foreground'>
                      Ticket Promedio
                    </p>
                    <p className='mt-1 text-lg font-bold tabular-nums text-foreground'>
                      ${Math.round(closingSummary.avgTicket).toLocaleString('es-CO')}
                    </p>
                  </div>
                  <div className='rounded-xl border border-rose-200/80 bg-white px-3.5 py-2.5'>
                    <p className='text-[10px] font-semibold uppercase tracking-wide text-rose-700'>
                      Anulados ({closingSummary.cancelled.length})
                    </p>
                    <p className='mt-1 text-lg font-bold tabular-nums text-rose-700'>
                      ${closingSummary.totalCancelled.toLocaleString('es-CO')}
                    </p>
                  </div>
                </div>

                <div className='max-h-60 overflow-y-auto rounded-lg border border-emerald-950/10'>
                  <Table>
                    <TableHeader className='bg-slate-50/80'>
                      <TableRow>
                        <TableHead className='text-[11px] font-semibold uppercase'>Ticket</TableHead>
                        <TableHead className='text-[11px] font-semibold uppercase'>Cliente</TableHead>
                        <TableHead className='text-[11px] font-semibold uppercase'>Estado</TableHead>
                        <TableHead className='text-right text-[11px] font-semibold uppercase'>Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {closingSummary.dayRows.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className='py-6 text-center text-xs text-muted-foreground'>
                            No hay tickets POS registrados para la fecha {closingDate}.
                          </TableCell>
                        </TableRow>
                      ) : (
                        closingSummary.dayRows.map((row) => (
                          <TableRow key={row.name}>
                            <TableCell className='font-mono text-xs font-semibold'>{row.name}</TableCell>
                            <TableCell className='text-xs'>{row.customer_name || row.customer}</TableCell>
                            <TableCell className='text-xs'>{translateStatus(row.status)}</TableCell>
                            <TableCell className='text-right font-mono text-xs font-semibold tabular-nums'>
                              ${Number(row.grand_total || 0).toLocaleString('es-CO')}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </div>

          <DialogFooter>
            <Button type='button' variant='outline' onClick={() => setClosingOpen(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hoja Corporativa de Impresión para Cierre de Caja */}
      <div className='hidden print:block'>
        <div className='border-b-2 border-emerald-800 pb-3'>
          <div className='flex items-center justify-between'>
            <div className='flex items-center gap-3'>
              <img src='/logo-real.png' alt="Mani's Castle" className='h-12 w-auto object-contain' />
              <div>
                <h2 className='text-lg font-bold text-emerald-900'>MANI&apos;S CASTLE · CIERRE DE CAJA POS</h2>
                <p className='text-xs text-slate-600'>Fecha de cierre: {closingDate}</p>
              </div>
            </div>
            <div className='text-right text-xs text-slate-600'>
              <div>Generado: {new Date().toLocaleString('es-CO')}</div>
              <div>Responsable: {activeRole?.name || 'Cajero / Admin'}</div>
            </div>
          </div>
        </div>
        <div className='mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4'>
          <div className='rounded border p-2.5'>
            <div className='uppercase text-slate-500'>Total Vendido</div>
            <div className='mt-1 text-base font-bold'>${closingSummary.totalSales.toLocaleString('es-CO')}</div>
          </div>
          <div className='rounded border p-2.5'>
            <div className='uppercase text-slate-500'>Tickets Confirmados</div>
            <div className='mt-1 text-base font-bold'>{closingSummary.confirmed.length}</div>
          </div>
          <div className='rounded border p-2.5'>
            <div className='uppercase text-slate-500'>Borradores</div>
            <div className='mt-1 text-base font-bold'>{closingSummary.drafts.length}</div>
          </div>
          <div className='rounded border p-2.5'>
            <div className='uppercase text-slate-500'>Anulados</div>
            <div className='mt-1 text-base font-bold'>${closingSummary.totalCancelled.toLocaleString('es-CO')}</div>
          </div>
        </div>
        <div className='mt-10 grid grid-cols-2 gap-12 pt-8 text-center text-xs'>
          <div className='border-t border-slate-400 pt-2 font-medium'>Firma Cajero / Responsable de Turno</div>
          <div className='border-t border-slate-400 pt-2 font-medium'>Firma Supervisor / Gerencia</div>
        </div>
      </div>

      <ExcelExportDialog
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
        title='Exportar Ventas al Contado POS (Excel)'
        partyLabel='Cliente / Ticket'
        statusOptions={[
          { value: 'Paid', label: 'Pagada' },
          { value: 'Consolidated', label: 'Consolidada' },
          { value: 'Unpaid', label: 'Pendiente' },
          { value: 'Draft', label: 'Borrador' },
          { value: 'Cancelled', label: 'Anulada' },
        ]}
        onExport={async (vals: ExcelExportFilterValues) => {
          const res = await ventasManagementService.getPOSInvoices({
            page: 1,
            page_size: 1000,
            order_by: 'creation',
            order: 'desc',
          });
          const raw: POSInvoice[] = Array.isArray(res?.data?.data)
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
            const byDate = new Map<string, { date: string; count: number; total: number; paid: number; pending: number }>();
            for (const inv of filtered) {
              const d = String(inv.posting_date || 'Sin fecha').slice(0, 10);
              const tVal = Number(inv.grand_total || 0);
              const pVal = Number(inv.paid_amount || 0);
              const cur = byDate.get(d) || { date: d, count: 0, total: 0, paid: 0, pending: 0 };
              cur.count += 1;
              if (inv.docstatus !== 2) {
                cur.total += tVal;
                cur.paid += pVal;
                cur.pending += Math.max(0, tVal - pVal);
              }
              byDate.set(d, cur);
            }
            sheets.push({
              sheetName: 'Resumen Diario POS',
              title: 'Resumen Ejecutivo Diario de Ventas POS',
              appliedFilters,
              columns: [
                { header: 'Fecha', key: 'date', format: 'date', minWidth: 16 },
                { header: 'Tickets', key: 'count', format: 'number', minWidth: 14, sum: true },
                { header: 'Total Vendido COP', key: 'total', format: 'currency', minWidth: 20, sum: true },
                { header: 'Recaudado COP', key: 'paid', format: 'currency', minWidth: 20, sum: true },
                { header: 'Pendiente COP', key: 'pending', format: 'currency', minWidth: 18, sum: true },
              ],
              rows: Array.from(byDate.values()),
              totalLabel: 'TOTAL CONSOLIDADO POS',
            });
          }
          sheets.push({
            sheetName: 'Detalle Ventas POS',
            title: 'Listado Oficial de Ventas al Contado (POS)',
            appliedFilters,
            columns: [
              { header: 'ID Ticket POS', key: 'name', format: 'text', minWidth: 22 },
              { header: 'Cliente', key: 'customer', format: 'text', minWidth: 28 },
              { header: 'Fecha', key: 'date', format: 'date', minWidth: 14 },
              { header: 'Total COP', key: 'total', format: 'currency', minWidth: 18, sum: true },
              { header: 'Pagado COP', key: 'paid', format: 'currency', minWidth: 18, sum: true },
              { header: 'Pendiente COP', key: 'pending', format: 'currency', minWidth: 18, sum: true },
              { header: 'Estado', key: 'status', format: 'center', minWidth: 16 },
            ],
            rows: filtered.map((inv) => {
              const totalVal = Number(inv.grand_total || 0);
              const paidVal = Number(inv.paid_amount || 0);
              return {
                name: inv.name,
                customer: inv.customer_name || inv.customer || 'Cliente Contado',
                date: inv.posting_date || '—',
                total: totalVal,
                paid: paidVal,
                pending: Math.max(0, totalVal - paidVal),
                status: inv.docstatus === 2 ? 'Anulada' : translateStatus(inv.status || ''),
              };
            }),
            totalLabel: 'TOTAL VENTAS POS',
          });
          await exportCorporateWorkbook({
            filename: buildArchiveExcelFilename('Ventas_POS', {
              dateFrom: vals.dateFrom,
              dateTo: vals.dateTo,
            }),
            issuedBy: activeRole?.name || 'Punto de Venta (POS)',
        signatureSlots: vals.signatureSlots,
            sheets,
          });
        }}
      />
    </div>
    <CorporatePdfReport
      title='Reporte Oficial de Ventas al Contado — POS (Tiempo Real)'
      subtitle='Tickets de Punto de Venta y Recaudo'
      kpis={[
        { label: 'Total Tickets POS', value: total },
        { label: 'Confirmados', value: filteredInvoices.filter((i) => i.docstatus === 1).length },
        { label: 'Anulados', value: filteredInvoices.filter((i) => i.docstatus === 2).length },
        { label: 'Total Vendido COP', value: `$${Math.round(filteredInvoices.filter((i) => i.docstatus !== 2).reduce((a, i) => a + Number(i.grand_total || 0), 0)).toLocaleString('es-CO')}` },
      ]}
      columns={[
        { header: 'ID Ticket POS', key: 'code' },
        { header: 'Cliente', key: 'customer' },
        { header: 'Fecha', key: 'date', align: 'center' },
        { header: 'Total COP', key: 'total', align: 'right' },
        { header: 'Pagado COP', key: 'paid', align: 'right' },
        { header: 'Estado', key: 'status', align: 'center' },
      ]}
      rows={filteredInvoices.map((inv) => ({
        code: inv.name,
        customer: inv.customer_name || inv.customer || 'Cliente Contado',
        date: inv.posting_date || '—',
        total: `$${Math.round(Number(inv.grand_total || 0)).toLocaleString('es-CO')}`,
        paid: `$${Math.round(Number(inv.paid_amount || 0)).toLocaleString('es-CO')}`,
        status: inv.docstatus === 2 ? 'Anulada' : translateStatus(inv.status || ''),
      }))}
      totalsRow={{
        code: 'TOTAL VENTAS POS',
        total: `$${Math.round(filteredInvoices.filter((i) => i.docstatus !== 2).reduce((a, i) => a + Number(i.grand_total || 0), 0)).toLocaleString('es-CO')}`,
        paid: `$${Math.round(filteredInvoices.filter((i) => i.docstatus !== 2).reduce((a, i) => a + Number(i.paid_amount || 0), 0)).toLocaleString('es-CO')}`,
      }}
      signatureLabels={pdfSignatureLabels}
      signatureSlots={pdfSignatureSlots}
    />
    </>
  );
}
