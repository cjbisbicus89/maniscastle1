'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  IconBuildingFactory,
  IconChevronLeft,
  IconChevronRight,
  IconClipboardCheck,
  IconEye,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconShieldCheck,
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

  return (
    <div className='space-y-5 p-6'>
      <div className='flex flex-col justify-between gap-4 sm:flex-row sm:items-center'>
        <div>
          <div className='flex flex-wrap items-center gap-2'>
            <IconBuildingFactory className='h-6 w-6 text-orange-600' />
            <h1 className='text-2xl font-bold'>Fabricación y Control de Merma</h1>
          </div>
          <p className='text-sm text-muted-foreground'>
            Paso 6 de Producción — Cierre productivo (Manufacture), rendimiento real vs merma y enlace a Control de Calidad PT.
          </p>
        </div>

        <div className='flex flex-wrap gap-2'>
          <Button onClick={() => loadWorkOrders(currentPage)} variant='outline' size='sm'>
            <IconRefresh className='mr-2 h-4 w-4' /> {t('common:refresh')}
          </Button>
          {canCreate && (
            <Link href='/dashboard/produccion/fabricacion/nueva'>
              <Button size='sm'>
                <IconPlus className='mr-2 h-4 w-4' /> Registrar Fabricación
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Búsqueda y filtros */}
      <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <div className='relative w-full sm:w-80'>
          <IconSearch className='absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
          <Input
            placeholder='Buscar por Orden de Fabricación o producto...'
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className='pl-9'
          />
        </div>

        <div className='flex flex-wrap items-center gap-2'>
          <span className='text-xs text-muted-foreground'>Estado:</span>
          <select
            className='flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm'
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

      {error && (
        <Alert variant='destructive'>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className='py-8 text-center text-sm text-muted-foreground'>{t('common:loading')}</div>
      ) : (
        <>
          <div className='overflow-x-auto rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className='w-[170px]'>Orden de Fabricación</TableHead>
                  <TableHead>Producto Terminado</TableHead>
                  <TableHead className='text-right'>Transferido MP</TableHead>
                  <TableHead className='text-right'>Producido / Meta</TableHead>
                  <TableHead className='text-right'>Merma Real</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className='text-right'>Acciones</TableHead>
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
                      <TableRow key={wo.name} className={isCancelled ? 'opacity-60' : ''}>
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
                          <div className='flex flex-wrap items-center justify-end gap-1.5'>
                            <Link
                              href={`/dashboard/produccion/fabricacion/detalle/${encodeURIComponent(wo.name)}`}
                            >
                              <Button variant='outline' size='sm' className='h-8 px-2.5'>
                                <IconEye className='mr-1 h-3.5 w-3.5' />
                                Ver
                              </Button>
                            </Link>

                            {canCreate && isSubmitted && wo.status !== 'Completed' && (
                              <Link
                                href={`/dashboard/produccion/fabricacion/nueva?work_order=${encodeURIComponent(wo.name)}`}
                              >
                                <Button size='sm' className='h-8 px-2.5'>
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
                                  className='h-8 border-emerald-500/40 px-2.5 text-emerald-700 hover:bg-emerald-50'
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
            <div className='flex flex-col items-center justify-between gap-2 sm:flex-row'>
              <div className='text-sm text-muted-foreground'>
                Mostrando {(currentPage - 1) * pageSize + 1} a{' '}
                {Math.min(currentPage * pageSize, total)} de {total} registros
              </div>
              <div className='flex items-center gap-2'>
                <Button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1 || loading}
                  variant='outline'
                  size='sm'
                >
                  <IconChevronLeft className='h-4 w-4' />
                </Button>
                <span className='text-sm'>
                  Página {currentPage} de {totalPages}
                </span>
                <Button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage >= totalPages || loading}
                  variant='outline'
                  size='sm'
                >
                  <IconChevronRight className='h-4 w-4' />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
