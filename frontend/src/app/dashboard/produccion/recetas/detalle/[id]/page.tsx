'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconBan,
  IconCheck,
  IconClipboardList,
  IconEdit,
  IconFileText,
  IconLoader,
  IconShieldCheck,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { formatNumber } from '@/lib/utils';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { BOM } from '@/features/produccion/types/production.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';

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

export default function DetalleRecetaPage() {
  const { t } = useTranslation(['production', 'common']);
  const { translateStatus } = useStatusTranslation();
  const { activeRole, getPermissionForPath } = useDynamicMenu();
  const params = useParams();
  const router = useRouter();

  const routePerm = getPermissionForPath('/dashboard/produccion/recetas/listado');
  const workOrderPerm = getPermissionForPath('/dashboard/produccion/ordenes/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canEdit = Boolean(routePerm?.canEdit);
  const canCancel = Boolean(hasLeadership && (routePerm?.canDelete || routePerm?.canEdit));
  const canDeleteDraft = Boolean(hasLeadership && routePerm?.canDelete);
  const canCreateWorkOrder = Boolean(workOrderPerm?.canCreate || workOrderPerm?.canView);

  const bomId = decodeURIComponent(String(params.id || ''));

  const [bom, setBom] = useState<BOM | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Modales
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelPreset, setCancelPreset] = useState(BOM_CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const loadBOM = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getBOM(bomId);
      if (response.success && response.data) {
        setBom(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar receta');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBOM();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bomId]);

  const effectiveCancelReason = useMemo(() => {
    const extra = cancelDetails.trim();
    if (cancelPreset === 'Otro motivo') return extra;
    return extra ? `${cancelPreset} — ${extra}` : cancelPreset;
  }, [cancelPreset, cancelDetails]);

  const handleSubmit = async () => {
    if (!bom) return;
    try {
      setActionLoading('submit');
      setError(null);
      setSuccessMsg(null);
      await productionManagementService.submitBOM(bom.name);
      setSuccessMsg(`Receta ${bom.name} aprobada y activa en el sistema.`);
      await loadBOM();
    } catch (err: any) {
      setError(err?.message || 'Error al aprobar receta');
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!bom) return;
    if (cancelConfirmId.trim() !== bom.name) return;
    if (effectiveCancelReason.trim().length < 6) {
      setCancelModalError('Indica un motivo de anulación (mínimo 6 caracteres).');
      return;
    }
    try {
      setActionLoading('cancel');
      setCancelModalError(null);
      setSuccessMsg(null);
      await productionManagementService.cancelBOM(bom.name, effectiveCancelReason.trim());
      setCancelModalOpen(false);
      setSuccessMsg(
        `Receta ${bom.name} anulada correctamente. Motivo registrado: "${effectiveCancelReason.trim()}".`
      );
      await loadBOM();
    } catch (err: any) {
      setCancelModalError(err?.message || 'No se pudo anular la receta en el sistema.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!bom) return;
    try {
      setActionLoading('delete');
      setError(null);
      await productionManagementService.deleteBOM(bom.name);
      router.push('/dashboard/produccion/recetas/listado');
    } catch (err: any) {
      setError(err?.message || 'Error al eliminar receta');
      setDeleteModalOpen(false);
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className='flex justify-center p-10'>
        <IconLoader className='h-8 w-8 animate-spin text-muted-foreground' />
      </div>
    );
  }

  if (!bom) {
    return (
      <div className='p-3 sm:p-4 lg:p-6'>
        <Alert variant='destructive'>
          <AlertDescription>{error || 'Receta no encontrada'}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const isCancelled = bom.docstatus === 2 || bom.status === 'Cancelled';
  const isDraft = bom.docstatus === 0 || bom.status === 'Draft';
  const isSubmitted = !isCancelled && !isDraft;

  return (
    <div className='w-full space-y-4 p-3 sm:p-4 lg:p-6'>
      {/* Cabecera ejecutiva blanca */}
      <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center lg:justify-between'>
        <div className='flex flex-wrap items-center gap-3'>
          <Link href='/dashboard/produccion/recetas/listado'>
            <Button variant='outline' size='sm' className='h-9 gap-1.5 whitespace-nowrap border-emerald-950/15 bg-white hover:bg-emerald-50/70'>
              <IconArrowLeft className='h-4 w-4' /> Volver
            </Button>
          </Link>
          <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
            <IconFileText className='h-4 w-4' />
          </span>
          <div className='flex flex-wrap items-center gap-2'>
            <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
              Receta (BOM): {bom.name}
            </h1>
            <Badge
              variant='outline'
              className={
                isCancelled
                  ? 'border-red-300 bg-red-100 text-red-800'
                  : isDraft
                    ? 'border-slate-300 bg-slate-100 text-slate-700'
                    : 'border-emerald-300 bg-emerald-100 text-emerald-800'
              }
            >
              {isCancelled ? 'Anulada' : isDraft ? 'Borrador' : translateStatus(bom.status || 'Active')}
            </Badge>
            {Boolean(bom.is_default) && (
              <Badge variant='outline' className='border-emerald-200 bg-emerald-50 text-emerald-800'>
                Principal
              </Badge>
            )}
          </div>
        </div>

        <div className='flex shrink-0 flex-wrap items-center gap-2'>
          {isDraft && canEdit && (
            <>
              <Button
                size='sm'
                onClick={handleSubmit}
                disabled={Boolean(actionLoading)}
                className='h-9 gap-1.5 whitespace-nowrap bg-emerald-700 text-white hover:bg-emerald-800'
              >
                <IconCheck className='h-4 w-4' />
                {actionLoading === 'submit' ? 'Aprobando...' : 'Aprobar Receta'}
              </Button>
              <Link href={`/dashboard/produccion/recetas/actualizar/${encodeURIComponent(bom.name)}`}>
                <Button variant='outline' size='sm' disabled={Boolean(actionLoading)} className='h-9 gap-1.5 whitespace-nowrap bg-white'>
                  <IconEdit className='h-4 w-4' /> Editar
                </Button>
              </Link>
            </>
          )}

          {isDraft && canDeleteDraft && (
            <Button
              variant='outline'
              size='sm'
              onClick={() => setDeleteModalOpen(true)}
              disabled={Boolean(actionLoading)}
              className='h-9 gap-1.5 whitespace-nowrap border-red-200 bg-white text-red-700 hover:bg-red-50'
            >
              <IconTrash className='h-4 w-4' /> Eliminar
            </Button>
          )}

          {isSubmitted && canCreateWorkOrder && (
            <Link href={`/dashboard/produccion/ordenes/nueva?from_bom=${encodeURIComponent(bom.name)}`}>
              <Button
                variant='outline'
                size='sm'
                className='h-9 gap-1.5 whitespace-nowrap border-blue-200 bg-white text-blue-700 hover:bg-blue-50'
              >
                <IconClipboardList className='h-4 w-4' /> Crear Orden de Fabricación
              </Button>
            </Link>
          )}

          {isSubmitted && canCancel && (
            <Button
              variant='outline'
              size='sm'
              onClick={() => {
                setCancelPreset(BOM_CANCEL_PRESET_REASONS[0]);
                setCancelDetails('');
                setCancelConfirmId('');
                setCancelModalError(null);
                setCancelModalOpen(true);
              }}
              disabled={Boolean(actionLoading)}
              className='h-9 gap-1.5 whitespace-nowrap border-red-200 bg-white text-red-700 hover:bg-red-50'
            >
              <IconBan className='h-4 w-4' /> Anular Receta
            </Button>
          )}
        </div>
      </div>

      {isCancelled && (
        <Alert variant='destructive'>
          <IconAlertTriangle className='h-4 w-4' />
          <AlertDescription>
            Esta receta (BOM) fue <strong>anulada (docstatus = 2)</strong> en el sistema y se muestra
            únicamente en modo de consulta histórica.
          </AlertDescription>
        </Alert>
      )}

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

      <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
        <CardHeader className='border-b border-emerald-950/10 pb-3.5'>
          <CardTitle className='text-base font-semibold'>Información de la Fórmula</CardTitle>
        </CardHeader>
        <CardContent className='space-y-6 pt-5'>
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            <div>
              <p className='text-sm text-muted-foreground'>Producto Terminado</p>
              <p className='font-semibold'>{bom.item_name || bom.item}</p>
              <p className='font-mono text-xs text-muted-foreground'>{bom.item}</p>
            </div>
            <div>
              <p className='text-sm text-muted-foreground'>Cantidad Base</p>
              <p className='font-semibold'>
                {formatNumber(bom.quantity)} {bom.uom}
              </p>
            </div>
            <div>
              <p className='text-sm text-muted-foreground'>Merma Esperada</p>
              <p className='font-semibold'>
                {bom.process_loss_percentage !== undefined
                  ? `${formatNumber(bom.process_loss_percentage)}%`
                  : '0%'}
              </p>
            </div>
            <div>
              <p className='text-sm text-muted-foreground'>Operaciones en Planta</p>
              <p className='font-semibold'>{Boolean(bom.with_operations) ? 'Sí' : 'No'}</p>
            </div>
          </div>

          <div>
            <h3 className='mb-3 font-semibold'>Materias Primas / Componentes ({bom.items?.length || 0})</h3>
            <div className='rounded-md border'>
              {bom.items && bom.items.length > 0 ? (
                bom.items.map((item, index) => (
                  <div key={index} className='border-b p-4 last:border-b-0'>
                    <div className='grid grid-cols-2 gap-4 sm:grid-cols-4'>
                      <div>
                        <p className='text-xs text-muted-foreground'>Código</p>
                        <p className='font-mono text-sm font-medium'>{item.item_code}</p>
                      </div>
                      <div>
                        <p className='text-xs text-muted-foreground'>Material</p>
                        <p className='text-sm font-medium'>{item.item_name || '-'}</p>
                      </div>
                      <div>
                        <p className='text-xs text-muted-foreground'>Cantidad</p>
                        <p className='text-sm font-semibold'>{formatNumber(item.qty)}</p>
                      </div>
                      <div>
                        <p className='text-xs text-muted-foreground'>UOM</p>
                        <p className='text-sm font-medium'>{item.uom || '-'}</p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className='p-4 text-sm text-muted-foreground'>{t('no_items')}</div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Modal Anulación BOM */}
      <Dialog open={cancelModalOpen} onOpenChange={(open) => !open && setCancelModalOpen(false)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Anular Receta (BOM)
            </DialogTitle>
            <DialogDescription>
              Esta acción marcará <strong>{bom.name}</strong> como{' '}
              <strong>Anulada (docstatus = 2)</strong> en el sistema bajo auditoría del rol{' '}
              <strong>{activeRole?.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className='space-y-4 py-1'>
            <div className='space-y-1.5'>
              <Label htmlFor='detail-bom-preset'>Motivo principal de anulación *</Label>
              <select
                id='detail-bom-preset'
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
              <Label htmlFor='detail-bom-details'>
                Observación / detalle{' '}
                {cancelPreset === 'Otro motivo' ? '(obligatorio)' : '(opcional)'}
              </Label>
              <Input
                id='detail-bom-details'
                placeholder='Ej: Se emite versión v2 con ajuste de receta...'
                value={cancelDetails}
                onChange={(e) => setCancelDetails(e.target.value)}
              />
            </div>

            <div className='space-y-1.5'>
              <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                Para confirmar, escribe exactamente el ID de la receta:{' '}
                <span className='select-all font-mono font-bold'>{bom.name}</span>
              </div>
              <Input
                placeholder={bom.name}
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

          <DialogFooter className='gap-2 sm:gap-0'>
            <Button
              type='button'
              variant='outline'
              onClick={() => setCancelModalOpen(false)}
              disabled={actionLoading === 'cancel'}
            >
              Volver
            </Button>
            <Button
              type='button'
              variant='destructive'
              onClick={handleConfirmCancel}
              disabled={
                actionLoading === 'cancel' ||
                cancelConfirmId.trim() !== bom.name ||
                effectiveCancelReason.trim().length < 6
              }
            >
              <IconBan className='mr-1.5 h-4 w-4' />
              {actionLoading === 'cancel' ? 'Anulando...' : 'Confirmar Anulación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Eliminar Borrador */}
      <Dialog open={deleteModalOpen} onOpenChange={(open) => !open && setDeleteModalOpen(false)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='text-red-700'>Eliminar Borrador de Receta</DialogTitle>
            <DialogDescription>
              ¿Deseas eliminar el borrador <strong>{bom.name}</strong>? Esta acción no se puede
              deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className='gap-2 sm:gap-0'>
            <Button
              variant='outline'
              onClick={() => setDeleteModalOpen(false)}
              disabled={actionLoading === 'delete'}
            >
              Cancelar
            </Button>
            <Button
              variant='destructive'
              onClick={handleConfirmDelete}
              disabled={actionLoading === 'delete'}
            >
              <IconTrash className='mr-1.5 h-4 w-4' />
              {actionLoading === 'delete' ? 'Eliminando...' : 'Eliminar Borrador'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
