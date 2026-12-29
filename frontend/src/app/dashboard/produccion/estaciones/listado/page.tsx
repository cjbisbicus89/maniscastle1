'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FilterToggleButton } from '@/components/ui/filter-toggle-button';
import { TablePagination } from '@/components/ui/table-pagination';
import { Input } from '@/components/ui/input';
import {
  IconAlertTriangle,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconEdit,
  IconEye,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconSettings,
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
import { Workstation } from '@/features/produccion/types/production.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import PageContainer from '@/components/layout/page-container';
import { downloadCsv } from '@/lib/export-csv';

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

function getWorkstationStatusBadge(status?: string): string {
  switch (status) {
    case 'Production':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    case 'Maintenance':
    case 'Problem':
      return 'bg-red-100 text-red-800 border-red-300';
    case 'Idle':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'Off':
    default:
      return 'bg-slate-100 text-slate-700 border-slate-300';
  }
}

export default function EstacionesListadoPage() {
  const { t } = useTranslation(['production', 'common']);
  const { translateStatus } = useStatusTranslation();
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/produccion/estaciones/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canDelete = Boolean(hasLeadership && routePerm?.canDelete);

  const [workstations, setWorkstations] = useState<Workstation[]>([]);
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

  // Modal Eliminar Estación
  const [deleteTarget, setDeleteTarget] = useState<Workstation | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);

  const loadWorkstations = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getWorkstations({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });

      if (response.success && response.data) {
        setWorkstations(response.data.data || []);
        setTotal(response.data.total || 0);
      } else if (Array.isArray(response)) {
        setWorkstations(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setWorkstations(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkstations(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredWorkstations = useMemo(() => {
    return workstations.filter((ws) => {
      if (statusFilter !== 'ALL' && ws.status !== statusFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        ws.name?.toLowerCase().includes(q) ||
        ws.workstation_name?.toLowerCase().includes(q) ||
        ws.workstation_type?.toLowerCase().includes(q)
      );
    });
  }, [workstations, searchQuery, statusFilter]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadWorkstations(newPage);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteConfirmId.trim() !== deleteTarget.name) return;
    setDeleting(true);
    setDeleteModalError(null);
    setSuccessMsg(null);
    try {
      await productionManagementService.deleteWorkstation(deleteTarget.name);
      setSuccessMsg(`Estación ${deleteTarget.name} eliminada correctamente.`);
      setDeleteTarget(null);
      await loadWorkstations(currentPage);
    } catch (err: any) {
      setDeleteModalError(
        err?.message ||
          'No se puede eliminar esta estación porque está vinculada a operaciones o tarjetas de trabajo.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  const handleExportCsv = () => {
    downloadCsv(
      'estaciones-trabajo-produccion',
      ['ID Estación', 'Nombre', 'Tipo', 'Estado'],
      filteredWorkstations.map((ws) => [
        ws.name,
        ws.workstation_name || ws.name,
        ws.workstation_type || '',
        translateStatus(ws.status || 'Off'),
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
                <IconSettings className='h-4 w-4' />
              </span>
              <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
                Estaciones de Trabajo
              </h1>
            </div>
          </div>

          <div className='flex shrink-0 flex-wrap items-center gap-2'>
            <Button onClick={handleExportCsv} variant='outline' size='sm' className='h-9 gap-1.5' disabled={filteredWorkstations.length === 0}>
              <IconDownload className='h-4 w-4' /> Exportar Excel
            </Button>
            <Button onClick={() => loadWorkstations(currentPage)} variant='outline' size='sm' className='h-9 gap-1.5'>
              <IconRefresh className='h-4 w-4' /> {t('common:refresh')}
            </Button>
            {canCreate && (
              <Link href='/dashboard/produccion/estaciones/nueva'>
                <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'>
                  <IconPlus className='h-4 w-4' /> Nueva Estación
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* KPIs Ejecutivos */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
              Total Estaciones
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{total}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
              En Producción
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>
              {workstations.filter((w) => w.status === 'Production').length}
            </p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-700'>
              Disponibles / Inactivas
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>
              {workstations.filter((w) => !w.status || w.status === 'Idle' || w.status === 'Off').length}
            </p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-rose-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-rose-700'>
              Mantenimiento / Novedad
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-rose-700'>
              {workstations.filter((w) => w.status === 'Maintenance' || w.status === 'Problem').length}
            </p>
          </div>
        </div>

        {/* Búsqueda y filtros desplegables */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadWorkstations(1);
          }}
          className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card'
        >
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
              <div className='relative min-w-0 flex-1 sm:max-w-sm'>
                <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                <Input
                  type='search'
                  placeholder='Buscar por nombre o tipo de estación...'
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
              onClear={() => {
                setSearchQuery('');
                setStatusFilter('ALL');
              }}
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
                  <option value='Production'>En Producción</option>
                  <option value='Idle'>Disponible / Inactiva</option>
                  <option value='Maintenance'>Mantenimiento</option>
                  <option value='Problem'>Con Novedad</option>
                  <option value='Off'>Apagada</option>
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
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground w-[180px]'>ID</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Nombre de Estación</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Tipo</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Estado</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredWorkstations.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className='py-8 text-center text-sm text-muted-foreground'>
                      No hay estaciones de trabajo con ese filtro en esta página.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredWorkstations.map((ws) => (
                    <TableRow key={ws.name}>
                      <TableCell className='font-mono text-xs font-semibold'>{ws.name}</TableCell>
                      <TableCell className='font-medium'>{ws.workstation_name || ws.name}</TableCell>
                      <TableCell>{ws.workstation_type || '-'}</TableCell>
                      <TableCell>
                        <Badge variant='outline' className={getWorkstationStatusBadge(ws.status)}>
                          {translateStatus(ws.status || 'Off')}
                        </Badge>
                      </TableCell>
                      <TableCell className='text-right'>
                        <div className='inline-flex items-center justify-end gap-1.5'>
                          <Link
                            href={`/dashboard/produccion/estaciones/detalle/${encodeURIComponent(ws.name)}`}
                          >
                            <Button variant='outline' size='sm' className='h-7 border-emerald-950/15 bg-white px-2.5 text-xs hover:bg-emerald-50/70'>
                              <IconEye className='mr-1 h-3.5 w-3.5' />
                              Ver
                            </Button>
                          </Link>

                          {canEdit && (
                            <Link
                              href={`/dashboard/produccion/estaciones/actualizar/${encodeURIComponent(ws.name)}`}
                            >
                              <Button variant='outline' size='sm' className='h-7 border-emerald-950/15 bg-white px-2.5 text-xs hover:bg-emerald-50/70'>
                                <IconEdit className='mr-1 h-3.5 w-3.5' />
                                Editar
                              </Button>
                            </Link>
                          )}

                          {canDelete && (
                            <Button
                              variant='outline'
                              size='sm'
                              className='h-7 border-red-200 bg-white px-2.5 text-xs text-red-700 hover:bg-red-50'
                              onClick={() => {
                                setDeleteTarget(ws);
                                setDeleteConfirmId('');
                                setDeleteModalError(null);
                              }}
                              title='Eliminar estación de trabajo'
                            >
                              <IconTrash className='mr-1 h-3.5 w-3.5' />
                              Eliminar
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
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

      {/* Modal Doble Confirmación para Eliminar Estación */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Eliminar Estación de Trabajo
            </DialogTitle>
            <DialogDescription>
              Esta acción eliminará la estación <strong>{deleteTarget?.name}</strong> en el sistema si
              no tiene operaciones ni tarjetas de trabajo vinculadas.
            </DialogDescription>
          </DialogHeader>

          {deleteTarget && (
            <div className='space-y-3 py-1'>
              <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                Para confirmar, escribe exactamente el ID de la estación:{' '}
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
