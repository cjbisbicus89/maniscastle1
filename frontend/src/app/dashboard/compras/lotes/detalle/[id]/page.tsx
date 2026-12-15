'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconBan,
  IconCheck,
  IconEdit,
  IconKey,
  IconLoader,
  IconPower,
  IconShieldCheck,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import Link from 'next/link';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import type { Batch } from '@/features/compras/types/purchase.types';
import { formatNumber } from '@/lib/utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';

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

function getFefoAlert(expiryDate?: string): {
  level: 'expired' | 'warning' | 'ok' | 'none';
  label: string;
  badgeClass: string;
  message?: string;
} {
  if (!expiryDate) {
    return {
      level: 'none',
      label: 'Sin vencimiento',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-300',
    };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${expiryDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(exp.getTime())) {
    return {
      level: 'none',
      label: 'Sin vencimiento',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-300',
    };
  }
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) {
    return {
      level: 'expired',
      label: diffDays === 0 ? 'Vence hoy' : `Vencido (${Math.abs(diffDays)}d)`,
      badgeClass: 'bg-red-100 text-red-800 border-red-300',
      message:
        'Alerta FEFO: Este lote superó su fecha de vencimiento. Se recomienda ponerlo en Cuarentena y no despacharlo a producción.',
    };
  }
  if (diffDays <= 30) {
    return {
      level: 'warning',
      label: `Vence en ${diffDays}d`,
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
      message: `Prioridad FEFO: Este lote vence en ${diffDays} día(s). Prioriza su consumo en planta.`,
    };
  }
  return {
    level: 'ok',
    label: `Vigente (${diffDays}d)`,
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  };
}

