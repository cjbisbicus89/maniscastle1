'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  IconAlertTriangle,
  IconBan,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconEdit,
  IconEye,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconShieldCheck,
  IconTrash,
  IconTruckDelivery,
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
import { StockEntryManufacture } from '@/features/produccion/types/production.types';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';

const SALIDA_CANCEL_PRESET_REASONS = [
  'Error en cantidades de materia prima transferida',
  'Lote FEFO seleccionado incorrectamente',
  'Orden de fabricación asociada fue reprogramada o anulada',
  'Salida de material registrada por duplicado',
  'Error de almacén origen o destino (WIP)',
  'Otro motivo',
];

const PURPOSE_LABELS: Record<string, string> = {
  'Material Transfer for Manufacture': 'Transferencia MP a Planta',
  Manufacture: 'Fabricación (Producto Terminado)',
  'Material Consumption for Manufacture': 'Consumo de Materia Prima',
  'Material Issue': 'Salida de Material',
  'Material Transfer': 'Traslado de Inventario',
  'Material Receipt': 'Entrada de Inventario',
};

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

function getDocBadge(docstatus: number): { label: string; cls: string } {
  if (docstatus === 2) {
    return { label: 'Anulada', cls: 'bg-red-100 text-red-800 border-red-300' };
  }
  if (docstatus === 1) {
    return { label: 'Confirmada', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
  }
  return { label: 'Borrador', cls: 'bg-slate-100 text-slate-700 border-slate-300' };
}

export default function SalidasListadoPage() {
  const { t } = useTranslation(['production', 'common']);
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/produccion/salidas/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canCancel = Boolean(hasLeadership && (routePerm?.canDelete || routePerm?.canEdit));
  const canDeleteDraft = Boolean(hasLeadership && routePerm?.canDelete);

  const [stockEntries, setStockEntries] = useState<StockEntryManufacture[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [purposeFilter, setPurposeFilter] = useState<string>('ALL');
  const [docStatusFilter, setDocStatusFilter] = useState<string>('ALL');

  // Modales
  const [submitTarget, setSubmitTarget] = useState<StockEntryManufacture | null>(null);
  const [submittingDraft, setSubmittingDraft] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<StockEntryManufacture | null>(null);
  const [cancelPreset, setCancelPreset] = useState(SALIDA_CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<StockEntryManufacture | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadStockEntries = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getStockEntriesManufacture({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });

      if (response.success && response.data) {
        setStockEntries(response.data.data || []);
        setTotal(response.data.total || 0);
      } else if (Array.isArray(response)) {
        setStockEntries(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setStockEntries(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStockEntries(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredEntries = useMemo(() => {
    return stockEntries.filter((entry) => {
      if (purposeFilter !== 'ALL' && entry.purpose !== purposeFilter) return false;
      if (docStatusFilter !== 'ALL' && String(entry.docstatus) !== docStatusFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        entry.name?.toLowerCase().includes(q) ||
        entry.purpose?.toLowerCase().includes(q) ||
        entry.work_order?.toLowerCase().includes(q)
      );
    });
  }, [stockEntries, searchQuery, purposeFilter, docStatusFilter]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadStockEntries(newPage);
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
      await productionManagementService.submitStockEntryManufacture(submitTarget.name);
      setSuccessMsg(`Salida de material ${submitTarget.name} confirmada en inventario.`);
      setSubmitTarget(null);
      await loadStockEntries(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo confirmar la salida de material.');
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
      await productionManagementService.cancelStockEntryManufacture(
        cancelTarget.name,
        effectiveCancelReason.trim()
      );
      setSuccessMsg(
        `Salida ${cancelTarget.name} anulada correctamente. Motivo registrado: "${effectiveCancelReason.trim()}".`
      );
      setCancelTarget(null);
      await loadStockEntries(currentPage);
    } catch (err: any) {
      setCancelModalError(err?.message || 'No se pudo anular el movimiento en ERPNext.');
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
      await productionManagementService.deleteStockEntryManufacture(deleteTarget.name);
      setSuccessMsg(`Borrador ${deleteTarget.name} eliminado correctamente.`);
      setDeleteTarget(null);
      await loadStockEntries(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo eliminar el borrador.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className='space-y-5 p-6'>
      <div className='flex flex-col justify-between gap-4 sm:flex-row sm:items-center'>
        <div>
          <div className='flex flex-wrap items-center gap-2'>
            <IconTruckDelivery className='h-6 w-6 text-amber-600' />
            <h1 className='text-2xl font-bold'>Salidas de Material MP</h1>
            {canCancel && (
              <Badge
                variant='outline'
                className='gap-1 border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700'
              >
                <IconShieldCheck className='h-3.5 w-3.5' />
                Anulación habilitada ({activeRole?.name})
              </Badge>
            )}
          </div>
          <p className='text-sm text-muted-foreground'>
            Paso 4 de Producción — Transferencia y consumo de materia prima hacia planta (Stock Entry).
          </p>
        </div>

        <div className='flex flex-wrap gap-2'>
          <Button onClick={() => loadStockEntries(currentPage)} variant='outline' size='sm'>
            <IconRefresh className='mr-2 h-4 w-4' /> {t('common:refresh')}
          </Button>
          {canCreate && (
            <Link href='/dashboard/produccion/salidas/nueva'>
              <Button size='sm'>
                <IconPlus className='mr-2 h-4 w-4' /> Nueva Salida MP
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
            placeholder='Buscar por ID de movimiento u Orden de Fabricación...'
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className='pl-9'
          />
        </div>

        <div className='flex flex-wrap items-center gap-2'>
          <span className='text-xs text-muted-foreground'>Propósito:</span>
          <select
            className='flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm'
            value={purposeFilter}
            onChange={(e) => setPurposeFilter(e.target.value)}
          >
            <option value='ALL'>Todos</option>
            <option value='Material Transfer for Manufacture'>Transferencia MP a Planta</option>
            <option value='Manufacture'>Fabricación (PT)</option>
            <option value='Material Consumption for Manufacture'>Consumo MP</option>
            <option value='Material Issue'>Salida de Material</option>
          </select>

          <span className='ml-1 text-xs text-muted-foreground'>Estado:</span>
          <select
            className='flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm'
            value={docStatusFilter}
            onChange={(e) => setDocStatusFilter(e.target.value)}
          >
            <option value='ALL'>Todos</option>
            <option value='1'>Confirmada</option>
            <option value='0'>Borrador</option>
            <option value='2'>Anulada</option>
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
                  <TableHead className='w-[180px]'>ID Movimiento</TableHead>
                  <TableHead>Propósito</TableHead>
                  <TableHead>Orden de Fabricación</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className='text-right'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEntries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className='py-8 text-center text-sm text-muted-foreground'>
                      No hay salidas de material con ese filtro en esta página.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredEntries.map((entry) => {
                    const isCancelled = entry.docstatus === 2;
                    const isDraft = entry.docstatus === 0;
                    const isSubmitted = entry.docstatus === 1;
                    const badge = getDocBadge(entry.docstatus);

                    return (
                      <TableRow key={entry.name} className={isCancelled ? 'opacity-60' : ''}>
                        <TableCell className='font-mono text-xs font-semibold'>
                          {entry.name}
                        </TableCell>
                        <TableCell>
                          {PURPOSE_LABELS[entry.purpose] || entry.purpose || '-'}
                        </TableCell>
                        <TableCell className='font-mono text-xs'>
                          {entry.work_order ? (
                            <Link
                              href={`/dashboard/produccion/ordenes/detalle/${encodeURIComponent(entry.work_order)}`}
                              className='text-primary underline-offset-2 hover:underline'
                            >
                              {entry.work_order}
                            </Link>
                          ) : (
                            '-'
                          )}
                        </TableCell>
                        <TableCell>{entry.posting_date || '-'}</TableCell>
                        <TableCell>
                          <Badge variant='outline' className={badge.cls}>
                            {badge.label}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-right'>
                          <div className='flex flex-wrap items-center justify-end gap-1.5'>
                            <Link
                              href={`/dashboard/produccion/salidas/detalle/${encodeURIComponent(entry.name)}`}
                            >
                              <Button variant='outline' size='sm' className='h-8 px-2.5'>
                                <IconEye className='mr-1 h-3.5 w-3.5' />
                                Ver
                              </Button>
                            </Link>

                            {canEdit && isDraft && (
                              <>
                                <Link
                                  href={`/dashboard/produccion/salidas/actualizar/${encodeURIComponent(entry.name)}`}
                                >
                                  <Button variant='outline' size='sm' className='h-8 px-2.5'>
                                    <IconEdit className='mr-1 h-3.5 w-3.5' />
                                    Editar
                                  </Button>
                                </Link>
                                <Button
                                  size='sm'
                                  className='h-8 px-2.5'
                                  onClick={() => setSubmitTarget(entry)}
                                >
                                  <IconCheck className='mr-1 h-3.5 w-3.5' />
                                  Confirmar
                                </Button>
                              </>
                            )}

                            {canCancel && isSubmitted && (
                              <Button
                                variant='destructive'
                                size='sm'
                                className='h-8 px-2.5'
                                onClick={() => {
                                  setCancelTarget(entry);
                                  setCancelPreset(SALIDA_CANCEL_PRESET_REASONS[0]);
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
                                variant='destructive'
                                size='sm'
                                className='h-8 px-2.5'
                                onClick={() => setDeleteTarget(entry)}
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

      {/* Modal Confirmar Salida */}
      <Dialog open={Boolean(submitTarget)} onOpenChange={(open) => !open && setSubmitTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-emerald-700'>
              <IconCheck className='h-5 w-5' />
              Confirmar Salida de Material
            </DialogTitle>
            <DialogDescription>
              Al confirmar <strong>{submitTarget?.name}</strong>, ERPNext descontará los lotes MP de
              bodega y los registrará en planta (<code>docstatus = 1</code>).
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
              {submittingDraft ? 'Confirmando...' : 'Confirmar Salida'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Anular Salida */}
      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Anular Salida de Material
            </DialogTitle>
            <DialogDescription>
              Esta acción revertirá el movimiento de inventario (<strong>docstatus = 2</strong>) en
              ERPNext bajo auditoría del rol <strong>{activeRole?.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          {cancelTarget && (
            <div className='space-y-4 py-1'>
              <div className='space-y-1.5'>
                <Label htmlFor='salida-cancel-preset'>Motivo principal de anulación *</Label>
                <select
                  id='salida-cancel-preset'
                  className='flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm'
                  value={cancelPreset}
                  onChange={(e) => setCancelPreset(e.target.value)}
                >
                  {SALIDA_CANCEL_PRESET_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='salida-cancel-details'>
                  Observación / detalle{' '}
                  {cancelPreset === 'Otro motivo' ? '(obligatorio)' : '(opcional)'}
                </Label>
                <Input
                  id='salida-cancel-details'
                  placeholder='Ej: Se reasigna lote MP más próximo a vencer...'
                  value={cancelDetails}
                  onChange={(e) => setCancelDetails(e.target.value)}
                />
              </div>

              <div className='space-y-1.5'>
                <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                  Para confirmar, escribe exactamente el ID del movimiento:{' '}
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
            <DialogTitle className='text-red-700'>Eliminar Borrador de Salida</DialogTitle>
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
  );
}
