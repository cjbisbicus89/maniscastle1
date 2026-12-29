'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FilterToggleButton } from '@/components/ui/filter-toggle-button';
import { TablePagination } from '@/components/ui/table-pagination';
import { Input } from '@/components/ui/input';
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
  IconPower,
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
import productionManagementService from '@/features/produccion/services/production-management.service';
import { BatchPT } from '@/features/produccion/types/production.types';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import PageContainer from '@/components/layout/page-container';
import { QrScannerDialogButton } from '@/features/inventario/components/QrProductLabel';
import { downloadCsv } from '@/lib/export-csv';

type FefoStatus = 'EXPIRED' | 'EXPIRING_SOON' | 'VALID' | 'NO_DATE';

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

function getFefoInfo(expiryDate?: string): {
  status: FefoStatus;
  label: string;
  badgeClass: string;
} {
  if (!expiryDate) {
    return {
      status: 'NO_DATE',
      label: 'Sin vencimiento',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-300',
    };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${expiryDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(exp.getTime())) {
    return {
      status: 'NO_DATE',
      label: 'Fecha inválida',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-300',
    };
  }
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) {
    return {
      status: 'EXPIRED',
      label: diffDays === 0 ? 'Vence hoy' : `Vencido (${Math.abs(diffDays)}d)`,
      badgeClass: 'bg-red-100 text-red-800 border-red-300',
    };
  }
  if (diffDays <= 30) {
    return {
      status: 'EXPIRING_SOON',
      label: `Vence en ${diffDays}d`,
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    };
  }
  return {
    status: 'VALID',
    label: 'Vigente',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  };
}

