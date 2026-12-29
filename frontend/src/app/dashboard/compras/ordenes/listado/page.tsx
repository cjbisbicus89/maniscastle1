'use client';

import { useEffect, useMemo, useState } from 'react';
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
  IconFileSpreadsheet,
  IconEdit,
  IconEye,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconShoppingCart,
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
import { FormattedTableCell } from '@/components/ui/formatted-table-cell';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { PurchaseOrder } from '@/features/compras/types/purchase.types';
import PageContainer from '@/components/layout/page-container';
import { formatNumber } from '@/lib/utils';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import CorporatePdfReport from '@/components/print/CorporatePdfReport';
import PrintWithSignaturesButton, { usePrintSignatures } from '@/components/print/PrintWithSignaturesButton';
import { buildArchiveExcelFilename, exportCorporateWorkbook, type ExcelSheetSpec } from '@/lib/export-excel';
import { ExcelExportDialog, formatAppliedFiltersSummary, type ExcelExportFilterValues } from '@/components/ui/excel-export-dialog';

const CANCEL_PRESET_REASONS = [
  'Error en cantidades o precios',
  'Cambio de proveedor',
  'Orden de compra duplicada',
  'Solicitud cancelada por gerencia / producción',
  'Incumplimiento de fecha de entrega',
  'Otro motivo',
];

function isLeadershipRole(role?: { code: string; name: string } | null): boolean {
  if (!role) return false;
  const code = (role.code || '').toUpperCase();
  const name = (role.name || '').toLowerCase();
  return (
    code === 'ADMIN' ||
    code === 'COMPRAS' ||
    code === 'PRODUCCION' ||
    code.includes('SUPERVISOR') ||
    code.includes('JEFE') ||
    name.includes('administrador') ||
    name.includes('jefe') ||
    name.includes('supervisor')
  );
}

function getStatusBadgeClass(status?: string, docstatus?: number): string {
  if (docstatus === 2 || status === 'Cancelled') {
    return 'bg-red-100 text-red-800 border-red-300 hover:bg-red-100';
  }
  if (docstatus === 0 || status === 'Draft') {
    return 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-100';
  }
  if (status === 'Completed') {
    return 'bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-100';
  }
  if (status === 'To Receive and Bill' || status === 'To Receive') {
    return 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-100';
  }
  if (status === 'To Bill') {
    return 'bg-blue-100 text-blue-800 border-blue-300 hover:bg-blue-100';
  }
  return 'bg-muted text-foreground';
}

