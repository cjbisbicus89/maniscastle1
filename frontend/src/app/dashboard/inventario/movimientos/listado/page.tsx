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
  IconEye,
  IconFileSpreadsheet,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconShieldCheck,
  IconShoppingCart,
  IconTrash,
  IconTruckDelivery,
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
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import { StockEntry } from '@/features/inventario/types/inventory.types';
import { useStockEntryTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import { buildArchiveExcelFilename, exportCorporateWorkbook, type ExcelSheetSpec } from '@/lib/export-excel';
import { ExcelExportDialog, formatAppliedFiltersSummary, type ExcelExportFilterValues } from '@/components/ui/excel-export-dialog';

const MOV_CANCEL_PRESET_REASONS = [
  'Error en cantidades o productos alistados',
  'Módulo destino incorrecto',
  'Despacho cancelado por solicitud del punto de venta',
  'Movimiento registrado por duplicado',
  'Error en empaque o canastilla asignada',
  'Otro motivo',
];

function isLeadershipRole(role?: { code: string; name: string } | null): boolean {
  if (!role) return false;
  const code = (role.code || '').toUpperCase();
  const name = (role.name || '').toLowerCase();
  return (
    code === 'ADMIN' ||
    code === 'INVENTARIO' ||
    code === 'PRODUCCION' ||
    code.includes('SUPERVISOR') ||
    code.includes('JEFE') ||
    name.includes('administrador') ||
    name.includes('jefe') ||
    name.includes('supervisor')
  );
}

function getWorkflowBadgeClass(state?: string): string {
  switch (state) {
    case 'Alistado':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Revisado':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'Despachado':
      return 'bg-amber-50 text-amber-900 border-amber-300';
    case 'Recibido':
      return 'bg-emerald-50 text-emerald-800 border-emerald-300';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-300';
  }
}

function getDocStatusBadge(docstatus?: number): { label: string; cls: string } {
  if (docstatus === 2) {
    return { label: 'Anulado', cls: 'bg-red-100 text-red-800 border-red-300' };
  }
  if (docstatus === 1) {
    return { label: 'Enviado', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
  }
  return { label: 'Borrador', cls: 'bg-slate-100 text-slate-700 border-slate-300' };
}

export default function MovimientosListadoPage() {
  const { t } = useTranslation(['inventory', 'common']);
  const { translateStockEntryType } = useStockEntryTranslation();
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/inventario/movimientos/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canCancel = Boolean(hasLeadership && (routePerm?.canDelete || routePerm?.canEdit));
  const canDeleteDraft = Boolean(hasLeadership && routePerm?.canDelete);

  const [stockEntries, setStockEntries] = useState<StockEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [purposeFilter, setPurposeFilter] = useState<string>('ALL');
  const [workflowFilter, setWorkflowFilter] = useState<string>('ALL');
  const [showFilters, setShowFilters] = useState(false);
  const [docStatusFilter, setDocStatusFilter] = useState<string>('ALL');

  // Modal Anulación
  const [cancelTarget, setCancelTarget] = useState<StockEntry | null>(null);
  const [cancelPreset, setCancelPreset] = useState(MOV_CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  // Modal Eliminar Borrador
  const [deleteTarget, setDeleteTarget] = useState<StockEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadStockEntries = async (page: number = currentPage, purposeOverride?: string) => {
    try {
      setLoading(true);
      setError(null);
      const activePurpose = purposeOverride ?? purposeFilter;
      const response = await inventoryManagementService.getStockEntries({
        ...(activePurpose !== 'ALL' ? { purpose: activePurpose } : {}),
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });

      const list: StockEntry[] = Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response?.data?.data)
          ? response.data.data
          : [];
      const totalCount =
        typeof response?.data?.total === 'number'
          ? response.data.total
          : typeof response?.total === 'number'
            ? response.total
            : list.length;

      setStockEntries(list);
      setTotal(totalCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStockEntries(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredEntries = useMemo(() => {
    return stockEntries.filter((entry) => {
      if (workflowFilter !== 'ALL') {
        if (workflowFilter === 'NONE' && entry.workflow_state) return false;
        if (workflowFilter !== 'NONE' && entry.workflow_state !== workflowFilter) return false;
      }
      if (docStatusFilter !== 'ALL' && String(entry.docstatus ?? 0) !== docStatusFilter) {
        return false;
      }
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        entry.name?.toLowerCase().includes(q) ||
        entry.module_name?.toLowerCase().includes(q) ||
        entry.alistador_name?.toLowerCase().includes(q) ||
        entry.revisor_name?.toLowerCase().includes(q) ||
        entry.vendedor_name?.toLowerCase().includes(q) ||
        entry.canastilla_no?.toLowerCase().includes(q)
      );
    });
  }, [stockEntries, searchQuery, workflowFilter, docStatusFilter]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadStockEntries(newPage);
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
      await inventoryManagementService.cancelStockEntry(
        cancelTarget.name,
        effectiveCancelReason.trim()
      );
      setSuccessMsg(
        `Movimiento ${cancelTarget.name} anulado correctamente. Motivo registrado: "${effectiveCancelReason.trim()}".`
      );
      setCancelTarget(null);
      await loadStockEntries(currentPage);
    } catch (err: any) {
      setCancelModalError(err?.message || 'No se pudo anular el movimiento en el sistema.');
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
      await inventoryManagementService.deleteStockEntry(deleteTarget.name);
      setSuccessMsg(`Borrador ${deleteTarget.name} eliminado correctamente.`);
      setDeleteTarget(null);
      await loadStockEntries(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo eliminar el borrador.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const [exportDialogOpen, setExportDialogOpen] = useState(false);

  const handleExportExcel = async (vals: ExcelExportFilterValues) => {
    const res = await inventoryManagementService.getStockEntries({
      page: 1,
      page_size: 1000,
      order_by: 'creation',
      order: 'desc',
    });
    const raw: StockEntry[] = Array.isArray(res?.data?.data)
      ? res.data.data
      : Array.isArray(res?.data)
        ? res.data
        : [];
    const filtered = raw.filter((entry) => {
      const d = String(entry.posting_date || '').slice(0, 10);
      if (vals.dateFrom && d && d < vals.dateFrom) return false;
      if (vals.dateTo && d && d > vals.dateTo) return false;
      if (vals.party) {
        const q = vals.party.toLowerCase();
        const hay = `${entry.name} ${entry.module_name || ''} ${entry.to_warehouse || ''} ${entry.alistador_name || ''} ${entry.revisor_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (vals.status !== 'ALL') {
        if (vals.status === 'Cancelled' && entry.docstatus !== 2) return false;
        if (vals.status !== 'Cancelled' && entry.workflow_state !== vals.status) return false;
      }
      return true;
    });
    const appliedFilters = formatAppliedFiltersSummary(vals, { partyLabel: 'Módulo / Destino' });
    const sheets: ExcelSheetSpec[] = [];
    if (vals.includeSummary) {
      const byMod = new Map<string, { module: string; count: number; dispatched: number; received: number }>();
      for (const e of filtered) {
        const m = e.module_name || e.to_warehouse || 'Sin destino';
        const cur = byMod.get(m) || { module: m, count: 0, dispatched: 0, received: 0 };
        cur.count += 1;
        if (e.workflow_state === 'DESPACHADO') cur.dispatched += 1;
        if (e.workflow_state === 'RECIBIDO') cur.received += 1;
        byMod.set(m, cur);
      }
      sheets.push({
        sheetName: 'Resumen por Punto Venta',
        title: 'Resumen Ejecutivo de Despachos por Módulo / Punto de Venta',
        appliedFilters,
        columns: [
          { header: 'Módulo / Punto de Venta', key: 'module', format: 'text', minWidth: 30 },
          { header: 'Total Despachos', key: 'count', format: 'number', minWidth: 16, sum: true },
          { header: 'En Tránsito', key: 'dispatched', format: 'number', minWidth: 14, sum: true },
          { header: 'Recibidos', key: 'received', format: 'number', minWidth: 14, sum: true },
        ],
        rows: Array.from(byMod.values()),
        totalLabel: 'TOTAL DESPACHOS',
      });
    }
    sheets.push({
      sheetName: 'Detalle Despachos',
      title: 'Planilla Oficial de Despachos y Traslados',
      appliedFilters,
      columns: [
        { header: 'Código Movimiento', key: 'code', format: 'text', minWidth: 24 },
        { header: 'Tipo Operación', key: 'type', format: 'center', minWidth: 20 },
        { header: 'Fecha', key: 'date', format: 'date', minWidth: 15 },
        { header: 'Módulo / Destino', key: 'module', format: 'text', minWidth: 26 },
        { header: 'Canastilla', key: 'canastilla', format: 'center', minWidth: 16 },
        { header: 'Alistador', key: 'alistador', format: 'text', minWidth: 18 },
        { header: 'Revisor', key: 'revisor', format: 'text', minWidth: 18 },
        { header: 'Estado Flujo', key: 'workflow', format: 'center', minWidth: 18 },
      ],
      rows: filtered.map((entry) => ({
        code: entry.name || '',
        type: translateStockEntryType(entry.stock_entry_type || entry.purpose || ''),
        date: entry.posting_date || '',
        module: entry.module_name || entry.to_warehouse || '—',
        canastilla: entry.canastilla_no || '—',
        alistador: entry.alistador_name || '—',
        revisor: entry.revisor_name || '—',
        workflow:
          entry.docstatus === 2
            ? 'Anulado'
            : entry.workflow_state || (entry.docstatus === 1 ? 'Confirmado' : 'Borrador'),
      })),
      totalLabel: 'TOTAL MOVIMIENTOS',
    });
    await exportCorporateWorkbook({
      filename: buildArchiveExcelFilename('Despachos_Traslados', {
        dateFrom: vals.dateFrom,
        dateTo: vals.dateTo,
        scopeLabel: vals.party || undefined,
      }),
      issuedBy: activeRole?.name || 'Despachos / Inventario',
        signatureSlots: vals.signatureSlots,
      sheets,
    });
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className='w-full min-w-0 max-w-full space-y-4 overflow-x-clip p-4 md:p-6'>
      {/* Cabecera ejecutiva blanca */}
      <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
            <IconTruckDelivery className='h-4 w-4' />
          </span>
          <h1 className='text-base leading-tight font-bold tracking-tight text-foreground sm:text-lg lg:text-xl'>
            {t('inventory:movements.title')}
          </h1>
        </div>

        <div className='flex flex-wrap items-center gap-2'>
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
          <Link href='/pedidos'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 whitespace-nowrap border-emerald-950/15 bg-white px-3 text-xs font-medium hover:bg-emerald-50/70'>
              <IconShoppingCart className='h-4 w-4' /> Portal Pedidos
            </Button>
          </Link>
          <Button
            onClick={() => loadStockEntries(currentPage)}
            variant='outline'
            size='sm'
            className='h-9 gap-1.5 whitespace-nowrap border-emerald-950/15 bg-white px-3 text-xs font-medium hover:bg-emerald-50/70'
          >
            <IconRefresh className='h-4 w-4' /> {t('common:refresh', 'Actualizar')}
          </Button>
          {canCreate && (
            <Link href='/dashboard/inventario/movimientos/nuevo'>
              <Button size='sm' className='h-9 gap-1.5 whitespace-nowrap bg-emerald-700 px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-800'>
                <IconPlus className='h-4 w-4' /> Nuevo Movimiento
              </Button>
            </Link>
          )}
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
                type='text'
                name='movements-filter-query'
                autoComplete='off'
                placeholder='Buscar ID, módulo, responsable o canastilla...'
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
              (purposeFilter !== 'ALL' ? 1 : 0) +
              (workflowFilter !== 'ALL' ? 1 : 0) +
              (docStatusFilter !== 'ALL' ? 1 : 0)
            }
            onClear={() => {
              setPurposeFilter('ALL');
              setWorkflowFilter('ALL');
              setDocStatusFilter('ALL');
              setCurrentPage(1);
              loadStockEntries(1, 'ALL');
            }}
          />
        </div>

        {showFilters && (
          <div className='grid grid-cols-1 gap-2.5 border-t border-emerald-950/10 pt-2.5 sm:grid-cols-3'>
            <div className='flex flex-col gap-1'>
              <span className='text-[11px] font-medium text-muted-foreground'>Tipo de movimiento</span>
              <select
                aria-label='Tipo de movimiento'
                className='h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs'
                value={purposeFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setPurposeFilter(next);
                  setCurrentPage(1);
                  loadStockEntries(1, next);
                }}
              >
                <option value='ALL'>Todos</option>
                <option value='Material Transfer'>Transferencia (Proceso 3)</option>
                <option value='Material Receipt'>Ingreso de Stock</option>
                <option value='Material Issue'>Salida de Material</option>
                <option value='Manufacture'>Fabricación</option>
              </select>
            </div>

            <div className='flex flex-col gap-1'>
              <span className='text-[11px] font-medium text-muted-foreground'>Etapa Proceso 3</span>
              <select
                aria-label='Etapa Proceso 3'
                className='h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs'
                value={workflowFilter}
                onChange={(e) => setWorkflowFilter(e.target.value)}
              >
                <option value='ALL'>Todas</option>
                <option value='Alistado'>1. Alistado</option>
                <option value='Revisado'>2. Revisado</option>
                <option value='Despachado'>3. Despachado</option>
                <option value='Recibido'>4. Recibido</option>
                <option value='NONE'>Sin orquestar</option>
              </select>
            </div>

            <div className='flex flex-col gap-1'>
              <span className='text-[11px] font-medium text-muted-foreground'>Estado documento</span>
              <select
                aria-label='Estado documento'
                className='h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs'
                value={docStatusFilter}
                onChange={(e) => setDocStatusFilter(e.target.value)}
              >
                <option value='ALL'>Todos</option>
                <option value='0'>Borrador</option>
                <option value='1'>Enviado</option>
                <option value='2'>Anulado</option>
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
        <div className='rounded-lg border py-10 text-center text-sm text-muted-foreground'>
          {t('common:loading', 'Cargando...')}
        </div>
      ) : (
        <>
          <div className='w-full overflow-x-auto rounded-lg border bg-card shadow-xs'>
            <Table className='w-full'>
              <TableHeader className='bg-muted/40'>
                <TableRow>
                  <TableHead className='px-3 text-[11px] font-semibold uppercase'>
                    Movimiento / Fecha
                  </TableHead>
                  <TableHead className='px-3 text-[11px] font-semibold uppercase'>
                    Tipo / Módulo
                  </TableHead>
                  <TableHead className='px-3 text-[11px] font-semibold uppercase'>
                    Flujo
                  </TableHead>
                  <TableHead className='px-3 text-[11px] font-semibold uppercase'>
                    Responsables
                  </TableHead>
                  <TableHead className='px-3 text-[11px] font-semibold uppercase'>
                    Empaque
                  </TableHead>
                  <TableHead className='px-3 text-[11px] font-semibold uppercase'>
                    Estado
                  </TableHead>
                  <TableHead className='px-3 text-right text-[11px] font-semibold uppercase'>
                    Acciones
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEntries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className='h-32 text-center'>
                      <div className='flex flex-col items-center justify-center gap-2 text-sm text-muted-foreground'>
                        <p>
                          {searchQuery || workflowFilter !== 'ALL' || docStatusFilter !== 'ALL'
                            ? 'No hay movimientos que coincidan con el filtro actual.'
                            : 'No hay movimientos registrados todavía.'}
                        </p>
                        <div className='flex flex-wrap items-center justify-center gap-2 pt-1'>
                          {(searchQuery || workflowFilter !== 'ALL' || docStatusFilter !== 'ALL' || purposeFilter !== 'ALL') && (
                            <Button
                              variant='outline'
                              size='sm'
                              onClick={() => {
                                setSearchQuery('');
                                setWorkflowFilter('ALL');
                                setDocStatusFilter('ALL');
                                setPurposeFilter('ALL');
                                loadStockEntries(1, 'ALL');
                              }}
                            >
                              Limpiar filtros
                            </Button>
                          )}
                          {canCreate && (
                            <Link href='/dashboard/inventario/movimientos/nuevo'>
                              <Button size='sm' className='bg-emerald-600 hover:bg-emerald-700'>
                                <IconPlus className='mr-1.5 h-4 w-4' /> Crear Nuevo Movimiento
                              </Button>
                            </Link>
                          )}
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredEntries.map((entry) => {
                    const isCancelled = entry.docstatus === 2;
                    const isDraft = (entry.docstatus ?? 0) === 0;
                    const isSubmitted = entry.docstatus === 1;
                    const docBadge = getDocStatusBadge(entry.docstatus);
                    const hasResponsables = Boolean(
                      entry.alistador_name || entry.revisor_name || entry.vendedor_name
                    );
                    const hasPacking = Boolean(
                      entry.canastilla_no ||
                        entry.canastillas_qty ||
                        entry.bolsas_qty ||
                        entry.cajas_qty
                    );

                    return (
                      <TableRow
                        key={entry.name}
                        className={`hover:bg-muted/30 ${isCancelled ? 'opacity-60' : ''}`}
                      >
                        {/* Movimiento + Fecha */}
                        <TableCell className='px-3 py-2.5 whitespace-nowrap'>
                          <Link
                            href={`/dashboard/inventario/movimientos/detalle/${encodeURIComponent(entry.name)}`}
                            className='block font-mono text-xs font-semibold text-foreground hover:text-emerald-700 hover:underline'
                          >
                            {entry.name}
                          </Link>
                          <span className='text-[11px] text-muted-foreground'>
                            {entry.posting_date || '-'}
                          </span>
                        </TableCell>

                        {/* Tipo + Módulo */}
                        <TableCell className='px-3 py-2.5'>
                          <div className='max-w-[200px]'>
                            <div className='truncate text-xs font-semibold text-foreground'>
                              {translateStockEntryType(entry.stock_entry_type || entry.purpose)}
                            </div>
                            {entry.module_name ? (
                              <div className='truncate text-[11px] font-medium text-blue-700'>
                                {entry.module_name}
                              </div>
                            ) : (
                              <div className='text-[11px] text-muted-foreground'>General</div>
                            )}
                          </div>
                        </TableCell>

                        {/* Flujo Proceso 3 */}
                        <TableCell className='px-3 py-2.5 whitespace-nowrap'>
                          {entry.workflow_state ? (
                            <Badge
                              variant='outline'
                              className={`h-5 px-2 text-[11px] ${getWorkflowBadgeClass(entry.workflow_state)}`}
                            >
                              {t(
                                `inventory:movements.workflow_states.${entry.workflow_state}`,
                                entry.workflow_state
                              )}
                            </Badge>
                          ) : (
                            <span className='text-[11px] italic text-muted-foreground'>
                              Sin orquestar
                            </span>
                          )}
                        </TableCell>

                        {/* Responsables compactos */}
                        <TableCell className='px-3 py-2.5'>
                          {hasResponsables ? (
                            <div className='max-w-[175px] space-y-0.5 text-[11px] leading-tight'>
                              {entry.alistador_name && (
                                <div className='truncate'>
                                  <span className='font-semibold text-muted-foreground'>A:</span>{' '}
                                  {entry.alistador_name}
                                </div>
                              )}
                              {entry.revisor_name && (
                                <div className='truncate'>
                                  <span className='font-semibold text-muted-foreground'>R:</span>{' '}
                                  {entry.revisor_name}
                                </div>
                              )}
                              {entry.vendedor_name && (
                                <div className='truncate'>
                                  <span className='font-semibold text-muted-foreground'>V:</span>{' '}
                                  {entry.vendedor_name}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className='text-xs text-muted-foreground'>-</span>
                          )}
                        </TableCell>

                        {/* Canastilla + Empaque */}
                        <TableCell className='px-3 py-2.5 whitespace-nowrap'>
                          {hasPacking ? (
                            <div className='space-y-0.5 font-mono text-[11px]'>
                              {entry.canastilla_no && (
                                <div className='font-semibold text-foreground'>
                                  Can. {entry.canastilla_no}
                                </div>
                              )}
                              {(entry.canastillas_qty || entry.bolsas_qty || entry.cajas_qty) && (
                                <div className='text-muted-foreground'>
                                  {[
                                    entry.canastillas_qty ? `C:${entry.canastillas_qty}` : '',
                                    entry.bolsas_qty ? `B:${entry.bolsas_qty}` : '',
                                    entry.cajas_qty ? `J:${entry.cajas_qty}` : '',
                                  ]
                                    .filter(Boolean)
                                    .join(' ')}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className='text-xs text-muted-foreground'>-</span>
                          )}
                        </TableCell>

                        {/* Estado ERP */}
                        <TableCell className='px-3 py-2.5 whitespace-nowrap'>
                          <Badge variant='outline' className={`h-5 px-2 text-[11px] ${docBadge.cls}`}>
                            {docBadge.label}
                          </Badge>
                        </TableCell>

                        {/* Acciones siempre visibles */}
                        <TableCell className='px-3 py-2.5 text-right whitespace-nowrap'>
                          <div className='flex items-center justify-end gap-1.5'>
                            <Link
                              href={`/dashboard/inventario/movimientos/detalle/${encodeURIComponent(entry.name)}`}
                            >
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-7 gap-1 rounded-md px-2.5 text-xs'
                              >
                                <IconEye className='h-3.5 w-3.5' />
                                {t('common:view')}
                              </Button>
                            </Link>

                            {canCancel && isSubmitted && (
                              <Button
                                variant='destructive'
                                size='sm'
                                className='h-7 gap-1 rounded-md px-2.5 text-xs'
                                onClick={() => {
                                  setCancelTarget(entry);
                                  setCancelPreset(MOV_CANCEL_PRESET_REASONS[0]);
                                  setCancelDetails('');
                                  setCancelConfirmId('');
                                  setCancelModalError(null);
                                }}
                                title='Anular movimiento enviado'
                              >
                                <IconBan className='h-3.5 w-3.5' />
                                Anular
                              </Button>
                            )}

                            {canDeleteDraft && isDraft && (
                              <Button
                                variant='destructive'
                                size='sm'
                                className='h-7 gap-1 rounded-md px-2.5 text-xs'
                                onClick={() => setDeleteTarget(entry)}
                                title='Eliminar borrador de movimiento'
                              >
                                <IconTrash className='h-3.5 w-3.5' />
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

      {/* Modal Anulación de Movimiento */}
      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Anular Movimiento de Inventario
            </DialogTitle>
            <DialogDescription>
              Esta acción revertirá el movimiento (<strong>docstatus = 2</strong>) en el sistema bajo
              auditoría del rol <strong>{activeRole?.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          {cancelTarget && (
            <div className='space-y-4 py-1'>
              <div className='space-y-1.5'>
                <Label htmlFor='mov-cancel-preset'>Motivo principal de anulación *</Label>
                <select
                  id='mov-cancel-preset'
                  className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                  value={cancelPreset}
                  onChange={(e) => setCancelPreset(e.target.value)}
                >
                  {MOV_CANCEL_PRESET_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='mov-cancel-details'>
                  Observación / detalle{' '}
                  {cancelPreset === 'Otro motivo' ? '(obligatorio)' : '(opcional)'}
                </Label>
                <Input
                  id='mov-cancel-details'
                  placeholder='Ej: Módulo solicitó ajustar cantidades antes del despacho...'
                  value={cancelDetails}
                  onChange={(e) => setCancelDetails(e.target.value)}
                />
              </div>

              <div className='space-y-1.5'>
                <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                  Para confirmar, escribe exactamente el ID del movimiento:{' '}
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
            <DialogTitle className='text-red-700'>Eliminar Borrador de Movimiento</DialogTitle>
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
        title='Exportar Despachos y Traslados (Excel)'
        partyLabel='Punto de Venta / Módulo'
        partyPlaceholder='Ej: M01, Sucursales, Marina...'
        statusOptions={[
          { value: 'ALISTADO', label: 'Alistado' },
          { value: 'REVISADO', label: 'Revisado' },
          { value: 'DESPACHADO', label: 'Despachado' },
          { value: 'RECIBIDO', label: 'Recibido' },
          { value: 'Cancelled', label: 'Anulado' },
        ]}
        onExport={handleExportExcel}
      />
    </div>
  );
}
