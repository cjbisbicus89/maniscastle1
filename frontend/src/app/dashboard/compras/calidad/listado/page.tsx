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
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { QualityInspection } from '@/features/compras/types/purchase.types';
import { useQualityInspectionTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import PageContainer from '@/components/layout/page-container';
import { downloadCsv } from '@/lib/export-csv';

const QI_CANCEL_PRESET_REASONS = [
  'Error en mediciones de humedad o parámetros',
  'Muestra o lote asignado incorrectamente',
  'Inspección registrada por duplicado',
  'Re-inspección requerida por dirección de calidad',
  'Recepción de mercancía vinculada fue anulada',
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
    return 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-50';
  }
  if (status === 'Accepted') {
    return 'bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-100';
  }
  if (status === 'Rejected') {
    return 'bg-rose-100 text-rose-800 border-rose-300 hover:bg-rose-100';
  }
  return 'bg-muted text-foreground';
}

export default function ListadoCalidadPage() {
  const { t, i18n } = useTranslation(['purchases', 'common']);
  const isEnglish = (i18n.language || 'es').toLowerCase().startsWith('en');
  const { translateInspectionType, translateStatus } = useQualityInspectionTranslation();
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/compras/calidad/listado');
  const batchPerm = getPermissionForPath('/dashboard/compras/lotes/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canCancel = Boolean(hasLeadership && (routePerm?.canDelete || routePerm?.canEdit));
  const canDeleteDraft = Boolean(hasLeadership && routePerm?.canDelete);
  const canCreateBatch = Boolean(batchPerm?.canCreate || batchPerm?.canView);

  const [inspections, setInspections] = useState<QualityInspection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [showFilters, setShowFilters] = useState(false);

  // Filtros locales rápidos
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');

  // Modal Enviar Borrador (Submit)
  const [submitTarget, setSubmitTarget] = useState<QualityInspection | null>(null);
  const [submittingDraft, setSubmittingDraft] = useState(false);

  // Modal Profesional de Anulación
  const [cancelTarget, setCancelTarget] = useState<QualityInspection | null>(null);
  const [cancelPreset, setCancelPreset] = useState(QI_CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  // Modal Eliminar Borrador
  const [deleteTarget, setDeleteTarget] = useState<QualityInspection | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadInspections = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await purchaseManagementService.getQualityInspections({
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
      if (typeFilter !== 'ALL' && item.inspection_type !== typeFilter) {
        return false;
      }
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
        item.item_name?.toLowerCase().includes(q) ||
        item.item_code?.toLowerCase().includes(q) ||
        item.reference_name?.toLowerCase().includes(q) ||
        item.inspected_by?.toLowerCase().includes(q)
      );
    });
  }, [inspections, searchQuery, statusFilter, typeFilter]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadInspections(newPage);
  };

  const openCancelModal = (inspection: QualityInspection) => {
    setCancelTarget(inspection);
    setCancelPreset(QI_CANCEL_PRESET_REASONS[0]);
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
      await purchaseManagementService.submitQualityInspection(submitTarget.name);
      setSuccessMsg(
        `Inspección de calidad ${submitTarget.name} aprobada y registrada oficialmente en el sistema.`
      );
      setSubmitTarget(null);
      await loadInspections(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo enviar la inspección de calidad.');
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
      await purchaseManagementService.cancelQualityInspection(
        cancelTarget.name,
        effectiveCancelReason.trim()
      );
      setSuccessMsg(
        `Inspección ${cancelTarget.name} anulada correctamente. Motivo registrado: "${effectiveCancelReason.trim()}".`
      );
      setCancelTarget(null);
      await loadInspections(currentPage);
    } catch (err: any) {
      setCancelModalError(
        err?.message || 'No se pudo anular la inspección de calidad en el sistema.'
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
      await purchaseManagementService.deleteQualityInspection(deleteTarget.name);
      setSuccessMsg(`Borrador de inspección ${deleteTarget.name} eliminado correctamente.`);
      setDeleteTarget(null);
      await loadInspections(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo eliminar el borrador de inspección.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  const kpiStats = useMemo(() => {
    let accepted = 0;
    let pending = 0;
    let rejectedOrCancelled = 0;
    for (const insp of inspections) {
      const cancelled = insp.docstatus === 2 || insp.status === 'Cancelled';
      const draft = insp.docstatus === 0 || insp.status === 'Draft';
      if (cancelled || insp.status === 'Rejected') {
        rejectedOrCancelled++;
      } else if (draft) {
        pending++;
      } else if (insp.status === 'Accepted') {
        accepted++;
      }
    }
    return {
      total: total || inspections.length,
      accepted,
      pending,
      rejectedOrCancelled,
    };
  }, [inspections, total]);

  const handleExportCsv = () => {
    downloadCsv(
      'inspecciones-calidad',
      [
        'ID',
        isEnglish ? 'Item Code' : 'Código Ítem',
        isEnglish ? 'Item Name' : 'Producto',
        isEnglish ? 'Reference' : 'Referencia',
        isEnglish ? 'Type' : 'Tipo',
        isEnglish ? 'Report Date' : 'Fecha Reporte',
        isEnglish ? 'Status' : 'Estado',
      ],
      filteredInspections.map((insp) => {
        const isCancelled = insp.docstatus === 2 || insp.status === 'Cancelled';
        const isDraft = insp.docstatus === 0 || insp.status === 'Draft';
        const statusLabel = isCancelled
          ? isEnglish
            ? 'Cancelled'
            : 'Anulada'
          : isDraft
            ? isEnglish
              ? 'Draft (Pending)'
              : 'Borrador (Pendiente)'
            : translateStatus(insp.status || '');
        return [
          insp.name,
          insp.item_code || '',
          insp.item_name || '',
          insp.reference_name || '',
          translateInspectionType(insp.inspection_type),
          insp.report_date || '',
          statusLabel,
        ];
      }),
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
                <IconShieldCheck className='h-4 w-4' />
              </span>
              <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
                {t('quality_inspection.list_title')}
              </h1>
            </div>
          </div>

          <div className='flex shrink-0 flex-wrap items-center gap-2'>
            <Button onClick={handleExportCsv} variant='outline' size='sm' className='h-9 gap-1.5'>
              <IconDownload className='h-4 w-4' />
              {isEnglish ? 'Export Excel' : 'Exportar Excel'}
            </Button>
            <Button
              onClick={() => loadInspections(currentPage)}
              variant='outline'
              size='sm'
              className='h-9 gap-1.5'
            >
              <IconRefresh className='h-4 w-4' />
              {t('common:refresh')}
            </Button>
            {canCreate && (
              <Link href='/dashboard/compras/calidad/nueva'>
                <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'>
                  <IconPlus className='h-4 w-4' />
                  {t('quality_inspection.new_title')}
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Franja ejecutiva de 4 KPIs */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
              {isEnglish ? 'Total Inspections' : 'Total Inspecciones'}
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{kpiStats.total}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-800/80'>
              {isEnglish ? 'Accepted (Page)' : 'Aprobadas (Página)'}
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>{kpiStats.accepted}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-800/80'>
              {isEnglish ? 'Pending Validation' : 'Pendientes por Validar'}
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>{kpiStats.pending}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-rose-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-rose-800/80'>
              {isEnglish ? 'Rejected / Cancelled' : 'Rechazadas / Anuladas'}
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-rose-700'>{kpiStats.rejectedOrCancelled}</p>
          </div>
        </div>

      {/* Barra blanca de búsqueda y filtros desplegables */}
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
                placeholder='Buscar por ID, producto, recepción o inspector...'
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
            activeCount={(typeFilter !== 'ALL' ? 1 : 0) + (statusFilter !== 'ALL' ? 1 : 0)}
            onClear={() => {
              setSearchQuery('');
              setStatusFilter('ALL');
              setTypeFilter('ALL');
            }}
          />
        </div>

        {showFilters && (
          <div className='grid grid-cols-1 gap-2.5 border-t border-emerald-950/10 pt-2.5 sm:grid-cols-2 lg:max-w-xl'>
            <div className='flex flex-col gap-1'>
              <span className='text-[11px] font-medium text-muted-foreground'>Tipo</span>
              <select
                className='flex h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs font-medium'
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value='ALL'>Todos</option>
                <option value='Incoming'>Entrada (MP)</option>
                <option value='In Process'>En Proceso</option>
                <option value='Outgoing'>Salida (PT)</option>
              </select>
            </div>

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
              <TableHeader>
                <TableRow className='bg-slate-50/80'>
                  <TableHead className='w-[160px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('common:id')}</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('quality_inspection.item_name')}</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{isEnglish ? 'Reference' : 'Referencia'}</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('quality_inspection.inspection_type')}</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('quality_inspection.report_date')}</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('quality_inspection.status')}</TableHead>
                  <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInspections.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className='py-8 text-center text-sm text-muted-foreground'>
                      No hay inspecciones de calidad con ese filtro en esta página.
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
                      <TableRow key={inspection.name} className={isCancelled ? 'opacity-60' : ''}>
                        <TableCell className='font-mono text-xs font-semibold'>
                          {inspection.name}
                        </TableCell>
                        <TableCell>
                          <div className='font-medium'>
                            {inspection.item_name || inspection.item_code}
                          </div>
                          {inspection.item_code && inspection.item_name && (
                            <div className='font-mono text-[11px] text-muted-foreground'>
                              {inspection.item_code}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className='font-mono text-xs'>
                          {inspection.reference_type === 'Purchase Receipt' &&
                          inspection.reference_name ? (
                            <Link
                              href={`/dashboard/compras/recepciones/detalle/${encodeURIComponent(inspection.reference_name)}`}
                              className='text-primary underline-offset-2 hover:underline'
                            >
                              {inspection.reference_name}
                            </Link>
                          ) : (
                            <span>{inspection.reference_name || '-'}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {translateInspectionType(inspection.inspection_type)}
                        </TableCell>
                        <TableCell>{inspection.report_date || '-'}</TableCell>
                        <TableCell>
                          <Badge
                            variant='outline'
                            className={getStatusBadgeClass(inspection.status, inspection.docstatus)}
                          >
                            {isCancelled
                              ? isEnglish
                                ? 'Cancelled'
                                : 'Anulada'
                              : isDraft
                                ? isEnglish
                                  ? 'Draft (Pending)'
                                  : 'Borrador (Pendiente)'
                                : translateStatus(inspection.status || '')}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-right whitespace-nowrap'>
                          <div className='inline-flex flex-nowrap items-center justify-end gap-1 whitespace-nowrap'>
                            <Link
                              href={`/dashboard/compras/calidad/detalle/${encodeURIComponent(inspection.name)}`}
                            >
                              <Button variant='outline' size='sm' className='h-7 px-2 text-xs'>
                                <IconEye className='mr-1 h-3.5 w-3.5' />
                                {t('common:view')}
                              </Button>
                            </Link>

                            {canEdit && isDraft && (
                              <>
                                <Link
                                  href={`/dashboard/compras/calidad/actualizar/${encodeURIComponent(inspection.name)}`}
                                >
                                  <Button variant='outline' size='sm' className='h-7 px-2 text-xs'>
                                    <IconEdit className='mr-1 h-3.5 w-3.5' />
                                    {t('common:edit')}
                                  </Button>
                                </Link>
                                <Button
                                  size='sm'
                                  className='h-7 bg-emerald-700 px-2 text-xs text-white hover:bg-emerald-800'
                                  onClick={() => setSubmitTarget(inspection)}
                                  title={
                                    isEnglish
                                      ? 'Submit and validate quality inspection'
                                      : 'Enviar y validar inspección de calidad'
                                  }
                                >
                                  <IconCheck className='mr-1 h-3.5 w-3.5' />
                                  {isEnglish ? 'Validate' : 'Validar'}
                                </Button>
                              </>
                            )}

                            {isAccepted && canCreateBatch && (
                              <Link
                                href={`/dashboard/compras/lotes/nuevo?from_qi=${encodeURIComponent(inspection.name)}`}
                              >
                                <Button
                                  variant='outline'
                                  size='sm'
                                  className='h-7 border-purple-500/40 px-2 text-xs text-purple-700 hover:bg-purple-50'
                                  title={
                                    isEnglish
                                      ? 'Continue to Step 5: Create RM Batch'
                                      : 'Continuar a Paso 5: Crear Lote MP'
                                  }
                                >
                                  <IconKey className='mr-1 h-3.5 w-3.5' />
                                  {isEnglish ? 'RM Batch' : 'Lote MP'}
                                </Button>
                              </Link>
                            )}

                            {canCancel && isSubmitted && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-7 border-red-300 px-2 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => openCancelModal(inspection)}
                                title={
                                  isEnglish
                                    ? 'Cancel quality inspection'
                                    : 'Anular inspección de calidad (requiere jefatura, motivo y confirmación)'
                                }
                              >
                                <IconBan className='mr-1 h-3.5 w-3.5' />
                                {isEnglish ? 'Cancel' : 'Anular'}
                              </Button>
                            )}

                            {canDeleteDraft && isDraft && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-7 border-red-300 px-2 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => setDeleteTarget(inspection)}
                                title={
                                  isEnglish
                                    ? 'Delete inspection draft'
                                    : 'Eliminar borrador de inspección'
                                }
                              >
                                <IconTrash className='mr-1 h-3.5 w-3.5' />
                                {isEnglish ? 'Delete' : 'Eliminar'}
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

      {/* Modal Validar / Enviar Inspección */}
      <Dialog open={Boolean(submitTarget)} onOpenChange={(open) => !open && setSubmitTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-emerald-700'>
              <IconShieldCheck className='h-5 w-5' />
              Validar Inspección de Calidad
            </DialogTitle>
            <DialogDescription>
              Al enviar la inspección <strong>{submitTarget?.name}</strong> (producto{' '}
              <strong>{submitTarget?.item_name || submitTarget?.item_code}</strong>), quedará
              registrada oficialmente en el sistema (<code>docstatus = 1</code>) y habilitará la
              creación de Lote MP (Paso 5) si resulta aprobada.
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
              {submittingDraft ? 'Validando...' : 'Confirmar y Validar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Profesional de Anulación de Inspección */}
      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Anular Inspección de Calidad
            </DialogTitle>
            <DialogDescription>
              Esta acción marcará el registro de calidad como <strong>Anulada (docstatus = 2)</strong>{' '}
              en el sistema y quedará registrada en la auditoría bajo el rol{' '}
              <strong>{activeRole?.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          {cancelTarget && (
            <div className='space-y-4 py-1'>
              <div className='grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-3 text-xs'>
                <div>
                  <span className='text-muted-foreground'>Inspección:</span>
                  <p className='font-mono font-bold'>{cancelTarget.name}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Producto:</span>
                  <p className='font-semibold'>
                    {cancelTarget.item_name || cancelTarget.item_code}
                  </p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Referencia:</span>
                  <p className='font-mono'>{cancelTarget.reference_name || '-'}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Resultado actual:</span>
                  <p>{translateStatus(cancelTarget.status || '')}</p>
                </div>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='qi-cancel-preset'>Motivo principal de anulación *</Label>
                <select
                  id='qi-cancel-preset'
                  className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                  value={cancelPreset}
                  onChange={(e) => setCancelPreset(e.target.value)}
                >
                  {QI_CANCEL_PRESET_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='qi-cancel-details'>
                  Observación / detalle{' '}
                  {cancelPreset === 'Otro motivo' ? '(obligatorio)' : '(opcional)'}
                </Label>
                <Input
                  id='qi-cancel-details'
                  placeholder='Ej: Se repite lectura con higrómetro calibrado...'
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
            <DialogTitle className='text-red-700'>Eliminar Borrador de Inspección</DialogTitle>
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
