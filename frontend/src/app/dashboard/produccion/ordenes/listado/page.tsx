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
  IconClipboardList,
  IconDownload,
  IconEdit,
  IconEye,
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
import { FormattedTableCell } from '@/components/ui/formatted-table-cell';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { formatNumber } from '@/lib/utils';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { WorkOrder } from '@/features/produccion/types/production.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import PageContainer from '@/components/layout/page-container';
import { downloadCsv } from '@/lib/export-csv';

const WO_CANCEL_PRESET_REASONS = [
  'Cambio en la programación de planta',
  'Falta de materia prima disponible en bodega',
  'Error en receta (BOM) o cantidad planificada',
  'Orden de fabricación duplicada',
  'Mantenimiento no programado en estación de trabajo',
  'Otro motivo',
];

function isLeadershipRole(role?: { code: string; name: string } | null): boolean {
  if (!role) return false;
  const code = (role.code || '').toUpperCase();
  const name = (role.name || '').toLowerCase();
  return (
    code === 'ADMIN' ||
    code === 'PRODUCCION' ||
    code.includes('SUPERVISOR') ||
    code.includes('JEFE') ||
    name.includes('administrador') ||
    name.includes('jefe') ||
    name.includes('supervisor')
  );
}

function getWorkOrderBadgeClass(status?: string, docstatus?: number): string {
  if (docstatus === 2 || status === 'Cancelled') {
    return 'bg-red-100 text-red-800 border-red-300';
  }
  if (docstatus === 0 || status === 'Draft') {
    return 'bg-slate-100 text-slate-700 border-slate-300';
  }
  if (status === 'Completed') {
    return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  }
  if (status === 'In Progress') {
    return 'bg-blue-100 text-blue-800 border-blue-300';
  }
  if (status === 'Not Started') {
    return 'bg-amber-100 text-amber-900 border-amber-300';
  }
  if (status === 'Stopped') {
    return 'bg-rose-100 text-rose-800 border-rose-300';
  }
  return 'bg-muted text-foreground';
}