export default function LotesPtListadoPage() {
  const { t } = useTranslation(['production', 'common']);
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/produccion/lotes-pt/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canDelete = Boolean(hasLeadership && routePerm?.canDelete);

  const [batches, setBatches] = useState<BatchPT[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [fefoFilter, setFefoFilter] = useState<string>('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState<string>('ALL');

  // Toggle Cuarentena / Activar
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Modal Eliminar Lote PT
  const [deleteTarget, setDeleteTarget] = useState<BatchPT | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);

  const loadBatches = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getBatchesPT({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });

      if (response.success && response.data) {
        setBatches(response.data.data || []);
        setTotal(response.data.total || 0);
      } else if (Array.isArray(response)) {
        setBatches(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setBatches(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBatches(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredBatches = useMemo(() => {
    return batches.filter((batch) => {
      const isDisabled = Boolean(batch.disabled);
      const fefo = getFefoInfo(batch.expiry_date);

      if (fefoFilter !== 'ALL' && fefo.status !== fefoFilter) return false;
      if (availabilityFilter === 'ACTIVE' && isDisabled) return false;
      if (availabilityFilter === 'DISABLED' && !isDisabled) return false;
      if (availabilityFilter === 'IN_STOCK' && Number(batch.batch_qty || 0) <= 0) return false;

      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        batch.name?.toLowerCase().includes(q) ||
        batch.batch_id?.toLowerCase().includes(q) ||
        batch.item?.toLowerCase().includes(q) ||
        batch.item_name?.toLowerCase().includes(q)
      );
    });
  }, [batches, searchQuery, fefoFilter, availabilityFilter]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadBatches(newPage);
  };

  const handleToggleDisabled = async (batch: BatchPT) => {
    const currentlyDisabled = Boolean(batch.disabled);
    const nextDisabled = currentlyDisabled ? 0 : 1;
    setTogglingId(batch.name);
    setError(null);
    setSuccessMsg(null);
    try {
      await productionManagementService.updateBatchPT(batch.name, { disabled: nextDisabled });
      setSuccessMsg(
        nextDisabled === 1
          ? `Lote PT ${batch.name} puesto en Cuarentena / Inactivo.`
          : `Lote PT ${batch.name} reactivado y disponible para despacho.`
      );
      await loadBatches(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo cambiar el estado del lote PT.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteConfirmId.trim() !== deleteTarget.name) return;

    setDeleting(true);
    setDeleteModalError(null);
    setSuccessMsg(null);
    try {
      await productionManagementService.deleteBatchPT(deleteTarget.name);
      setSuccessMsg(`Lote PT ${deleteTarget.name} eliminado correctamente.`);
      setDeleteTarget(null);
      await loadBatches(currentPage);
    } catch (err: any) {
      setDeleteModalError(
        err?.message ||
          'No se puede eliminar este lote PT porque tiene movimientos o despachos vinculados. Utiliza Cuarentena en su lugar.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  const handleExportCsv = () => {
    downloadCsv(
      'lotes-producto-terminado',
      ['ID Lote PT', 'Producto', 'Stock', 'Fabricación', 'Vencimiento', 'Estado'],
      filteredBatches.map((b) => [
        b.batch_id || b.name,
        b.item_name || b.item || '',
        b.batch_qty ?? 0,
        b.manufacturing_date || '',
        b.expiry_date || 'Sin vencimiento',
        b.disabled ? 'Cuarentena' : 'Activo',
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
                <IconKey className='h-4 w-4' />
              </span>
              <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
                Lotes de Producto Terminado (PT)
              </h1>
            </div>
          </div>

          <div className='flex shrink-0 flex-wrap items-center gap-2'>
            <QrScannerDialogButton onStockUpdated={() => loadBatches(currentPage)} />
            <Button onClick={handleExportCsv} variant='outline' size='sm' className='h-9 gap-1.5' disabled={filteredBatches.length === 0}>
              <IconDownload className='h-4 w-4' /> Exportar Excel
            </Button>
            <Button onClick={() => loadBatches(currentPage)} variant='outline' size='sm' className='h-9 gap-1.5'>
              <IconRefresh className='h-4 w-4' /> {t('common:refresh')}
            </Button>
            {canCreate && (
              <Link href='/dashboard/produccion/lotes-pt/nuevo'>
                <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'>
                  <IconPlus className='h-4 w-4' /> Nuevo Lote PT
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* KPIs Ejecutivos */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
              Total Lotes PT
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{total}</div>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
              Con Stock (&gt; 0)
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-800'>
              {batches.filter((b) => Number(b.batch_qty || 0) > 0 && !b.disabled).length}
            </div>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-700'>
              Próximos a Vencer (≤30d)
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-800'>
              {batches.filter((b) => {
                const info = getFefoInfo(b.expiry_date);
                return info.status === 'EXPIRING_SOON' || info.status === 'EXPIRED';
              }).length}
            </div>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-rose-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <div className='truncate text-[11px] font-semibold uppercase tracking-wide text-red-700'>
              En Cuarentena
            </div>
            <div className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-red-700'>
              {batches.filter((b) => Boolean(b.disabled)).length}
            </div>
          </div>
        </div>

        {/* Búsqueda y filtros FEFO desplegables */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadBatches(1);
          }}
          className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card'
        >
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
              <div className='relative min-w-0 flex-1 sm:max-w-sm'>
                <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                <Input
                  type='search'
                  placeholder='Buscar por lote PT o producto terminado...'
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
              activeCount={(fefoFilter !== 'ALL' ? 1 : 0) + (availabilityFilter !== 'ALL' ? 1 : 0)}
              onClear={() => {
                setFefoFilter('ALL');
                setAvailabilityFilter('ALL');
              }}
            />
          </div>

          {showFilters && (
            <div className='grid grid-cols-1 gap-2.5 border-t border-emerald-950/10 pt-2.5 sm:grid-cols-2 lg:max-w-xl'>
              <div className='flex flex-col gap-1'>
                <span className='text-[11px] font-medium text-muted-foreground'>FEFO</span>
                <select
                  className='flex h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs font-medium'
                  value={fefoFilter}
                  onChange={(e) => setFefoFilter(e.target.value)}
                >
                  <option value='ALL'>Todos</option>
                  <option value='EXPIRED'>Vencidos</option>
                  <option value='EXPIRING_SOON'>Próximos (≤30 días)</option>
                  <option value='VALID'>Vigentes</option>
                  <option value='NO_DATE'>Sin fecha</option>
                </select>
              </div>

              <div className='flex flex-col gap-1'>
                <span className='text-[11px] font-medium text-muted-foreground'>Estado</span>
                <select
                  className='flex h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs font-medium'
                  value={availabilityFilter}
                  onChange={(e) => setAvailabilityFilter(e.target.value)}
                >
                  <option value='ALL'>Todos</option>
                  <option value='ACTIVE'>Activos</option>
                  <option value='DISABLED'>Cuarentena / Inactivos</option>
                  <option value='IN_STOCK'>Con Stock (&gt; 0)</option>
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
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground w-[170px]'>ID Lote PT</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Producto Terminado</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right'>Stock</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Fabricación / Vencimiento</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>FEFO</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Estado</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBatches.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className='py-8 text-center text-sm text-muted-foreground'>
                      No hay lotes de producto terminado con ese filtro en esta página.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredBatches.map((batch) => {
                    const isDisabled = Boolean(batch.disabled);
                    const fefo = getFefoInfo(batch.expiry_date);

                    return (
                      <TableRow key={batch.name} className={isDisabled ? 'opacity-65' : ''}>
                        <TableCell className='font-mono text-xs font-semibold'>
                          {batch.batch_id || batch.name}
                        </TableCell>
                        <TableCell>
                          <div className='font-medium'>{batch.item_name || batch.item || '-'}</div>
                          {batch.item && batch.item_name && (
                            <div className='font-mono text-[11px] text-muted-foreground'>
                              {batch.item}
                            </div>
                          )}
                        </TableCell>
                        <FormattedTableCell value={batch.batch_qty} decimals={2} />
                        <TableCell className='text-xs'>
                          <div>Fab: {batch.manufacturing_date || '-'}</div>
                          <div className='text-muted-foreground'>
                            Ven: {batch.expiry_date || '-'}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant='outline' className={fefo.badgeClass}>
                            {fefo.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {isDisabled ? (
                            <Badge
                              variant='outline'
                              className='border-amber-300 bg-amber-100 text-amber-900'
                            >
                              Cuarentena
                            </Badge>
                          ) : (
                            <Badge
                              variant='outline'
                              className='border-emerald-300 bg-emerald-100 text-emerald-800'
                            >
                              Activo
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className='text-right'>
                          <div className='inline-flex items-center justify-end gap-1.5'>
                            <Link
                              href={`/dashboard/produccion/lotes-pt/detalle/${encodeURIComponent(batch.name)}`}
                            >
                              <Button variant='outline' size='sm' className='h-7 border-emerald-950/15 bg-white px-2.5 text-xs hover:bg-emerald-50/70'>
                                <IconEye className='mr-1 h-3.5 w-3.5' />
                                Ver
                              </Button>
                            </Link>

                            {canEdit && (
                              <>
                                <Link
                                  href={`/dashboard/produccion/lotes-pt/actualizar/${encodeURIComponent(batch.name)}`}
                                >
                                  <Button variant='outline' size='sm' className='h-7 border-emerald-950/15 bg-white px-2.5 text-xs hover:bg-emerald-50/70'>
                                    <IconEdit className='mr-1 h-3.5 w-3.5' />
                                    Editar
                                  </Button>
                                </Link>
                                <Button
                                  variant='outline'
                                  size='sm'
                                  className={
                                    isDisabled
                                      ? 'h-7 border-emerald-300 px-2 text-xs text-emerald-700 hover:bg-emerald-50'
                                      : 'h-7 border-amber-300 px-2 text-xs text-amber-800 hover:bg-amber-50'
                                  }
                                  disabled={togglingId === batch.name}
                                  onClick={() => handleToggleDisabled(batch)}
                                >
                                  {isDisabled ? (
                                    <>
                                      <IconPower className='mr-1 h-3.5 w-3.5 text-emerald-600' />
                                      Activar
                                    </>
                                  ) : (
                                    <>
                                      <IconBan className='mr-1 h-3.5 w-3.5 text-amber-600' />
                                      Cuarentena
                                    </>
                                  )}
                                </Button>
                              </>
                            )}

                            {canDelete && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-7 w-7 border-red-300 p-0 text-red-700 hover:bg-red-50'
                                title='Eliminar lote PT'
                                onClick={() => {
                                  setDeleteTarget(batch);
                                  setDeleteConfirmId('');
                                  setDeleteModalError(null);
                                }}
                              >
                                <IconTrash className='h-3.5 w-3.5' />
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

      {/* Modal Doble Confirmación para Eliminar Lote PT */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Eliminar Lote de Producto Terminado
            </DialogTitle>
            <DialogDescription>
              Solo es posible eliminar lotes PT sin movimientos ni despachos vinculados. Si ya tiene
              historial, utiliza <strong>Cuarentena</strong>.
            </DialogDescription>
          </DialogHeader>

          {deleteTarget && (
            <div className='space-y-3 py-1'>
              <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                Para confirmar, escribe exactamente el ID del lote:{' '}
                <span className='select-all font-mono font-bold'>{deleteTarget.name}</span>
              </div>
              <Input
                placeholder={deleteTarget.name}
                value={deleteConfirmId}
                onChange={(e) => setDeleteConfirmId(e.target.value)}
                autoComplete='off'
              />
              {deleteModalError && (
                <Alert variant='destructive'>
                  <AlertDescription className='text-xs'>{deleteModalError}</AlertDescription>
                </Alert>
              )}
            </div>
          )}

          <DialogFooter className='gap-2 sm:gap-0'>
            <Button variant='outline' onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancelar
            </Button>
            <Button
              variant='destructive'
              onClick={handleConfirmDelete}
              disabled={deleting || !deleteTarget || deleteConfirmId.trim() !== deleteTarget.name}
            >
              <IconTrash className='mr-1.5 h-4 w-4' />
              {deleting ? 'Eliminando...' : 'Confirmar Eliminación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </PageContainer>
  );
}
