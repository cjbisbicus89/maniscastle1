'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  IconAlertTriangle,
  IconBan,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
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
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { Batch } from '@/features/compras/types/purchase.types';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';

type FefoStatus = 'EXPIRED' | 'EXPIRING_SOON' | 'VALID' | 'NO_DATE';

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
  if (diffDays < 0) {
    return {
      status: 'EXPIRED',
      label: `Vencido (${Math.abs(diffDays)}d)`,
      badgeClass: 'bg-red-100 text-red-800 border-red-300',
    };
  }
  if (diffDays === 0) {
    return {
      status: 'EXPIRED',
      label: 'Vence hoy',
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

export default function ListadoLotesPage() {
  const { t } = useTranslation(['purchases', 'common']);
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/compras/lotes/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canDelete = Boolean(hasLeadership && routePerm?.canDelete);

  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  // Filtros locales rápidos
  const [searchQuery, setSearchQuery] = useState('');
  const [fefoFilter, setFefoFilter] = useState<string>('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState<string>('ALL');

  // Toggle Activo / Cuarentena
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Modal Eliminar Lote con doble confirmación
  const [deleteTarget, setDeleteTarget] = useState<Batch | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);

  const loadBatches = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await purchaseManagementService.getBatches({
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

      if (fefoFilter !== 'ALL' && fefo.status !== fefoFilter) {
        return false;
      }
      if (availabilityFilter === 'ACTIVE' && isDisabled) return false;
      if (availabilityFilter === 'DISABLED' && !isDisabled) return false;
      if (availabilityFilter === 'IN_STOCK' && Number(batch.batch_qty || 0) <= 0) return false;

      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        batch.name?.toLowerCase().includes(q) ||
        batch.batch_id?.toLowerCase().includes(q) ||
        batch.item?.toLowerCase().includes(q) ||
        batch.item_name?.toLowerCase().includes(q) ||
        batch.supplier?.toLowerCase().includes(q)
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

  const handleToggleDisabled = async (batch: Batch) => {
    const currentlyDisabled = Boolean(batch.disabled);
    const nextDisabled = currentlyDisabled ? 0 : 1;
    setTogglingId(batch.name);
    setError(null);
    setSuccessMsg(null);
    try {
      await purchaseManagementService.updateBatch(batch.name, { disabled: nextDisabled });
      setSuccessMsg(
        nextDisabled === 1
          ? `Lote ${batch.name} puesto en Cuarentena / Inactivo.`
          : `Lote ${batch.name} reactivado y disponible para consumo.`
      );
      await loadBatches(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo cambiar el estado del lote.');
    } finally {
      setTogglingId(null);
    }
  };

  const openDeleteModal = (batch: Batch) => {
    setDeleteTarget(batch);
    setDeleteConfirmId('');
    setDeleteModalError(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteConfirmId.trim() !== deleteTarget.name) return;

    setDeleting(true);
    setDeleteModalError(null);
    setSuccessMsg(null);
    try {
      await purchaseManagementService.deleteBatch(deleteTarget.name);
      setSuccessMsg(`Lote ${deleteTarget.name} eliminado correctamente.`);
      setDeleteTarget(null);
      await loadBatches(currentPage);
    } catch (err: any) {
      setDeleteModalError(
        err?.message ||
          'No se puede eliminar este lote porque tiene movimientos o existencias vinculadas en ERPNext. Usa la opción Cuarentena / Desactivar en su lugar.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className='space-y-5 p-6'>
      {/* Cabecera */}
      <div className='flex flex-col justify-between gap-4 sm:flex-row sm:items-center'>
        <div>
          <div className='flex flex-wrap items-center gap-2'>
            <IconKey className='h-6 w-6 text-purple-600' />
            <h1 className='text-2xl font-bold'>{t('batch.list_title')}</h1>
            {canDelete && (
              <Badge
                variant='outline'
                className='gap-1 border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700'
              >
                <IconShieldCheck className='h-3.5 w-3.5' />
                Gestión protegida ({activeRole?.name})
              </Badge>
            )}
          </div>
          <p className='text-sm text-muted-foreground'>
            Paso 5 del flujo de Compras — Trazabilidad de lotes de materia prima, control FEFO por vencimiento y estado de disponibilidad / cuarentena.
          </p>
        </div>

        <div className='flex flex-wrap gap-2'>
          <Button onClick={() => loadBatches(currentPage)} variant='outline' size='sm'>
            <IconRefresh className='mr-2 h-4 w-4' /> {t('common:refresh')}
          </Button>
          {canCreate && (
            <Link href='/dashboard/compras/lotes/nuevo'>
              <Button size='sm'>
                <IconPlus className='mr-2 h-4 w-4' /> {t('batch.new_title')}
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Barra de búsqueda y filtros FEFO */}
      <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <div className='relative w-full sm:w-80'>
          <IconSearch className='absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
          <Input
            placeholder='Buscar por lote, producto o proveedor...'
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className='pl-9'
          />
        </div>

        <div className='flex flex-wrap items-center gap-2'>
          <span className='text-xs text-muted-foreground'>FEFO:</span>
          <select
            className='flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm'
            value={fefoFilter}
            onChange={(e) => setFefoFilter(e.target.value)}
          >
            <option value='ALL'>Todos</option>
            <option value='EXPIRED'>Vencidos</option>
            <option value='EXPIRING_SOON'>Próximos (≤30 días)</option>
            <option value='VALID'>Vigentes</option>
            <option value='NO_DATE'>Sin fecha</option>
          </select>

          <span className='ml-1 text-xs text-muted-foreground'>Estado:</span>
          <select
            className='flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm'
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
          <div className='overflow-x-auto rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className='w-[170px]'>{t('batch.batch_id')}</TableHead>
                  <TableHead>{t('batch.item_name')}</TableHead>
                  <TableHead className='text-right'>{t('batch.batch_qty')}</TableHead>
                  <TableHead>{t('batch.expiry_date')}</TableHead>
                  <TableHead>FEFO</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className='text-right'>{t('common:actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBatches.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className='py-8 text-center text-sm text-muted-foreground'>
                      No hay lotes de materia prima con ese filtro en esta página.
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
                          <div className='font-medium'>{batch.item_name || batch.item}</div>
                          {batch.item && batch.item_name && (
                            <div className='font-mono text-[11px] text-muted-foreground'>
                              {batch.item}
                            </div>
                          )}
                        </TableCell>
                        <FormattedTableCell value={batch.batch_qty} decimals={2} />
                        <TableCell>{batch.expiry_date || '-'}</TableCell>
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
                          <div className='flex flex-wrap items-center justify-end gap-1.5'>
                            <Link
                              href={`/dashboard/compras/lotes/detalle/${encodeURIComponent(batch.name)}`}
                            >
                              <Button variant='outline' size='sm' className='h-8 px-2.5'>
                                <IconEye className='mr-1 h-3.5 w-3.5' />
                                {t('common:view')}
                              </Button>
                            </Link>

                            {canEdit && (
                              <>
                                <Link
                                  href={`/dashboard/compras/lotes/actualizar/${encodeURIComponent(batch.name)}`}
                                >
                                  <Button variant='outline' size='sm' className='h-8 px-2.5'>
                                    <IconEdit className='mr-1 h-3.5 w-3.5' />
                                    {t('common:edit')}
                                  </Button>
                                </Link>
                                <Button
                                  variant='outline'
                                  size='sm'
                                  className='h-8 px-2.5'
                                  disabled={togglingId === batch.name}
                                  onClick={() => handleToggleDisabled(batch)}
                                  title={
                                    isDisabled
                                      ? 'Reactivar lote para uso'
                                      : 'Poner lote en cuarentena / inactivo'
                                  }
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
                                variant='destructive'
                                size='sm'
                                className='h-8 px-2.5'
                                onClick={() => openDeleteModal(batch)}
                                title='Eliminar lote sin movimientos vinculados (requiere confirmación)'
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
            <div className='flex flex-col items-center justify-between gap-2 sm:flex-row'>
              <div className='text-sm text-muted-foreground'>
                Mostrando {(currentPage - 1) * pageSize + 1} a{' '}
                {Math.min(currentPage * pageSize, total)} de {total} registros
              </div>
              <div className='flex items-center gap-2'>
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1 || loading}
                >
                  <IconChevronLeft className='h-4 w-4' />
                </Button>
                <span className='text-sm'>
                  Página {currentPage} de {totalPages}
                </span>
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages || loading}
                >
                  <IconChevronRight className='h-4 w-4' />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal Doble Confirmación para Eliminar Lote */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Eliminar Lote de Materia Prima
            </DialogTitle>
            <DialogDescription>
              Solo es posible eliminar lotes que no tengan movimientos de inventario ni inspecciones
              vinculadas en ERPNext. Si el lote ya tiene historial, utiliza{' '}
              <strong>Cuarentena</strong>.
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
  );
}
