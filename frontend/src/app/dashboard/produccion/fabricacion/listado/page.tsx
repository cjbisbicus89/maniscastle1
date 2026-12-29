'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FilterToggleButton } from '@/components/ui/filter-toggle-button';
import { TablePagination } from '@/components/ui/table-pagination';
import { Input } from '@/components/ui/input';
import {
  IconBuildingFactory,
  IconChevronLeft,
  IconChevronRight,
  IconClipboardCheck,
  IconDownload,
  IconEye,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconShieldCheck,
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
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { formatNumber } from '@/lib/utils';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { WorkOrder } from '@/features/produccion/types/production.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import PageContainer from '@/components/layout/page-container';
import { downloadCsv } from '@/lib/export-csv';

function getManufactureBadgeClass(status?: string, docstatus?: number): string {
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
  return 'bg-amber-100 text-amber-900 border-amber-300';
}

export default function FabricacionListadoPage() {
  const { t } = useTranslation(['production', 'common']);
  const { translateStatus } = useStatusTranslation();
  const { getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/produccion/fabricacion/listado');
  const qualityPtPerm = getPermissionForPath('/dashboard/produccion/calidad/listado');
  const canCreate = Boolean(routePerm?.canCreate);
  const canCreateQualityPt = Boolean(qualityPtPerm?.canCreate || qualityPtPerm?.canView);

  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const loadWorkOrders = async (page: number = currentPage) => {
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
        setWorkOrders(response.data.data || []);
        setTotal(response.data.total || 0);
      } else if (Array.isArray(response)) {
        setWorkOrders(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setWorkOrders(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkOrders(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredOrders = useMemo(() => {
    return workOrders.filter((wo) => {
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'Cancelled' && wo.docstatus !== 2 && wo.status !== 'Cancelled') {
          return false;
        }
        if (statusFilter !== 'Cancelled' && wo.status !== statusFilter) return false;
      }
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        wo.name?.toLowerCase().includes(q) ||
        wo.production_item?.toLowerCase().includes(q) ||
        wo.item_name?.toLowerCase().includes(q) ||
        wo.bom_no?.toLowerCase().includes(q)
      );
    });
  }, [workOrders, searchQuery, statusFilter]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadWorkOrders(newPage);
  };

  const totalPages = Math.ceil(total / pageSize);

  const handleExportCsv = () => {
    downloadCsv(
      'fabricacion-y-merma-produccion',
      ['Orden', 'Producto Terminado', 'Transferido MP', 'Producido', 'Meta', 'Merma Real', 'Estado'],
      filteredOrders.map((wo) => [
        wo.name,
        wo.item_name || wo.production_item || '',
        wo.material_transferred_for_manufacturing ?? 0,
        wo.produced_qty ?? 0,
        wo.qty ?? 0,
        wo.process_loss_qty ?? 0,
        translateStatus(wo.status || ''),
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
                <IconBuildingFactory className='h-4 w-4' />
              </span>
              <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
                Fabricación y Control de Merma
              </h1>
            </div>
          </div>

          <div className='flex shrink-0 flex-wrap items-center gap-2'>
            <Button onClick={handleExportCsv} variant='outline' size='sm' className='h-9 gap-1.5' disabled={filteredOrders.length === 0}>
              <IconDownload className='h-4 w-4' /> Exportar Excel
            </Button>
            <Button onClick={() => loadWorkOrders(currentPage)} variant='outline' size='sm' className='h-9 gap-1.5'>
              <IconRefresh className='h-4 w-4' /> {t('common:refresh')}
            </Button>
            {canCreate && (
              <Link href='/dashboard/produccion/fabricacion/nueva'>
                <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'>
                  <IconPlus className='h-4 w-4' /> Registrar Fabricación
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* KPIs Ejecutivos */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
              Total Órdenes
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{total}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-blue-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-blue-700'>
              En Progreso
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-blue-700'>
              {workOrders.filter((w) => w.docstatus === 1 && (w.status === 'In Progress' || w.status === 'Not Started')).length}
            </p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
              Completadas
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>
              {workOrders.filter((w) => w.docstatus === 1 && w.status === 'Completed').length}
            </p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-700'>
              Con Merma (&gt; 0)
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>
              {workOrders.filter((w) => Number(w.process_loss_qty || 0) > 0).length}
            </p>
          </div>
        </div>

        {/* Búsqueda y filtros */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadWorkOrders(1);
          }}
          className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card'
        >
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
              <div className='relative min-w-0 flex-1 sm:max-w-sm'>
                <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                <Input
                  type='search'
                  placeholder='Buscar por Orden de Fabricación o producto...'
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
                  <option value='In Progress'>En Progreso</option>
                  <option value='Not Started'>Sin Iniciar</option>
                  <option value='Completed'>Completada</option>
                  <option value='Cancelled'>Anulada</option>
                </select>
              </div>
            </div>
          )}
        </form>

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
              <TableHeader className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                <TableRow className='bg-muted/35'>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground w-[170px]'>Orden de Fabricación</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Producto Terminado</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right'>Transferido MP</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right'>Producido / Meta</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right'>Merma Real</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Estado</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className='py-8 text-center text-sm text-muted-foreground'>
                      No hay registros de fabricación con ese filtro en esta página.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredOrders.map((wo) => {
                    const isCancelled = wo.docstatus === 2 || wo.status === 'Cancelled';
                    const isSubmitted = wo.docstatus === 1 && !isCancelled;
                    const qty = Number(wo.qty || 0);
                    const transferred = Number(wo.material_transferred_for_manufacturing || 0);
                    const produced = Number(wo.produced_qty || 0);
                    const loss = Number(wo.process_loss_qty || 0);
                    const lossPct = qty > 0 ? ((loss / qty) * 100).toFixed(1) : '0.0';

                    return (
                      <TableRow key={wo.name} className={isCancelled ? 'opacity-60' : 'hover:bg-emerald-50/30'}>
                        <TableCell className='font-mono text-xs font-semibold'>{wo.name}</TableCell>
                        <TableCell>
                          <div className='font-medium'>{wo.item_name || wo.production_item}</div>
                          {wo.production_item && wo.item_name && (
                            <div className='font-mono text-[11px] text-muted-foreground'>
                              {wo.production_item}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className='text-right font-medium'>
                          {formatNumber(transferred)}
                        </TableCell>
                        <TableCell className='text-right font-medium'>
                          {formatNumber(produced)} / {formatNumber(qty)}
                        </TableCell>
                        <TableCell className='text-right'>
                          {loss > 0 ? (
                            <Badge
                              variant='outline'
                              className={
                                Number(lossPct) > 8
                                  ? 'border-red-300 bg-red-100 text-red-800'
                                  : 'border-amber-300 bg-amber-100 text-amber-900'
                              }
                            >
                              {formatNumber(loss)} ({lossPct}%)
                            </Badge>
                          ) : (
                            <span className='text-xs text-muted-foreground'>0 (0%)</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant='outline'
                            className={getManufactureBadgeClass(wo.status, wo.docstatus)}
                          >
                            {isCancelled ? 'Anulada' : translateStatus(wo.status || '')}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-right'>
                          <div className='inline-flex items-center justify-end gap-1.5'>
                            <Link
                              href={`/dashboard/produccion/fabricacion/detalle/${encodeURIComponent(wo.name)}`}
                            >
                              <Button variant='outline' size='sm' className='h-7 border-emerald-950/15 bg-white px-2.5 text-xs hover:bg-emerald-50/70'>
                                <IconEye className='mr-1 h-3.5 w-3.5' />
                                Ver
                              </Button>
                            </Link>

                            {canCreate && isSubmitted && wo.status !== 'Completed' && (
                              <Link
                                href={`/dashboard/produccion/fabricacion/nueva?work_order=${encodeURIComponent(wo.name)}`}
                              >
                                <Button
                                  size='sm'
                                  className='h-7 bg-emerald-700 px-2.5 text-xs text-white hover:bg-emerald-800'
                                >
                                  <IconBuildingFactory className='mr-1 h-3.5 w-3.5' />
                                  Fabricar
                                </Button>
                              </Link>
                            )}

                            {canCreateQualityPt && isSubmitted && produced > 0 && (
                              <Link
                                href={`/dashboard/produccion/calidad/nuevo?from_wo=${encodeURIComponent(wo.name)}`}
                              >
                                <Button
                                  variant='outline'
                                  size='sm'
                                  className='h-7 border-emerald-500/40 px-2 text-xs text-emerald-700 hover:bg-emerald-50'
                                  title='Continuar a Paso 7: Control de Calidad PT'
                                >
                                  <IconClipboardCheck className='mr-1 h-3.5 w-3.5' />
                                  Calidad PT
                                </Button>
                              </Link>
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
      </div>
    </PageContainer>
  );
}