export default function ListadoOrdenesPage() {
  const { t } = useTranslation(['purchases', 'common']);
  const { translateStatus } = useStatusTranslation();
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/compras/ordenes/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canCancel = Boolean(hasLeadership && (routePerm?.canDelete || routePerm?.canEdit));
  const canDeleteDraft = Boolean(hasLeadership && routePerm?.canDelete);

  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [showFilters, setShowFilters] = useState(false);

  // Filtros en servidor (Frappe / ERPNext)
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Estado Modal de Anulación profesional
  const [cancelTarget, setCancelTarget] = useState<PurchaseOrder | null>(null);
  const [cancelPreset, setCancelPreset] = useState(CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  // Estado Modal de Eliminar Borrador
  const [deleteTarget, setDeleteTarget] = useState<PurchaseOrder | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadOrders = async (
    page: number = currentPage,
    searchVal: string = debouncedSearch,
    statusVal: string = statusFilter
  ) => {
    try {
      setLoading(true);
      setError(null);
      const filters: any = {
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      };
      if (searchVal.trim()) {
        filters.search = searchVal.trim();
      }
      if (statusVal !== 'ALL') {
        if (statusVal === 'Cancelled') {
          filters.docstatus = 2;
        } else if (statusVal === 'Draft') {
          filters.docstatus = 0;
        } else {
          filters.status = statusVal;
        }
      }

      const response = await purchaseManagementService.getPurchaseOrders(filters);

      if (response.success && response.data) {
        setOrders(response.data.data || []);
        setTotal(response.data.total || 0);
      } else if (Array.isArray(response)) {
        setOrders(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setOrders(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
    loadOrders(1, debouncedSearch, statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setCurrentPage(1);
    setDebouncedSearch(trimmed);
    loadOrders(1, trimmed, statusFilter);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setStatusFilter('ALL');
    setCurrentPage(1);
    loadOrders(1, '', 'ALL');
  };

  const filteredOrders = orders;

  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const pdfSignatureLabels = useMemo<[string, string, string]>(
    () => ['Elaborado por (Compras)', 'Revisado por (Contabilidad)', 'Aprobado por (Gerencia)'],
    [],
  );
  const { slots: pdfSignatureSlots, setSlots: setPdfSignatureSlots } = usePrintSignatures(
    'COMPRAS-ORDENES-LISTADO',
    pdfSignatureLabels,
  );

  const handleExportExcel = async (vals: ExcelExportFilterValues) => {
    const res = await purchaseManagementService.getPurchaseOrders({
      page: 1,
      page_size: 1000,
      order_by: 'creation',
      order: 'desc',
    });
    const raw: PurchaseOrder[] = Array.isArray(res?.data?.data)
      ? res.data.data
      : Array.isArray(res?.data)
        ? res.data
        : [];
    const filtered = raw.filter((order) => {
      const d = String(order.transaction_date || '').slice(0, 10);
      if (vals.dateFrom && d && d < vals.dateFrom) return false;
      if (vals.dateTo && d && d > vals.dateTo) return false;
      if (vals.party) {
        const q = vals.party.toLowerCase();
        const hay = `${order.name} ${order.supplier_name || ''} ${order.supplier || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (vals.status !== 'ALL') {
        if (vals.status === 'Cancelled' && order.docstatus !== 2) return false;
        if (vals.status === 'Draft' && order.docstatus !== 0) return false;
        if (vals.status !== 'Cancelled' && vals.status !== 'Draft' && order.status !== vals.status) return false;
      }
      return true;
    });
    const appliedFilters = formatAppliedFiltersSummary(vals, { partyLabel: 'Proveedor' });
    const sheets: ExcelSheetSpec[] = [];
    if (vals.includeSummary) {
      const bySup = new Map<string, { supplier: string; count: number; total: number }>();
      for (const o of filtered) {
        const s = o.supplier_name || o.supplier || 'Proveedor';
        const cur = bySup.get(s) || { supplier: s, count: 0, total: 0 };
        cur.count += 1;
        if (o.docstatus !== 2) cur.total += Number(o.grand_total ?? 0);
        bySup.set(s, cur);
      }
      sheets.push({
        sheetName: 'Resumen por Proveedor',
        title: 'Resumen Ejecutivo de Compras por Proveedor',
        appliedFilters,
        columns: [
          { header: 'Proveedor', key: 'supplier', format: 'text', minWidth: 32 },
          { header: 'Órdenes', key: 'count', format: 'number', minWidth: 14, sum: true },
          { header: 'Total Comprado COP', key: 'total', format: 'currency', minWidth: 20, sum: true },
        ],
        rows: Array.from(bySup.values()),
        totalLabel: 'TOTAL POR PROVEEDORES',
      });
    }
    sheets.push({
      sheetName: 'Detalle Órdenes Compra',
      title: 'Listado Oficial de Órdenes de Compra',
      appliedFilters,
      columns: [
        { header: 'Código OC', key: 'code', format: 'text', minWidth: 22 },
        { header: 'Proveedor', key: 'supplier', format: 'text', minWidth: 30 },
        { header: 'Fecha Orden', key: 'orderDate', format: 'date', minWidth: 15 },
        { header: 'Fecha Entrega', key: 'deliveryDate', format: 'date', minWidth: 15 },
        { header: 'Total COP', key: 'total', format: 'currency', minWidth: 18, sum: true },
        { header: 'Moneda', key: 'currency', format: 'center', minWidth: 12 },
        { header: 'Estado', key: 'status', format: 'center', minWidth: 20 },
      ],
      rows: filtered.map((order) => ({
        code: order.name,
        supplier: order.supplier_name || order.supplier || '',
        orderDate: order.transaction_date || '',
        deliveryDate: order.schedule_date || '',
        total: Number(order.grand_total ?? 0),
        currency: order.currency || 'COP',
        status: translateStatus(
          order.status || (order.docstatus === 0 ? 'Draft' : order.docstatus === 2 ? 'Cancelled' : '')
        ),
      })),
      totalLabel: 'TOTAL ÓRDENES DE COMPRA',
    });
    await exportCorporateWorkbook({
      filename: buildArchiveExcelFilename('Ordenes_Compra', {
        dateFrom: vals.dateFrom,
        dateTo: vals.dateTo,
      }),
      issuedBy: activeRole?.name || 'Compras',
        signatureSlots: vals.signatureSlots,
      sheets,
    });
  };

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadOrders(newPage, debouncedSearch, statusFilter);
  };

  const openCancelModal = (order: PurchaseOrder) => {
    setCancelTarget(order);
    setCancelPreset(CANCEL_PRESET_REASONS[0]);
    setCancelDetails('');
    setCancelConfirmId('');
    setCancelModalError(null);
  };

  const effectiveCancelReason = useMemo(() => {
    const extra = cancelDetails.trim();
    if (cancelPreset === 'Otro motivo') return extra;
    return extra ? `${cancelPreset} — ${extra}` : cancelPreset;
  }, [cancelPreset, cancelDetails]);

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
      await purchaseManagementService.cancelPurchaseOrder(
        cancelTarget.name,
        effectiveCancelReason.trim()
      );
      setSuccessMsg(
        `Orden de compra ${cancelTarget.name} anulada correctamente. Motivo registrado: "${effectiveCancelReason.trim()}".`
      );
      setCancelTarget(null);
      await loadOrders(currentPage);
    } catch (err: any) {
      setCancelModalError(
        err?.message || 'No se pudo anular la orden de compra en el sistema.'
      );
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
      await purchaseManagementService.deletePurchaseOrder(deleteTarget.name);
      setSuccessMsg(`Borrador ${deleteTarget.name} eliminado correctamente.`);
      setDeleteTarget(null);
      await loadOrders(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo eliminar el borrador.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  const pageStats = useMemo(() => {
    let pendingReceipt = 0;
    let drafts = 0;
    let pageAmount = 0;
    for (const o of filteredOrders) {
      if (o.docstatus === 0 || o.status === 'Draft') drafts++;
      if (o.status === 'To Receive and Bill' || o.status === 'To Receive') pendingReceipt++;
      if (o.docstatus !== 2 && o.status !== 'Cancelled') {
        pageAmount += Number(o.grand_total || 0);
      }
    }
    return { pendingReceipt, drafts, pageAmount };
  }, [filteredOrders]);

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4 print:hidden'>
        {/* Cabecera ejecutiva blanca */}
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
          <div className='min-w-0'>
            <div className='flex w-full flex-wrap items-center gap-2 lg:w-auto'>
              <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                <IconShoppingCart className='h-4 w-4' />
              </span>
              <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
                {t('purchase_order.list_title')}
              </h1>
            </div>
          </div>

          <div className='flex w-full shrink-0 flex-wrap items-center gap-2 lg:w-auto'>
            <PrintWithSignaturesButton
              documentCode='COMPRAS-ORDENES-LISTADO'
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
              className='h-9 gap-1.5 border-emerald-700/30 bg-emerald-50/60 font-semibold text-emerald-800 hover:bg-emerald-100'
              disabled={loading}
            >
              <IconFileSpreadsheet className='h-4 w-4' />
              Exportar Excel
            </Button>
            <Button
              onClick={() => loadOrders(currentPage)}
              variant='outline'
              size='sm'
              className='h-9 gap-1.5'
            >
              <IconRefresh className='h-4 w-4' />
              {t('common:refresh')}
            </Button>
            {canCreate && (
              <Link href='/dashboard/compras/ordenes/nueva'>
                <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'>
                  <IconPlus className='h-4 w-4' />
                  {t('purchase_order.new_title')}
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Franja ejecutiva de 4 KPIs */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
              Total Órdenes
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{total}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-800/80'>
              Pendientes de Recepción
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>{pageStats.pendingReceipt}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-slate-600'>
              Iniciadas / Borrador
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-slate-800'>{pageStats.drafts}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-800/80'>
              Total en Página (COP)
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>
              ${formatNumber(pageStats.pageAmount)}
            </p>
          </div>
        </div>

        {/* Barra blanca de búsqueda y filtros desplegables */}
        <form
          onSubmit={handleSearchSubmit}
          className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card'
        >
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
              <div className='relative min-w-0 flex-1 sm:max-w-sm'>
                <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                <Input
                  type='search'
                  placeholder='Buscar por ID o proveedor...'
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className='h-9 bg-white pl-9 pr-8 text-xs'
                />
                {searchQuery && (
                  <button
                    type='button'
                    onClick={() => {
                      setSearchQuery('');
                      setDebouncedSearch('');
                      setCurrentPage(1);
                      loadOrders(1, '', statusFilter);
                    }}
                    title='Limpiar búsqueda'
                    className='absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                  >
                    <IconX className='h-3.5 w-3.5' />
                  </button>
                )}
              </div>
              <Button
                type='submit'
                size='sm'
                className='h-9 shrink-0 gap-1.5 bg-emerald-700 px-3.5 text-xs text-white hover:bg-emerald-800'
                disabled={loading}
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
              onClear={handleClearFilters}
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
                  <option value='To Receive and Bill'>Pendiente de Recepción</option>
                  <option value='To Bill'>Por Facturar</option>
                  <option value='Draft'>Borrador</option>
                  <option value='Completed'>Completada</option>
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
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className='py-8 text-center text-sm text-muted-foreground'>{t('common:loading')}</div>
      ) : (
        <>
          <div className='overflow-x-auto rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
            <Table>
              <TableHeader>
                <TableRow className='bg-slate-50/80'>
                  <TableHead className='w-[165px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('common:id')}</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('purchase_order.supplier')}</TableHead>
                  <TableHead className='w-[105px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('purchase_order.date')}</TableHead>
                  <TableHead className='w-[115px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('purchase_order.delivery_date')}</TableHead>
                  <TableHead className='w-[160px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('purchase_order.status')}</TableHead>
                  <TableHead className='w-[125px] text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('purchase_order.grand_total')}</TableHead>
                  <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className='py-8 text-center text-sm text-muted-foreground'>
                      No hay órdenes de compra con ese filtro en esta página.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredOrders.map((order) => {
                    const isCancelled = order.docstatus === 2 || order.status === 'Cancelled';
                    const isDraft = order.docstatus === 0 || order.status === 'Draft';
                    const isSubmitted = !isCancelled && !isDraft;

                    return (
                      <TableRow key={order.name} className={isCancelled ? 'opacity-60' : ''}>
                        <TableCell className='font-mono text-xs font-semibold text-foreground'>
                          {order.name}
                        </TableCell>
                        <TableCell className='text-xs font-medium text-foreground'>
                          {order.supplier_name || order.supplier}
                        </TableCell>
                        <TableCell className='text-xs text-muted-foreground whitespace-nowrap'>
                          {order.transaction_date}
                        </TableCell>
                        <TableCell className='text-xs text-muted-foreground whitespace-nowrap'>
                          {order.schedule_date || '—'}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          <Badge
                            variant='outline'
                            className={`text-[11px] ${getStatusBadgeClass(order.status, order.docstatus)}`}
                          >
                            {isCancelled ? 'Anulada' : translateStatus(order.status || '')}
                          </Badge>
                        </TableCell>
                        <FormattedTableCell value={order.grand_total} decimals={2} />
                        <TableCell className='text-right whitespace-nowrap'>
                          <div className='inline-flex items-center justify-end gap-1'>
                            <Link href={`/dashboard/compras/ordenes/detalle/${encodeURIComponent(order.name)}`}>
                              <Button variant='outline' size='sm' className='h-7 px-2 text-xs'>
                                <IconEye className='mr-1 h-3.5 w-3.5' />
                                {t('common:view')}
                              </Button>
                            </Link>

                            {canEdit && isDraft && (
                              <Link href={`/dashboard/compras/ordenes/actualizar/${encodeURIComponent(order.name)}`}>
                                <Button variant='outline' size='sm' className='h-7 px-2 text-xs'>
                                  <IconEdit className='mr-1 h-3.5 w-3.5' />
                                  {t('common:edit')}
                                </Button>
                              </Link>
                            )}

                            {canCancel && isSubmitted && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-7 border-red-300 px-2 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => openCancelModal(order)}
                                title='Anular orden de compra (requiere motivo y confirmación)'
                              >
                                <IconBan className='mr-1 h-3.5 w-3.5' />
                                Anular
                              </Button>
                            )}

                            {canDeleteDraft && isDraft && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-7 border-red-300 px-2 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => setDeleteTarget(order)}
                                title='Eliminar borrador'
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

      {/* Modal Profesional de Anulación de Compra */}
      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Anular Orden de Compra
            </DialogTitle>
            <DialogDescription>
              Esta acción cambiará la orden a estado <strong>Anulada (docstatus = 2)</strong> en el sistema y quedará registrada en la auditoría bajo el rol <strong>{activeRole?.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          {cancelTarget && (
            <div className='space-y-4 py-1'>
              {/* Resumen de la orden */}
              <div className='grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-3 text-xs'>
                <div>
                  <span className='text-muted-foreground'>Orden:</span>
                  <p className='font-mono font-bold'>{cancelTarget.name}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Proveedor:</span>
                  <p className='font-semibold'>{cancelTarget.supplier_name || cancelTarget.supplier}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Fecha:</span>
                  <p>{cancelTarget.transaction_date}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Estado actual:</span>
                  <p>{translateStatus(cancelTarget.status || '')}</p>
                </div>
              </div>

              {/* Motivo de anulación */}
              <div className='space-y-1.5'>
                <Label htmlFor='cancel-preset'>Motivo principal de anulación *</Label>
                <select
                  id='cancel-preset'
                  className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                  value={cancelPreset}
                  onChange={(e) => setCancelPreset(e.target.value)}
                >
                  {CANCEL_PRESET_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='cancel-details'>
                  Observación / detalle {cancelPreset === 'Otro motivo' ? '(obligatorio)' : '(opcional)'}
                </Label>
                <Input
                  id='cancel-details'
                  placeholder='Ej: Proveedor ajustó cotización y se emitirá una nueva orden...'
                  value={cancelDetails}
                  onChange={(e) => setCancelDetails(e.target.value)}
                />
              </div>

              {/* Doble confirmación por ID */}
              <div className='space-y-1.5'>
                <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                  Para confirmar, escribe exactamente el ID de la orden:{' '}
                  <span className='font-mono font-bold select-all'>{cancelTarget.name}</span>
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
              {cancelling ? 'Anulando compra...' : 'Confirmar Anulación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Eliminar Borrador */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='text-red-700'>Eliminar Borrador de Compra</DialogTitle>
            <DialogDescription>
              ¿Deseas eliminar el borrador <strong>{deleteTarget?.name}</strong>? Esta acción no se puede deshacer.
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
        title='Exportar Órdenes de Compra (Excel)'
        partyLabel='Proveedor'
        statusOptions={[
          { value: 'To Receive and Bill', label: 'Por Recibir y Facturar' },
          { value: 'To Receive', label: 'Por Recibir' },
          { value: 'To Bill', label: 'Por Facturar' },
          { value: 'Completed', label: 'Completada' },
          { value: 'Draft', label: 'Borrador' },
          { value: 'Cancelled', label: 'Anulada' },
        ]}
        onExport={handleExportExcel}
      />
      </div>
      <CorporatePdfReport
        title='Reporte Oficial de Órdenes de Compra (Tiempo Real)'
        subtitle='Módulo de Compras y Abastecimiento'
        kpis={[
          { label: 'Total Órdenes', value: total },
          { label: 'Pendientes Recepción', value: pageStats.pendingReceipt },
          { label: 'Borradores', value: pageStats.drafts },
          { label: 'Monto Visible COP', value: `$${Math.round(pageStats.pageAmount).toLocaleString('es-CO')}` },
        ]}
        columns={[
          { header: 'Código OC', key: 'code' },
          { header: 'Proveedor', key: 'supplier' },
          { header: 'Fecha Orden', key: 'orderDate', align: 'center' },
          { header: 'Fecha Entrega', key: 'deliveryDate', align: 'center' },
          { header: 'Total COP', key: 'total', align: 'right' },
          { header: 'Estado', key: 'status', align: 'center' },
        ]}
        rows={filteredOrders.map((o) => ({
          code: o.name,
          supplier: o.supplier_name || o.supplier || '—',
          orderDate: o.transaction_date || '—',
          deliveryDate: o.schedule_date || '—',
          total: `$${Math.round(Number(o.grand_total || 0)).toLocaleString('es-CO')}`,
          status: translateStatus(o.status || (o.docstatus === 0 ? 'Draft' : o.docstatus === 2 ? 'Cancelled' : '')),
        }))}
        totalsRow={{
          code: 'TOTAL GENERAL',
          total: `$${Math.round(pageStats.pageAmount).toLocaleString('es-CO')}`,
        }}
        signatureLabels={pdfSignatureLabels}
        signatureSlots={pdfSignatureSlots}
      />
    </PageContainer>
  );
}
