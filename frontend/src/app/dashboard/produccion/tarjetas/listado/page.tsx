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
  IconDownload,
  IconEdit,
  IconEye,
  IconLayoutKanban,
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
import { JobCard } from '@/features/produccion/types/production.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import PageContainer from '@/components/layout/page-container';
import { downloadCsv } from '@/lib/export-csv';

const JC_CANCEL_PRESET_REASONS = [
  'Error en estación de trabajo o tiempos registrados',
  'Cantidad completada o merma reportada incorrectamente',
  'Orden de fabricación asociada fue cancelada',
  'Tarjeta de trabajo duplicada',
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

function getJobCardBadgeClass(status?: string, docstatus?: number): string {
  if (docstatus === 2 || status === 'Cancelled') {
    return 'bg-red-100 text-red-800 border-red-300';
  }
  if (status === 'Completed' || docstatus === 1) {
    return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  }
  if (status === 'Work In Progress') {
    return 'bg-blue-100 text-blue-800 border-blue-300';
  }
  return 'bg-amber-100 text-amber-900 border-amber-300';
}

export default function TarjetasListadoPage() {
  const { t } = useTranslation(['production', 'common']);
  const { translateStatus } = useStatusTranslation();
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/produccion/tarjetas/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canCancel = Boolean(hasLeadership && (routePerm?.canDelete || routePerm?.canEdit));
  const canDeleteDraft = Boolean(hasLeadership && routePerm?.canDelete);

  const [jobCards, setJobCards] = useState<JobCard[]>([]);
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
  const [submitTarget, setSubmitTarget] = useState<JobCard | null>(null);
  const [submittingDraft, setSubmittingDraft] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<JobCard | null>(null);
  const [cancelPreset, setCancelPreset] = useState(JC_CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<JobCard | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadJobCards = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getJobCards({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });

      if (response.success && response.data) {
        setJobCards(response.data.data || []);
        setTotal(response.data.total || 0);
      } else if (Array.isArray(response)) {
        setJobCards(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setJobCards(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobCards(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredJobCards = useMemo(() => {
    return jobCards.filter((jc) => {
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'Cancelled' && jc.docstatus !== 2 && jc.status !== 'Cancelled') {
          return false;
        }
        if (statusFilter !== 'Cancelled' && jc.status !== statusFilter) return false;
      }
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        jc.name?.toLowerCase().includes(q) ||
        jc.work_order?.toLowerCase().includes(q) ||
        jc.operation?.toLowerCase().includes(q) ||
        jc.workstation?.toLowerCase().includes(q)
      );
    });
  }, [jobCards, searchQuery, statusFilter]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadJobCards(newPage);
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
      await productionManagementService.submitJobCard(submitTarget.name);
      setSuccessMsg(`Tarjeta de trabajo ${submitTarget.name} completada y enviada en el sistema.`);
      setSubmitTarget(null);
      await loadJobCards(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo enviar la tarjeta de trabajo.');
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
      await productionManagementService.cancelJobCard(
        cancelTarget.name,
        effectiveCancelReason.trim()
      );
      setSuccessMsg(
        `Tarjeta ${cancelTarget.name} anulada correctamente. Motivo registrado: "${effectiveCancelReason.trim()}".`
      );
      setCancelTarget(null);
      await loadJobCards(currentPage);
    } catch (err: any) {
      setCancelModalError(err?.message || 'No se pudo anular la tarjeta de trabajo.');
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
      await productionManagementService.deleteJobCard(deleteTarget.name);
      setSuccessMsg(`Borrador ${deleteTarget.name} eliminado correctamente.`);
      setDeleteTarget(null);
      await loadJobCards(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo eliminar el borrador.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  const handleExportCsv = () => {
    downloadCsv(
      'tarjetas-trabajo-produccion',
      ['ID Tarjeta', 'Orden de Fabricación', 'Operación', 'Estación', 'Completado', 'Estado'],
      filteredJobCards.map((jc) => [
        jc.name,
        jc.work_order || '',
        jc.operation || '',
        jc.workstation || '',
        jc.total_completed_qty ?? 0,
        jc.docstatus === 2 ? 'Anulada' : translateStatus(jc.status || ''),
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
                <IconLayoutKanban className='h-4 w-4' />
              </span>
              <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
                Tarjetas de Trabajo (Job Cards)
              </h1>
            </div>
          </div>

          <div className='flex shrink-0 flex-wrap items-center gap-2'>
            <Button onClick={handleExportCsv} variant='outline' size='sm' className='h-9 gap-1.5' disabled={filteredJobCards.length === 0}>
              <IconDownload className='h-4 w-4' /> Exportar Excel
            </Button>
            <Button onClick={() => loadJobCards(currentPage)} variant='outline' size='sm' className='h-9 gap-1.5'>
              <IconRefresh className='h-4 w-4' /> {t('common:refresh')}
            </Button>
            {canCreate && (
              <Link href='/dashboard/produccion/tarjetas/nueva'>
                <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'>
                  <IconPlus className='h-4 w-4' /> Nueva Tarjeta
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* KPIs Ejecutivos */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
              Total Tarjetas
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{total}</div>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-700'>
              Abiertas / En Proceso
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-800'>
              {jobCards.filter((j) => j.docstatus !== 2 && (j.status === 'Open' || j.status === 'Work In Progress')).length}
            </div>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
              Completadas
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-800'>
              {jobCards.filter((j) => j.docstatus !== 2 && j.status === 'Completed').length}
            </div>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-rose-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-red-700'>
              Anuladas
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-red-700'>
              {jobCards.filter((j) => j.docstatus === 2 || j.status === 'Cancelled').length}
            </div>
          </div>
        </div>

        {/* Búsqueda y filtros */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadJobCards(1);
          }}
          className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card'
        >
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
              <div className='relative min-w-0 flex-1 sm:max-w-sm'>
                <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                <Input
                  type='search'
                  placeholder='Buscar por ID, Work Order, operación o estación...'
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
                  <option value='Open'>Abierta</option>
                  <option value='Work In Progress'>En Proceso</option>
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
              <TableHeader className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                <TableRow className='bg-muted/35'>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground w-[170px]'>ID Tarjeta</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Orden de Fabricación</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Operación / Estación</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right'>Avance</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Estado</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredJobCards.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className='py-8 text-center text-sm text-muted-foreground'>
                      No hay tarjetas de trabajo con ese filtro en esta página.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredJobCards.map((jc) => {
                    const isCancelled = jc.docstatus === 2 || jc.status === 'Cancelled';
                    const isDraft = jc.docstatus === 0;
                    const isSubmitted = jc.docstatus === 1;

                    return (
                      <TableRow key={jc.name} className={isCancelled ? 'opacity-60' : 'hover:bg-emerald-50/30'}>
                        <TableCell className='font-mono text-xs font-semibold'>{jc.name}</TableCell>
                        <TableCell className='font-mono text-xs'>
                          {jc.work_order ? (
                            <Link
                              href={`/dashboard/produccion/ordenes/detalle/${encodeURIComponent(jc.work_order)}`}
                              className='text-primary underline-offset-2 hover:underline'
                            >
                              {jc.work_order}
                            </Link>
                          ) : (
                            '-'
                          )}
                        </TableCell>
                        <TableCell>
                          <div className='font-medium'>{jc.operation || '-'}</div>
                          {jc.workstation && (
                            <div className='text-xs text-muted-foreground'>{jc.workstation}</div>
                          )}
                        </TableCell>
                        <TableCell className='text-right text-xs font-medium'>
                          {formatNumber(jc.total_completed_qty || 0)} /{' '}
                          {formatNumber(jc.for_quantity || 0)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant='outline'
                            className={getJobCardBadgeClass(jc.status, jc.docstatus)}
                          >
                            {isCancelled ? 'Anulada' : translateStatus(jc.status || 'Open')}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-right'>
                          <div className='inline-flex items-center justify-end gap-1.5'>
                            <Link
                              href={`/dashboard/produccion/tarjetas/detalle/${encodeURIComponent(jc.name)}`}
                            >
                              <Button variant='outline' size='sm' className='h-7 border-emerald-950/15 bg-white px-2.5 text-xs hover:bg-emerald-50/70'>
                                <IconEye className='mr-1 h-3.5 w-3.5' />
                                Ver
                              </Button>
                            </Link>

                            {canEdit && isDraft && (
                              <>
                                <Link
                                  href={`/dashboard/produccion/tarjetas/actualizar/${encodeURIComponent(jc.name)}`}
                                >
                                  <Button variant='outline' size='sm' className='h-7 border-emerald-950/15 bg-white px-2.5 text-xs hover:bg-emerald-50/70'>
                                    <IconEdit className='mr-1 h-3.5 w-3.5' />
                                    Editar
                                  </Button>
                                </Link>
                                <Button
                                  size='sm'
                                  className='h-7 bg-emerald-700 px-2.5 text-xs text-white hover:bg-emerald-800'
                                  onClick={() => setSubmitTarget(jc)}
                                >
                                  <IconCheck className='mr-1 h-3.5 w-3.5' />
                                  Enviar
                                </Button>
                              </>
                            )}

                            {canCancel && isSubmitted && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-7 border-red-200 bg-white px-2.5 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => {
                                  setCancelTarget(jc);
                                  setCancelPreset(JC_CANCEL_PRESET_REASONS[0]);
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
                                className='h-7 border-red-200 bg-white px-2.5 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => setDeleteTarget(jc)}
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

      {/* Modal Enviar Tarjeta */}
      <Dialog open={Boolean(submitTarget)} onOpenChange={(open) => !open && setSubmitTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-emerald-700'>
              <IconCheck className='h-5 w-5' />
              Enviar Tarjeta de Trabajo
            </DialogTitle>
            <DialogDescription>
              Al enviar la tarjeta <strong>{submitTarget?.name}</strong> ({submitTarget?.operation}),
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
              {submittingDraft ? 'Enviando...' : 'Confirmar Envío'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Anular Tarjeta */}
      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Anular Tarjeta de Trabajo
            </DialogTitle>
            <DialogDescription>
              Esta acción marcará la tarjeta como <strong>Anulada (docstatus = 2)</strong> bajo
              auditoría del rol <strong>{activeRole?.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          {cancelTarget && (
            <div className='space-y-4 py-1'>
              <div className='space-y-1.5'>
                <Label htmlFor='jc-cancel-preset'>Motivo principal de anulación *</Label>
                <select
                  id='jc-cancel-preset'
                  className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                  value={cancelPreset}
                  onChange={(e) => setCancelPreset(e.target.value)}
                >
                  {JC_CANCEL_PRESET_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='jc-cancel-details'>
                  Observación / detalle{' '}
                  {cancelPreset === 'Otro motivo' ? '(obligatorio)' : '(opcional)'}
                </Label>
                <Input
                  id='jc-cancel-details'
                  placeholder='Ej: Se corrige tiempo de horneado en nueva tarjeta...'
                  value={cancelDetails}
                  onChange={(e) => setCancelDetails(e.target.value)}
                />
              </div>

              <div className='space-y-1.5'>
                <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                  Para confirmar, escribe exactamente el ID de la tarjeta:{' '}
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
            <DialogTitle className='text-red-700'>Eliminar Borrador de Tarjeta</DialogTitle>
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
