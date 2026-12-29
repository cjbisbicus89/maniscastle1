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
  IconKey,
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
import productionManagementService from '@/features/produccion/services/production-management.service';
import { QualityInspectionPT } from '@/features/produccion/types/production.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import PageContainer from '@/components/layout/page-container';
import { downloadCsv } from '@/lib/export-csv';

const QIPT_CANCEL_PRESET_REASONS = [
  'Error en mediciones de crocancia, humedad o gramaje',
  'Lote de producto terminado asignado incorrectamente',
  'Re-inspección solicitada por dirección de calidad',
  'Inspección PT registrada por duplicado',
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

function getStatusBadgeClass(status?: string, docstatus?: number): string {
  if (docstatus === 2 || status === 'Cancelled') {
    return 'bg-red-100 text-red-800 border-red-300';
  }
  if (docstatus === 0 || status === 'Draft') {
    return 'bg-slate-100 text-slate-700 border-slate-300';
  }
  if (status === 'Accepted') {
    return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  }
  if (status === 'Rejected') {
    return 'bg-rose-100 text-rose-800 border-rose-300';
  }
  return 'bg-muted text-foreground';
}

export default function CalidadListadoPage() {
  const { t } = useTranslation(['production', 'common']);
  const { translateStatus } = useStatusTranslation();
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/produccion/calidad/listado');
  const lotesPtPerm = getPermissionForPath('/dashboard/produccion/lotes-pt/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canCancel = Boolean(hasLeadership && (routePerm?.canDelete || routePerm?.canEdit));
  const canDeleteDraft = Boolean(hasLeadership && routePerm?.canDelete);
  const canCreateBatchPt = Boolean(lotesPtPerm?.canCreate || lotesPtPerm?.canView);

  const [inspections, setInspections] = useState<QualityInspectionPT[]>([]);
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
  const [submitTarget, setSubmitTarget] = useState<QualityInspectionPT | null>(null);
  const [submittingDraft, setSubmittingDraft] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<QualityInspectionPT | null>(null);
  const [cancelPreset, setCancelPreset] = useState(QIPT_CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<QualityInspectionPT | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadInspections = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getQualityInspectionsPT({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });

      if (response.success && response.data) {
        setInspections(response.data.data || []);
        setTotal(response.data.total || 0);
      } else if (Array.isArray(response)) {
        setInspections(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setInspections(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInspections(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredInspections = useMemo(() => {
    return inspections.filter((item) => {
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'Cancelled' && item.docstatus !== 2 && item.status !== 'Cancelled') {
          return false;
        }
        if (statusFilter === 'Draft' && item.docstatus !== 0 && item.status !== 'Draft') {
          return false;
        }
        if (
          statusFilter !== 'Cancelled' &&
          statusFilter !== 'Draft' &&
          item.status !== statusFilter
        ) {
          return false;
        }
      }
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        item.name?.toLowerCase().includes(q) ||
        item.item_code?.toLowerCase().includes(q) ||
        item.item_name?.toLowerCase().includes(q) ||
        item.batch_no?.toLowerCase().includes(q) ||
        item.inspected_by?.toLowerCase().includes(q)
      );
    });
  }, [inspections, searchQuery, statusFilter]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadInspections(newPage);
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
      await productionManagementService.submitQualityInspectionPT(submitTarget.name);
      setSuccessMsg(`Control de Calidad PT ${submitTarget.name} validado oficialmente en el sistema.`);
      setSubmitTarget(null);
      await loadInspections(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo validar el control de calidad PT.');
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
      await productionManagementService.cancelQualityInspectionPT(
        cancelTarget.name,
        effectiveCancelReason.trim()
      );
      setSuccessMsg(
        `Inspección PT ${cancelTarget.name} anulada correctamente. Motivo registrado: "${effectiveCancelReason.trim()}".`
      );
      setCancelTarget(null);
      await loadInspections(currentPage);
    } catch (err: any) {
      setCancelModalError(err?.message || 'No se pudo anular la inspección PT.');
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
      await productionManagementService.deleteQualityInspectionPT(deleteTarget.name);
      setSuccessMsg(`Borrador ${deleteTarget.name} eliminado correctamente.`);
      setDeleteTarget(null);
      await loadInspections(currentPage);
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
      'control-calidad-pt',
      ['ID Inspección', 'Producto Terminado', 'Lote PT', 'Fecha Reporte', 'Estado'],
      filteredInspections.map((i) => [
        i.name,
        i.item_name || i.item_code || '',
        i.batch_no || '',
        i.report_date || '',
        i.docstatus === 2 ? 'Anulada' : i.docstatus === 0 ? 'Borrador' : translateStatus(i.status || ''),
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
                <IconShieldCheck className='h-4 w-4' />
              </span>
              <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
                Control de Calidad PT
              </h1>
            </div>
          </div>

          <div className='flex shrink-0 flex-wrap items-center gap-2'>
            <Button onClick={handleExportCsv} variant='outline' size='sm' className='h-9 gap-1.5' disabled={filteredInspections.length === 0}>
              <IconDownload className='h-4 w-4' /> Exportar Excel
            </Button>
            <Button onClick={() => loadInspections(currentPage)} variant='outline' size='sm' className='h-9 gap-1.5'>
              <IconRefresh className='h-4 w-4' /> {t('common:refresh')}
            </Button>
            {canCreate && (
              <Link href='/dashboard/produccion/calidad/nuevo'>
                <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'>
                  <IconPlus className='h-4 w-4' /> Nuevo Control PT
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* KPIs Ejecutivos */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
              Total Controles PT
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{total}</div>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
              Aprobadas
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-800'>
              {inspections.filter((i) => i.docstatus === 1 && i.status === 'Accepted').length}
            </div>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-slate-600'>
              Pendientes / Borrador
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-slate-800'>
              {inspections.filter((i) => i.docstatus === 0 || i.status === 'Draft').length}
            </div>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-rose-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-red-700'>
              Rechazadas / Anuladas
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-red-700'>
              {inspections.filter((i) => i.docstatus === 2 || i.status === 'Rejected' || i.status === 'Cancelled').length}
            </div>
          </div>
        </div>

        {/* Búsqueda y filtros desplegables */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadInspections(1);
          }}
          className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card'
        >
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
              <div className='relative min-w-0 flex-1 sm:max-w-sm'>
                <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                <Input
                  type='search'
                  placeholder='Buscar por ID, producto, lote PT o inspector...'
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
                  <option value='Accepted'>Aprobada</option>
                  <option value='Rejected'>Rechazada</option>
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
              <TableHeader className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                <TableRow className='bg-muted/35'>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground w-[170px]'>ID Inspección</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Producto Terminado</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Lote PT</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Fecha Reporte</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Estado</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInspections.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className='py-8 text-center text-sm text-muted-foreground'>
                      No hay controles de calidad PT con ese filtro en esta página.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredInspections.map((inspection) => {
                    const isCancelled =
                      inspection.docstatus === 2 || inspection.status === 'Cancelled';
                    const isDraft =
                      inspection.docstatus === 0 || inspection.status === 'Draft';
                    const isSubmitted = !isCancelled && !isDraft;
                    const isAccepted = isSubmitted && inspection.status === 'Accepted';

                    return (
                      <TableRow key={inspection.name} className={isCancelled ? 'opacity-60' : 'hover:bg-emerald-50/30'}>
                        <TableCell className='font-mono text-xs font-semibold'>
                          {inspection.name}
                        </TableCell>
                        <TableCell>
                          <div className='font-medium'>
                            {inspection.item_name || inspection.item_code || '-'}
                          </div>
                          {inspection.item_code && inspection.item_name && (
                            <div className='font-mono text-[11px] text-muted-foreground'>
                              {inspection.item_code}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className='font-mono text-xs'>
                          {inspection.batch_no ? (
                            <Link
                              href={`/dashboard/produccion/lotes-pt/detalle/${encodeURIComponent(inspection.batch_no)}`}
                              className='text-primary underline-offset-2 hover:underline'
                            >
                              {inspection.batch_no}
                            </Link>
                          ) : (
                            '-'
                          )}
                        </TableCell>
                        <TableCell>{inspection.report_date || '-'}</TableCell>
                        <TableCell>
                          <Badge
                            variant='outline'
                            className={getStatusBadgeClass(inspection.status, inspection.docstatus)}
                          >
                            {isCancelled
                              ? 'Anulada'
                              : isDraft
                                ? 'Borrador (Pendiente)'
                                : translateStatus(inspection.status || '')}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-right'>
                          <div className='inline-flex items-center justify-end gap-1.5'>
                            <Link
                              href={`/dashboard/produccion/calidad/detalle/${encodeURIComponent(inspection.name)}`}
                            >
                              <Button variant='outline' size='sm' className='h-7 border-emerald-950/15 bg-white px-2.5 text-xs hover:bg-emerald-50/70'>
                                <IconEye className='mr-1 h-3.5 w-3.5' />
                                Ver
                              </Button>
                            </Link>

                            {canEdit && isDraft && (
                              <>
                                <Link
                                  href={`/dashboard/produccion/calidad/actualizar/${encodeURIComponent(inspection.name)}`}
                                >
                                  <Button variant='outline' size='sm' className='h-7 border-emerald-950/15 bg-white px-2.5 text-xs hover:bg-emerald-50/70'>
                                    <IconEdit className='mr-1 h-3.5 w-3.5' />
                                    Editar
                                  </Button>
                                </Link>
                                <Button
                                  size='sm'
                                  className='h-7 bg-emerald-700 px-2.5 text-xs text-white hover:bg-emerald-800'
                                  onClick={() => setSubmitTarget(inspection)}
                                >
                                  <IconCheck className='mr-1 h-3.5 w-3.5' />
                                  Validar
                                </Button>
                              </>
                            )}

                            {isAccepted && canCreateBatchPt && (
                              <Link
                                href={`/dashboard/produccion/lotes-pt/nuevo?from_qi=${encodeURIComponent(inspection.name)}`}
                              >
                                <Button
                                  variant='outline'
                                  size='sm'
                                  className='h-7 border-purple-500/40 px-2 text-xs text-purple-700 hover:bg-purple-50'
                                  title='Continuar a Paso 8: Lotes Producto Terminado'
                                >
                                  <IconKey className='mr-1 h-3.5 w-3.5' />
                                  Lote PT
                                </Button>
                              </Link>
                            )}

                            {canCancel && isSubmitted && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-7 border-red-200 bg-white px-2.5 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => {
                                  setCancelTarget(inspection);
                                  setCancelPreset(QIPT_CANCEL_PRESET_REASONS[0]);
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
                                onClick={() => setDeleteTarget(inspection)}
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

      {/* Modal Validar */}
      <Dialog open={Boolean(submitTarget)} onOpenChange={(open) => !open && setSubmitTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-emerald-700'>
              <IconShieldCheck className='h-5 w-5' />
              Validar Control de Calidad PT
            </DialogTitle>
            <DialogDescription>
              Al validar <strong>{submitTarget?.name}</strong>, el resultado quedará registrado en
              el sistema (<code>docstatus = 1</code>) para liberación del Lote PT.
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
              {submittingDraft ? 'Validando...' : 'Confirmar Validación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Anular */}
      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Anular Control de Calidad PT
            </DialogTitle>
            <DialogDescription>
              Esta acción marcará la inspección como <strong>Anulada (docstatus = 2)</strong> bajo
              auditoría del rol <strong>{activeRole?.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          {cancelTarget && (
            <div className='space-y-4 py-1'>
              <div className='space-y-1.5'>
                <Label htmlFor='qipt-cancel-preset'>Motivo principal de anulación *</Label>
                <select
                  id='qipt-cancel-preset'
                  className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                  value={cancelPreset}
                  onChange={(e) => setCancelPreset(e.target.value)}
                >
                  {QIPT_CANCEL_PRESET_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='qipt-cancel-details'>
                  Observación / detalle{' '}
                  {cancelPreset === 'Otro motivo' ? '(obligatorio)' : '(opcional)'}
                </Label>
                <Input
                  id='qipt-cancel-details'
                  placeholder='Ej: Se repite muestreo de sellado al vacío...'
                  value={cancelDetails}
                  onChange={(e) => setCancelDetails(e.target.value)}
                />
              </div>

              <div className='space-y-1.5'>
                <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                  Para confirmar, escribe exactamente el ID de la inspección:{' '}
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
            <DialogTitle className='text-red-700'>Eliminar Borrador de Inspección PT</DialogTitle>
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
