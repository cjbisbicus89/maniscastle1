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
import { formatNumber } from '@/lib/utils';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { BOM } from '@/features/produccion/types/production.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import PageContainer from '@/components/layout/page-container';
import { downloadCsv } from '@/lib/export-csv';

const BOM_CANCEL_PRESET_REASONS = [
  'Actualización de fórmula o proporciones de ingredientes',
  'Cambio de porcentaje de merma esperada',
  'Receta duplicada o reemplazada por nueva versión',
  'Producto descontinuado temporalmente',
  'Error en códigos de materia prima o UOM',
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

function getBomStatusBadgeClass(bom: BOM): string {
  if (bom.docstatus === 2 || bom.status === 'Cancelled') {
    return 'bg-red-100 text-red-800 border-red-300';
  }
  if (bom.docstatus === 0 || bom.status === 'Draft') {
    return 'bg-slate-100 text-slate-700 border-slate-300';
  }
  return 'bg-emerald-100 text-emerald-800 border-emerald-300';
}

export default function RecetasListadoPage() {
  const { t } = useTranslation(['production', 'common']);
  const { translateStatus } = useStatusTranslation();
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/produccion/recetas/listado');
  const workOrderPerm = getPermissionForPath('/dashboard/produccion/ordenes/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canCancel = Boolean(hasLeadership && (routePerm?.canDelete || routePerm?.canEdit));
  const canDeleteDraft = Boolean(hasLeadership && routePerm?.canDelete);
  const canCreateWorkOrder = Boolean(workOrderPerm?.canCreate || workOrderPerm?.canView);

  const [boms, setBoms] = useState<BOM[]>([]);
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

  // Modal Aprobar / Enviar BOM
  const [submitTarget, setSubmitTarget] = useState<BOM | null>(null);
  const [submittingDraft, setSubmittingDraft] = useState(false);

  // Modal Anular BOM
  const [cancelTarget, setCancelTarget] = useState<BOM | null>(null);
  const [cancelPreset, setCancelPreset] = useState(BOM_CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  // Modal Eliminar Borrador
  const [deleteTarget, setDeleteTarget] = useState<BOM | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadBOMs = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getBOMs({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });

      if (response.success && response.data) {
        setBoms(response.data.data || []);
        setTotal(response.data.total || 0);
      } else if (Array.isArray(response)) {
        setBoms(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setBoms(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBOMs(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredBoms = useMemo(() => {
    return boms.filter((bom) => {
      const isCancelled = bom.docstatus === 2 || bom.status === 'Cancelled';
      const isDraft = bom.docstatus === 0 || bom.status === 'Draft';
      const isSubmitted = !isCancelled && !isDraft;

      if (statusFilter === 'Submitted' && !isSubmitted) return false;
      if (statusFilter === 'Draft' && !isDraft) return false;
      if (statusFilter === 'Cancelled' && !isCancelled) return false;

      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        bom.name?.toLowerCase().includes(q) ||
        bom.item?.toLowerCase().includes(q) ||
        bom.item_name?.toLowerCase().includes(q)
      );
    });
  }, [boms, searchQuery, statusFilter]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadBOMs(newPage);
  };

  const openCancelModal = (bom: BOM) => {
    setCancelTarget(bom);
    setCancelPreset(BOM_CANCEL_PRESET_REASONS[0]);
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
      await productionManagementService.submitBOM(submitTarget.name);
      setSuccessMsg(
        `Receta ${submitTarget.name} aprobada y activa en el sistema. Ya puedes crear Órdenes de Fabricación con esta fórmula.`
      );
      setSubmitTarget(null);
      await loadBOMs(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo aprobar la receta en el sistema.');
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
      await productionManagementService.cancelBOM(cancelTarget.name, effectiveCancelReason.trim());
      setSuccessMsg(
        `Receta ${cancelTarget.name} anulada correctamente. Motivo registrado: "${effectiveCancelReason.trim()}".`
      );
      setCancelTarget(null);
      await loadBOMs(currentPage);
    } catch (err: any) {
      setCancelModalError(err?.message || 'No se pudo anular la receta en el sistema.');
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
      await productionManagementService.deleteBOM(deleteTarget.name);
      setSuccessMsg(`Borrador de receta ${deleteTarget.name} eliminado correctamente.`);
      setDeleteTarget(null);
      await loadBOMs(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo eliminar el borrador de receta.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  const handleExportCsv = () => {
    downloadCsv(
      'recetas-bom-produccion',
      ['ID Receta (BOM)', 'Código Producto', 'Producto Terminado', 'Cantidad Base', 'Estado'],
      filteredBoms.map((b) => [
        b.name,
        b.item || '',
        b.item_name || b.item || '',
        b.quantity ? `${b.quantity} ${b.uom || ''}`.trim() : '',
        b.docstatus === 2 ? 'Anulada' : b.docstatus === 0 ? 'Borrador' : translateStatus(b.status || 'Active'),
      ]),
    );
  };

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4'>
        {/* Cabecera ejecutiva blanca */}
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
          <div className='min-w-0'>
            <div className='flex flex-wrap items-center gap-2'>
              <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                <IconFileText className='h-4 w-4' />
              </span>
              <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
                Recetas de Producción (BOM)
              </h1>
            </div>
          </div>

          <div className='flex shrink-0 flex-wrap items-center gap-2'>
            <Button onClick={handleExportCsv} variant='outline' size='sm' className='h-9 gap-1.5' disabled={filteredBoms.length === 0}>
              <IconDownload className='h-4 w-4' /> Exportar Excel
            </Button>
            <Button onClick={() => loadBOMs(currentPage)} variant='outline' size='sm' className='h-9 gap-1.5'>
              <IconRefresh className='h-4 w-4' /> {t('common:refresh')}
            </Button>
            {canCreate && (
              <Link href='/dashboard/produccion/recetas/nueva'>
                <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'>
                  <IconPlus className='h-4 w-4' /> Nueva Receta
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* KPIs Ejecutivos */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
              Total Recetas
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{total}</div>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
              Activas / Aprobadas
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-800'>
              {boms.filter((b) => b.docstatus === 1 && b.status !== 'Cancelled').length}
            </div>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-slate-600'>
              Borradores
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-slate-800'>
              {boms.filter((b) => b.docstatus === 0 || b.status === 'Draft').length}
            </div>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-rose-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-red-700'>
              Anuladas
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-red-700'>
              {boms.filter((b) => b.docstatus === 2 || b.status === 'Cancelled').length}
            </div>
          </div>
        </div>

        {/* Búsqueda y filtros */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadBOMs(1);
          }}
          className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card'
        >
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
              <div className='relative min-w-0 flex-1 sm:max-w-sm'>
                <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                <Input
                  type='search'
                  placeholder='Buscar por ID de BOM o producto terminado...'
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
                  <option value='Submitted'>Aprobada / Activa</option>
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
        <div className='py-8 text-center text-sm text-muted-foreground'>{t('common:loading')}</div>
      ) : (
        <>
          <div className='overflow-x-auto rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
            <Table>
              <TableHeader>
                <TableRow className='bg-muted/35'>
                  <TableHead className='w-[215px] text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                    ID Receta (BOM)
                  </TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                    Producto Terminado
                  </TableHead>
                  <TableHead className='w-[145px] pr-6 text-right text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                    Cantidad Base
                  </TableHead>
                  <TableHead className='w-[130px] text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                    Estado
                  </TableHead>
                  <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                    Acciones
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBoms.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className='py-8 text-center text-sm text-muted-foreground'>
                      No hay recetas (BOM) con ese filtro en esta página.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredBoms.map((bom) => {
                    const isCancelled = bom.docstatus === 2 || bom.status === 'Cancelled';
                    const isDraft = bom.docstatus === 0 || bom.status === 'Draft';
                    const isSubmitted = !isCancelled && !isDraft;

                    return (
                      <TableRow
                        key={bom.name}
                        className={isCancelled ? 'opacity-60' : 'hover:bg-emerald-50/30'}
                      >
                        <TableCell className='font-mono text-xs font-semibold text-foreground'>
                          <div className='inline-flex flex-nowrap items-center gap-1.5 whitespace-nowrap'>
                            <span>{bom.name}</span>
                            {Boolean(bom.is_default) && (
                              <Badge
                                variant='outline'
                                className='border-emerald-200 bg-emerald-50 text-[10px] font-semibold text-emerald-800'
                              >
                                Principal
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className='text-xs font-semibold text-foreground'>
                            {bom.item_name || bom.item}
                          </div>
                          {bom.item && bom.item_name && (
                            <div className='font-mono text-[11px] text-muted-foreground'>
                              {bom.item}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className='pr-6 text-right text-xs font-semibold whitespace-nowrap'>
                          {bom.quantity ? `${formatNumber(bom.quantity)} ${bom.uom || ''}` : '—'}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          <Badge variant='outline' className={`text-[11px] ${getBomStatusBadgeClass(bom)}`}>
                            {isCancelled
                              ? 'Anulada'
                              : isDraft
                                ? 'Borrador'
                                : translateStatus(bom.status || 'Active')}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-right whitespace-nowrap'>
                          <div className='inline-flex items-center justify-end gap-1.5'>
                            <Link
                              href={`/dashboard/produccion/recetas/detalle/${encodeURIComponent(bom.name)}`}
                            >
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-7 border-emerald-950/15 bg-white px-2.5 text-xs hover:bg-emerald-50/70'
                              >
                                <IconEye className='mr-1 h-3.5 w-3.5' />
                                Ver
                              </Button>
                            </Link>

                            {canEdit && isDraft && (
                              <>
                                <Link
                                  href={`/dashboard/produccion/recetas/actualizar/${encodeURIComponent(bom.name)}`}
                                >
                                  <Button
                                    variant='outline'
                                    size='sm'
                                    className='h-7 border-emerald-950/15 bg-white px-2.5 text-xs hover:bg-emerald-50/70'
                                  >
                                    <IconEdit className='mr-1 h-3.5 w-3.5' />
                                    Editar
                                  </Button>
                                </Link>
                                <Button
                                  size='sm'
                                  className='h-7 bg-emerald-700 px-2.5 text-xs text-white hover:bg-emerald-800'
                                  onClick={() => setSubmitTarget(bom)}
                                  title='Aprobar y activar receta en el sistema'
                                >
                                  <IconCheck className='mr-1 h-3.5 w-3.5' />
                                  Aprobar
                                </Button>
                              </>
                            )}

                            {isSubmitted && canCreateWorkOrder && (
                              <Link
                                href={`/dashboard/produccion/ordenes/nueva?from_bom=${encodeURIComponent(bom.name)}`}
                              >
                                <Button
                                  variant='outline'
                                  size='sm'
                                  className='h-7 border-blue-200 bg-white px-2.5 text-xs text-blue-700 hover:bg-blue-50'
                                  title='Crear Orden de Fabricación usando esta receta'
                                >
                                  <IconClipboardList className='mr-1 h-3.5 w-3.5' />
                                  Crear Orden
                                </Button>
                              </Link>
                            )}

                            {canCancel && isSubmitted && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-7 border-red-200 bg-white px-2.5 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => openCancelModal(bom)}
                                title='Anular receta (requiere jefatura, motivo y confirmación)'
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
                                onClick={() => setDeleteTarget(bom)}
                                title='Eliminar borrador de receta'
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

      {/* Modal Aprobar Receta */}
      <Dialog open={Boolean(submitTarget)} onOpenChange={(open) => !open && setSubmitTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-emerald-700'>
              <IconCheck className='h-5 w-5' />
              Aprobar Receta (BOM)
            </DialogTitle>
            <DialogDescription>
              Al aprobar la receta <strong>{submitTarget?.name}</strong> (producto{' '}
              <strong>{submitTarget?.item_name || submitTarget?.item}</strong>), quedará activa en
              el sistema (<code>docstatus = 1</code>) para generar Órdenes de Fabricación.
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
              {submittingDraft ? 'Aprobando...' : 'Confirmar Aprobación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Profesional de Anulación de Receta */}
      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Anular Receta (BOM)
            </DialogTitle>
            <DialogDescription>
              Esta acción marcará la receta como <strong>Anulada (docstatus = 2)</strong> en el sistema
              y quedará auditada bajo el rol <strong>{activeRole?.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          {cancelTarget && (
            <div className='space-y-4 py-1'>
              <div className='grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-3 text-xs'>
                <div>
                  <span className='text-muted-foreground'>Receta:</span>
                  <p className='font-mono font-bold'>{cancelTarget.name}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Producto:</span>
                  <p className='font-semibold'>{cancelTarget.item_name || cancelTarget.item}</p>
                </div>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='bom-cancel-preset'>Motivo principal de anulación *</Label>
                <select
                  id='bom-cancel-preset'
                  className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                  value={cancelPreset}
                  onChange={(e) => setCancelPreset(e.target.value)}
                >
                  {BOM_CANCEL_PRESET_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='bom-cancel-details'>
                  Observación / detalle{' '}
                  {cancelPreset === 'Otro motivo' ? '(obligatorio)' : '(opcional)'}
                </Label>
                <Input
                  id='bom-cancel-details'
                  placeholder='Ej: Se emite versión v2 con nuevo empaque de 250g...'
                  value={cancelDetails}
                  onChange={(e) => setCancelDetails(e.target.value)}
                />
              </div>

              <div className='space-y-1.5'>
                <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                  Para confirmar, escribe exactamente el ID de la receta:{' '}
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
            <DialogTitle className='text-red-700'>Eliminar Borrador de Receta</DialogTitle>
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