export default function OrdenesListadoPage() {
  const { t } = useTranslation(['production', 'common']);
  const { translateStatus } = useStatusTranslation();
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/produccion/ordenes/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canCancel = Boolean(hasLeadership && (routePerm?.canDelete || routePerm?.canEdit));
  const canDeleteDraft = Boolean(hasLeadership && routePerm?.canDelete);

  const [orders, setOrders] = useState<WorkOrder[]>([]);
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

  // Modal Liberar / Enviar Orden (Submit)
  const [submitTarget, setSubmitTarget] = useState<WorkOrder | null>(null);
  const [submittingDraft, setSubmittingDraft] = useState(false);

  // Modal Anular Orden
  const [cancelTarget, setCancelTarget] = useState<WorkOrder | null>(null);
  const [cancelPreset, setCancelPreset] = useState(WO_CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  // Modal Eliminar Borrador
  const [deleteTarget, setDeleteTarget] = useState<WorkOrder | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadOrders = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getWorkOrders({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });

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
      setError(err instanceof Error ? err.message : 'Error al cargar órdenes de fabricación');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'Cancelled' && order.docstatus !== 2 && order.status !== 'Cancelled') {
          return false;
        }
        if (statusFilter === 'Draft' && order.docstatus !== 0 && order.status !== 'Draft') {
          return false;
        }
        if (
          statusFilter !== 'Cancelled' &&
          statusFilter !== 'Draft' &&
          order.status !== statusFilter
        ) {
          return false;
        }
      }
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        order.name?.toLowerCase().includes(q) ||
        order.item_name?.toLowerCase().includes(q) ||
        order.production_item?.toLowerCase().includes(q) ||
        order.bom_no?.toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery, statusFilter]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadOrders(newPage);
  };

  const openCancelModal = (order: WorkOrder) => {
    setCancelTarget(order);
    setCancelPreset(WO_CANCEL_PRESET_REASONS[0]);
    setCancelDetails('');
    setCancelConfirmId('');
    setCancelModalError(null);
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
      await productionManagementService.submitWorkOrder(submitTarget.name);
      setSuccessMsg(
        `Orden de fabricación ${submitTarget.name} liberada a planta. Ya puedes transferir Materia Prima (Paso 4).`
      );
      setSubmitTarget(null);
      await loadOrders(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo liberar la orden de fabricación en el sistema.');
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
      await productionManagementService.cancelWorkOrder(
        cancelTarget.name,
        effectiveCancelReason.trim()
      );
      setSuccessMsg(
        `Orden de fabricación ${cancelTarget.name} anulada correctamente. Motivo registrado: "${effectiveCancelReason.trim()}".`
      );
      setCancelTarget(null);
      await loadOrders(currentPage);
    } catch (err: any) {
      setCancelModalError(
        err?.message || 'No se pudo anular la orden de fabricación en el sistema.'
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
      await productionManagementService.deleteWorkOrder(deleteTarget.name);
      setSuccessMsg(`Borrador de orden ${deleteTarget.name} eliminado correctamente.`);
      setDeleteTarget(null);
      await loadOrders(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo eliminar el borrador de orden.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  const woStats = useMemo(() => {
    let inProgress = 0;
    let completed = 0;
    let totalMeta = 0;
    for (const o of filteredOrders) {
      if (o.status === 'In Process' || o.status === 'In Progress') inProgress++;
      if (o.status === 'Completed') completed++;
      if (o.docstatus !== 2) totalMeta += Number(o.qty || 0);
    }
    return { inProgress, completed, totalMeta };
  }, [filteredOrders]);

  const handleExportCsv = () => {
    downloadCsv(
      'ordenes-fabricacion',
      ['ID Orden', 'Producto', 'Receta BOM', 'Meta', 'Producido', 'Merma', 'Inicio Planificado', 'Estado'],
      filteredOrders.map((o) => [
        o.name,
        o.item_name || o.production_item || '',
        o.bom_no || '',
        o.qty ?? 0,
        o.produced_qty ?? 0,
        o.process_loss_qty ?? 0,
        o.planned_start_date?.slice(0, 10) || '',
        o.docstatus === 2 ? 'Anulada' : translateStatus(o.status || ''),
      ]),
    );
  };

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4'>
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
          <div className='min-w-0'>
            <div className='flex flex-wrap items-center gap-2'>
              <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                <IconClipboardList className='h-4 w-4' />
              </span>
              <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
                Órdenes de Fabricación
              </h1>
            </div>
          </div>

          <div className='flex shrink-0 flex-wrap items-center gap-2'>
            <Button onClick={handleExportCsv} variant='outline' size='sm' className='h-9 gap-1.5' disabled={filteredOrders.length === 0}>
              <IconDownload className='h-4 w-4' /> Exportar Excel
            </Button>
            <Button onClick={() => loadOrders(currentPage)} variant='outline' size='sm' className='h-9 gap-1.5'>
              <IconRefresh className='h-4 w-4' /> Actualizar
            </Button>
            {canCreate && (
              <Link href='/dashboard/produccion/ordenes/nueva'>
                <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'>
                  <IconPlus className='h-4 w-4' /> Nueva Orden
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* 4 KPIs ejecutivos */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Total Órdenes</p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{total}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-blue-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-blue-800/80'>En Progreso</p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-blue-700'>{woStats.inProgress}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-800/80'>Completadas</p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>{woStats.completed}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-800/80'>Meta en Página</p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>{formatNumber(woStats.totalMeta)}</p>
          </div>
        </div>

        {/* Búsqueda y filtros desplegables */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadOrders(1);
          }}
          className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card'
        >
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
              <div className='relative min-w-0 flex-1 sm:max-w-sm'>
                <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                <Input
                  type='search'
                  placeholder='Buscar por ID, producto o receta BOM...'
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className='h-9 bg-white pl-9 pr-8 text-xs'
                />
                {searchQuery && (
                  <button
                    type='button'
                    onClick={() => setSearchQuery('')}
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
                  <option value='Draft'>Borrador</option>
                  <option value='Not Started'>Sin Iniciar</option>
                  <option value='In Progress'>En Progreso</option>
                  <option value='Completed'>Completada</option>
                  <option value='Stopped'>Detenida</option>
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
        <div className='py-8 text-center text-sm text-muted-foreground'>{t('common:loading')}</div>
      ) : (
        <>
          <div className='overflow-x-auto rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
            <Table>
              <TableHeader className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                <TableRow className='bg-muted/35'>
                  <TableHead className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground w-[170px]'>ID Orden</TableHead>
                  <TableHead className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Producto</TableHead>
                  <TableHead className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right'>Meta</TableHead>
                  <TableHead className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Inicio Planificado</TableHead>
                  <TableHead className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Estado</TableHead>
                  <TableHead className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right'>Avance / Merma</TableHead>
                  <TableHead className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className='py-8 text-center text-sm text-muted-foreground'>
                      No hay órdenes de fabricación con ese filtro en esta página.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredOrders.map((order) => {
                    const isCancelled = order.docstatus === 2 || order.status === 'Cancelled';
                    const isDraft = order.docstatus === 0 || order.status === 'Draft';
                    const isSubmitted = !isCancelled && !isDraft;
                    const qty = Number(order.qty || 0);
                    const produced = Number(order.produced_qty || 0);
                    const loss = Number(order.process_loss_qty || 0);
                    const pct = qty > 0 ? Math.min(100, Math.round((produced / qty) * 100)) : 0;

                    return (
                      <TableRow key={order.name} className={isCancelled ? 'opacity-60' : 'hover:bg-emerald-50/30'}>
                        <TableCell className='font-mono text-xs font-semibold'>
                          {order.name}
                        </TableCell>
                        <TableCell>
                          <div className='font-medium'>
                            {order.item_name || order.production_item}
                          </div>
                          {order.bom_no && (
                            <div className='font-mono text-[11px] text-muted-foreground'>
                              {order.bom_no}
                            </div>
                          )}
                        </TableCell>
                        <FormattedTableCell value={order.qty} decimals={0} />
                        <TableCell>{order.planned_start_date?.slice(0, 10) || '-'}</TableCell>
                        <TableCell>
                          <Badge
                            variant='outline'
                            className={getWorkOrderBadgeClass(order.status, order.docstatus)}
                          >
                            {isCancelled ? 'Anulada' : translateStatus(order.status || '')}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-right'>
                          <div className='flex flex-col items-end gap-1'>
                            <span className='text-xs font-medium'>
                              {formatNumber(produced, { maximumFractionDigits: 2, fallback: '0' })}{' '}
                              / {formatNumber(qty, { maximumFractionDigits: 2, fallback: '0' })} (
                              {pct}%)
                            </span>
                            {loss > 0 && (
                              <Badge
                                variant='outline'
                                className='border-amber-300 bg-amber-50 text-[10px] text-amber-800'
                              >
                                Merma: {formatNumber(loss)}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className='text-right'>
                          <div className='inline-flex items-center justify-end gap-1.5'>
                            <Link
                              href={`/dashboard/produccion/ordenes/detalle/${encodeURIComponent(order.name)}`}
                            >
                              <Button variant='outline' size='sm' className='h-7 border-emerald-950/15 bg-white px-2.5 text-xs hover:bg-emerald-50/70'>
                                <IconEye className='mr-1 h-3.5 w-3.5' />
                                Ver
                              </Button>
                            </Link>

                            {canEdit && isDraft && (
                              <>
                                <Link
                                  href={`/dashboard/produccion/ordenes/actualizar/${encodeURIComponent(order.name)}`}
                                >
                                  <Button variant='outline' size='sm' className='h-7 border-emerald-950/15 bg-white px-2.5 text-xs hover:bg-emerald-50/70'>
                                    <IconEdit className='mr-1 h-3.5 w-3.5' />
                                    Editar
                                  </Button>
                                </Link>
                                <Button
                                  size='sm'
                                  className='h-7 bg-emerald-700 px-2.5 text-xs text-white hover:bg-emerald-800'
                                  onClick={() => setSubmitTarget(order)}
                                  title='Liberar orden a planta (docstatus = 1)'
                                >
                                  <IconCheck className='mr-1 h-3.5 w-3.5' />
                                  Liberar
                                </Button>
                              </>
                            )}

                            {canCancel && isSubmitted && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-7 border-red-200 bg-white px-2.5 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => openCancelModal(order)}
                                title='Anular orden de fabricación (requiere motivo y confirmación)'
                              >
                                <IconBan className='mr-1 h-3.5 w-3.5' />
                                Anular
                              </Button>
                            )}

                            {canDeleteDraft && isDraft && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-7 border-red-200 bg-white px-2.5 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => setDeleteTarget(order)}
                                title='Eliminar borrador de orden'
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

      {/* Modal Liberar Orden */}
      <Dialog open={Boolean(submitTarget)} onOpenChange={(open) => !open && setSubmitTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-emerald-700'>
              <IconCheck className='h-5 w-5' />
              Liberar Orden de Fabricación
            </DialogTitle>
            <DialogDescription>
              Al liberar <strong>{submitTarget?.name}</strong> ({submitTarget?.item_name}), el sistema
              la pondrá disponible en planta (<code>docstatus = 1</code>) para ejecutar Salidas de
              Material MP (Paso 4) y Tarjetas de Trabajo (Paso 5).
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
              {submittingDraft ? 'Liberando...' : 'Confirmar Liberación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Anular Orden de Fabricación */}
      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Anular Orden de Fabricación
            </DialogTitle>
            <DialogDescription>
              Esta acción cambiará la orden a estado <strong>Anulada (docstatus = 2)</strong> en
              el sistema bajo auditoría del rol <strong>{activeRole?.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          {cancelTarget && (
            <div className='space-y-4 py-1'>
              <div className='grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-3 text-xs'>
                <div>
                  <span className='text-muted-foreground'>Orden:</span>
                  <p className='font-mono font-bold'>{cancelTarget.name}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Producto:</span>
                  <p className='font-semibold'>
                    {cancelTarget.item_name || cancelTarget.production_item}
                  </p>
                </div>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='wo-cancel-preset'>Motivo principal de anulación *</Label>
                <select
                  id='wo-cancel-preset'
                  className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                  value={cancelPreset}
                  onChange={(e) => setCancelPreset(e.target.value)}
                >
                  {WO_CANCEL_PRESET_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='wo-cancel-details'>
                  Observación / detalle{' '}
                  {cancelPreset === 'Otro motivo' ? '(obligatorio)' : '(opcional)'}
                </Label>
                <Input
                  id='wo-cancel-details'
                  placeholder='Ej: Se reprograma producción para el turno de mañana...'
                  value={cancelDetails}
                  onChange={(e) => setCancelDetails(e.target.value)}
                />
              </div>

              <div className='space-y-1.5'>
                <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                  Para confirmar, escribe exactamente el ID de la orden:{' '}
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
            <DialogTitle className='text-red-700'>Eliminar Borrador de Orden</DialogTitle>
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
      </div>
    </PageContainer>
  );
}