export default function DetalleLotePage() {
  const { t } = useTranslation(['purchases', 'common']);
  const { activeRole, getPermissionForPath } = useDynamicMenu();
  const params = useParams();
  const router = useRouter();

  const routePerm = getPermissionForPath('/dashboard/compras/lotes/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canEdit = Boolean(routePerm?.canEdit);
  const canDelete = Boolean(hasLeadership && routePerm?.canDelete);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [batch, setBatch] = useState<Batch | null>(null);

  // Modal Eliminar Lote con doble confirmación
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState('');
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);

  const batchId = decodeURIComponent(String(params.id || ''));

  useEffect(() => {
    loadBatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchId]);

  const loadBatch = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await purchaseManagementService.getBatch(batchId);
      if (response.success) {
        setBatch(response.data);
      } else {
        setError(response.message || t('batch.error_load'));
      }
    } catch {
      setError(t('batch.error_load'));
    } finally {
      setLoading(false);
    }
  };

  const handleToggleDisabled = async () => {
    if (!batch) return;
    const currentlyDisabled = Boolean(batch.disabled);
    const nextDisabled = currentlyDisabled ? 0 : 1;
    setActionLoading('toggle');
    setError(null);
    setSuccessMsg(null);
    try {
      await purchaseManagementService.updateBatch(batch.name, { disabled: nextDisabled });
      setSuccessMsg(
        nextDisabled === 1
          ? `Lote ${batch.name} puesto en Cuarentena / Inactivo.`
          : `Lote ${batch.name} reactivado y disponible para uso.`
      );
      await loadBatch();
    } catch (err: any) {
      setError(err?.message || 'No se pudo actualizar el estado del lote.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!batch) return;
    if (deleteConfirmId.trim() !== batch.name) return;

    setActionLoading('delete');
    setDeleteModalError(null);
    try {
      await purchaseManagementService.deleteBatch(batch.name);
      router.push('/dashboard/compras/lotes/listado');
    } catch (err: any) {
      setDeleteModalError(
        err?.message ||
          'No se puede eliminar este lote porque tiene transacciones vinculadas en ERPNext. Ponlo en Cuarentena para bloquear su uso.'
      );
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

  if (!batch) {
    return (
      <div className='p-6'>
        <Alert variant='destructive'>
          <AlertDescription>{error || t('batch.not_found')}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const isDisabled = Boolean(batch.disabled);
  const fefo = getFefoAlert(batch.expiry_date);

  const referenceHref =
    batch.reference_doctype === 'Purchase Receipt' && batch.reference_name
      ? `/dashboard/compras/recepciones/detalle/${encodeURIComponent(batch.reference_name)}`
      : batch.reference_doctype === 'Quality Inspection' && batch.reference_name
        ? `/dashboard/compras/calidad/detalle/${encodeURIComponent(batch.reference_name)}`
        : null;

  return (
    <div className='w-full space-y-5 p-6'>
      {/* Barra superior ejecutiva */}
      <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between'>
        <div className='space-y-1'>
          <Button
            variant='outline'
            size='sm'
            onClick={() => router.push('/dashboard/compras/lotes/listado')}
            className='mb-1 h-9 gap-1.5'
          >
            <IconArrowLeft className='h-4 w-4' />
            {t('common:back')}
          </Button>
          <div className='flex flex-wrap items-center gap-2'>
            <IconKey className='h-6 w-6 text-purple-600' />
            <h1 className='text-2xl font-bold'>{t('batch.detail_title')}</h1>
            <Badge
              variant='outline'
              className={
                isDisabled
                  ? 'border-amber-300 bg-amber-100 text-amber-900'
                  : 'border-emerald-300 bg-emerald-100 text-emerald-800'
              }
            >
              {isDisabled ? 'Cuarentena / Inactivo' : 'Activo'}
            </Badge>
            <Badge variant='outline' className={fefo.badgeClass}>
              {fefo.label}
            </Badge>
            {canDelete && (
              <Badge
                variant='outline'
                className='gap-1 border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700'
              >
                <IconShieldCheck className='h-3.5 w-3.5' />
                Jefatura ({activeRole?.name})
              </Badge>
            )}
          </div>
          <p className='font-mono text-sm text-muted-foreground'>{batch.name}</p>
        </div>

        <div className='flex flex-wrap gap-2'>
          {canEdit && (
            <>
              <Button
                variant='outline'
                size='sm'
                onClick={() =>
                  router.push(`/dashboard/compras/lotes/actualizar/${encodeURIComponent(batch.name)}`)
                }
                disabled={Boolean(actionLoading)}
              >
                <IconEdit className='mr-1.5 h-4 w-4' />
                {t('common:edit')}
              </Button>

              <Button
                variant='outline'
                size='sm'
                onClick={handleToggleDisabled}
                disabled={Boolean(actionLoading)}
              >
                {isDisabled ? (
                  <>
                    <IconPower className='mr-1.5 h-4 w-4 text-emerald-600' />
                    Reactivar Lote
                  </>
                ) : (
                  <>
                    <IconBan className='mr-1.5 h-4 w-4 text-amber-600' />
                    Poner en Cuarentena
                  </>
                )}
              </Button>
            </>
          )}

          {canDelete && (
            <Button
              variant='destructive'
              size='sm'
              onClick={() => {
                setDeleteConfirmId('');
                setDeleteModalError(null);
                setDeleteModalOpen(true);
              }}
              disabled={Boolean(actionLoading)}
            >
              <IconTrash className='mr-1.5 h-4 w-4' />
              Eliminar Lote
            </Button>
          )}
        </div>
      </div>

      {/* Alertas FEFO y feedback */}
      {fefo.level === 'expired' && fefo.message && (
        <Alert variant='destructive'>
          <IconAlertTriangle className='h-4 w-4' />
          <AlertDescription>{fefo.message}</AlertDescription>
        </Alert>
      )}

      {fefo.level === 'warning' && fefo.message && (
        <Alert className='border-amber-300 bg-amber-50 text-amber-950'>
          <IconAlertTriangle className='h-4 w-4 text-amber-600' />
          <AlertDescription>{fefo.message}</AlertDescription>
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

      {/* Información del Lote */}
      <Card>
        <CardHeader>
          <CardTitle>{t('batch.information')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
            <div>
              <p className='text-sm text-muted-foreground'>{t('batch.batch_id')}</p>
              <p className='font-mono font-semibold'>{batch.batch_id}</p>
            </div>
            <div>
              <p className='text-sm text-muted-foreground'>{t('batch.item_code')}</p>
              <p className='font-mono font-medium'>{batch.item}</p>
            </div>
            <div>
              <p className='text-sm text-muted-foreground'>{t('batch.item_name')}</p>
              <p className='font-medium'>{batch.item_name}</p>
            </div>
            <div>
              <p className='text-sm text-muted-foreground'>{t('batch.batch_qty')}</p>
              <div className='flex items-center gap-2'>
                <p className='text-lg font-bold text-primary'>{formatNumber(batch.batch_qty)}</p>
                <span className='text-sm text-muted-foreground'>{batch.stock_uom}</span>
                {Number(batch.batch_qty || 0) > 0 && (
                  <Badge variant='outline' className='border-blue-200 bg-blue-50 text-blue-700'>
                    {t('batch.in_stock')}
                  </Badge>
                )}
              </div>
            </div>
            <div>
              <p className='text-sm text-muted-foreground'>{t('batch.manufacturing_date')}</p>
              <p className='font-medium'>{batch.manufacturing_date || 'N/A'}</p>
            </div>
            <div>
              <p className='text-sm text-muted-foreground'>{t('batch.expiry_date')}</p>
              <p className='font-medium'>{batch.expiry_date || 'N/A'}</p>
            </div>
            <div>
              <p className='text-sm text-muted-foreground'>{t('batch.supplier')}</p>
              <p className='font-medium'>{batch.supplier || 'N/A'}</p>
            </div>
            {batch.reference_name && (
              <div>
                <p className='text-sm text-muted-foreground'>{t('batch.reference')}</p>
                <div className='flex items-center gap-2'>
                  {referenceHref ? (
                    <Link
                      href={referenceHref}
                      className='font-mono font-semibold text-primary underline-offset-2 hover:underline'
                    >
                      {batch.reference_name}
                    </Link>
                  ) : (
                    <p className='font-mono font-medium'>{batch.reference_name}</p>
                  )}
                  <span className='text-xs text-muted-foreground'>({batch.reference_doctype})</span>
                </div>
              </div>
            )}
          </div>
          {batch.description && (
            <div className='mt-4'>
              <p className='text-sm text-muted-foreground'>{t('batch.description')}</p>
              <p className='font-medium'>{batch.description}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Auditoría */}
      <Card>
        <CardHeader>
          <CardTitle className='text-base font-medium'>{t('batch.audit_info')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className='grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4'>
            <div>
              <p className='text-sm text-muted-foreground'>{t('batch.creation')}</p>
              <p className='text-sm'>
                {batch.creation ? new Date(batch.creation).toLocaleString('es-CO') : 'N/A'}
              </p>
            </div>
            <div>
              <p className='text-sm text-muted-foreground'>{t('batch.modified')}</p>
              <p className='text-sm'>
                {batch.modified ? new Date(batch.modified).toLocaleString('es-CO') : 'N/A'}
              </p>
            </div>
            <div>
              <p className='text-sm text-muted-foreground'>{t('batch.owner')}</p>
              <p className='text-sm'>{batch.owner || 'N/A'}</p>
            </div>
            <div>
              <p className='text-sm text-muted-foreground'>{t('batch.modified_by')}</p>
              <p className='text-sm'>{batch.modified_by || 'N/A'}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Modal Doble Confirmación para Eliminar Lote */}
      <Dialog open={deleteModalOpen} onOpenChange={(open) => !open && setDeleteModalOpen(false)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Eliminar Lote de Materia Prima
            </DialogTitle>
            <DialogDescription>
              Esta acción eliminará el lote <strong>{batch.name}</strong> en ERPNext solo si no
              tiene movimientos de inventario vinculados. Si ya tuvo movimientos, utiliza{' '}
              <strong>Poner en Cuarentena</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className='space-y-3 py-1'>
            <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
              Para confirmar, escribe exactamente el ID del lote:{' '}
              <span className='select-all font-mono font-bold'>{batch.name}</span>
            </div>
            <Input
              placeholder={batch.name}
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
              disabled={actionLoading === 'delete' || deleteConfirmId.trim() !== batch.name}
            >
              <IconTrash className='mr-1.5 h-4 w-4' />
              {actionLoading === 'delete' ? 'Eliminando...' : 'Confirmar Eliminación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
