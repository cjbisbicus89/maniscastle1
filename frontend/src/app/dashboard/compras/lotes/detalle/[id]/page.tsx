'use client';

import { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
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
  IconClock,
  IconEdit,
  IconKey,
  IconLoader,
  IconPower,
  IconQrcode,
  IconShieldCheck,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import type { Batch } from '@/features/compras/types/purchase.types';
import { formatNumber } from '@/lib/utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import { QrProductLabel } from '@/features/inventario/components/QrProductLabel';
import CorporatePrintDocument from '@/components/print/CorporatePrintDocument';
import PrintWithSignaturesButton, {
  usePrintSignatures,
} from '@/components/print/PrintWithSignaturesButton';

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

  const signatureLabels = useMemo<[string, string, string]>(
    () => ['Responsable Bodega', 'Control de Calidad', 'Aprobado por'],
    [],
  );
  const { slots: signatureSlots, setSlots: setSignatureSlots } = usePrintSignatures(
    batchId,
    signatureLabels,
  );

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
    <PageContainer scrollable>
      <div className='w-full space-y-4 print:m-0 print:p-0'>
        {/* Formato corporativo de impresión 1 hoja (Ficha de Lote) */}
        <CorporatePrintDocument
          companyName="MANI'S CASTLE"
          subtitle='ERP Frutos Secos · Ficha Técnica y Trazabilidad de Lote'
          documentTitle='FICHA DE LOTE'
          documentCode={batch.batch_id || batch.name}
          statusLabel={isDisabled ? 'Cuarentena / Inactivo' : 'Activo'}
          leftBoxTitle='DATOS DEL LOTE Y PRODUCTO'
          leftFields={[
            { label: 'ID de Lote', value: batch.batch_id || batch.name, strong: true },
            { label: 'Producto', value: batch.item_name || batch.item, strong: true },
            { label: 'Código Ítem', value: batch.item },
            { label: 'Proveedor', value: batch.supplier || '—' },
            { label: 'Referencia', value: batch.reference_name ? `${batch.reference_name} (${batch.reference_doctype || ''})` : '—' },
          ]}
          leftNotes={batch.description ? [`Descripción / Notas: ${batch.description}`] : undefined}
          rightBoxTitle='CONTROL FEFO Y EXISTENCIAS'
          rightFields={[
            { label: 'Fabricación', value: batch.manufacturing_date || '—' },
            { label: 'Vencimiento', value: batch.expiry_date || 'Sin vencimiento' },
            { label: 'Estado FEFO', value: fefo.label },
            { label: 'Stock del Lote', value: `${formatNumber(batch.batch_qty ?? 0)} ${batch.stock_uom || ''}` },
          ]}
          columns={[
            { key: 'code', label: 'Código Ítem', mono: true, bold: true },
            { key: 'name', label: 'Producto', bold: true },
            { key: 'batch', label: 'Lote', mono: true },
            { key: 'status', label: 'Estado', align: 'center', bold: true },
            { key: 'qty', label: 'Cantidad Actual', align: 'right', bold: true },
          ]}
          rows={[
            {
              code: batch.item,
              name: batch.item_name || batch.item,
              batch: batch.batch_id || batch.name,
              status: isDisabled ? 'Cuarentena' : 'Activo',
              qty: `${formatNumber(batch.batch_qty ?? 0)} ${batch.stock_uom || ''}`,
            },
          ]}
          signatures={signatureLabels}
          signatureSlots={signatureSlots}
        />

        {/* Barra superior ejecutiva */}
        <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between print:hidden'>
          <div className='flex flex-wrap items-center gap-3'>
            <Button
              variant='outline'
              size='sm'
              onClick={() => router.push('/dashboard/compras/lotes/listado')}
              className='h-9 gap-1.5'
            >
              <IconArrowLeft className='h-4 w-4' />
              {t('common:back')}
            </Button>
            <div>
              <div className='flex flex-wrap items-center gap-2'>
                <h1 className='text-lg font-bold tracking-tight text-foreground'>
                  {batch.batch_id || batch.name}
                </h1>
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
              </div>
              <p className='text-xs text-muted-foreground'>
                {batch.item_name || batch.item} · Código: <span className='font-mono'>{batch.item}</span>
              </p>
            </div>
          </div>

          <div className='flex flex-wrap items-center gap-2'>
            <PrintWithSignaturesButton
              documentCode={batch.name}
              signatureLabels={signatureLabels}
              slots={signatureSlots}
              onChangeSlots={setSignatureSlots}
              buttonLabel={t('common:print', 'Imprimir')}
            />
            {canEdit && (
              <>
                <Button
                  variant='outline'
                  size='sm'
                  className='h-9 gap-1.5'
                  onClick={() =>
                    router.push(`/dashboard/compras/lotes/actualizar/${encodeURIComponent(batch.name)}`)
                  }
                  disabled={Boolean(actionLoading)}
                >
                  <IconEdit className='h-4 w-4' />
                  {t('common:edit')}
                </Button>

                <Button
                  variant='outline'
                  size='sm'
                  className={
                    isDisabled
                      ? 'h-9 gap-1.5 border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                      : 'h-9 gap-1.5 border-amber-300 text-amber-800 hover:bg-amber-50'
                  }
                  onClick={handleToggleDisabled}
                  disabled={Boolean(actionLoading)}
                >
                  {isDisabled ? (
                    <>
                      <IconPower className='h-4 w-4' />
                      Reactivar Lote
                    </>
                  ) : (
                    <>
                      <IconBan className='h-4 w-4' />
                      Poner en Cuarentena
                    </>
                  )}
                </Button>
              </>
            )}

            {canDelete && (
              <Button
                variant='outline'
                size='sm'
                className='h-9 gap-1.5 border-red-300 text-red-700 hover:bg-red-50'
                onClick={() => {
                  setDeleteConfirmId('');
                  setDeleteModalError(null);
                  setDeleteModalOpen(true);
                }}
                disabled={Boolean(actionLoading)}
              >
                <IconTrash className='h-4 w-4' />
                Eliminar Lote
              </Button>
            )}
          </div>
        </div>

        {/* Alertas FEFO y feedback */}
        <div className='space-y-3 print:hidden'>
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

          {/* Dos Cards corporativas blancas lado a lado (7 / 5) */}
          <div className='grid grid-cols-1 items-stretch gap-4 xl:grid-cols-12'>
            {/* Card izquierda — Información del Lote */}
            <Card className='flex flex-col rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card xl:col-span-7'>
              <CardHeader className='px-4 py-3'>
                <CardTitle className='flex items-center gap-2 text-sm font-semibold text-foreground'>
                  <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                    <IconKey className='h-3.5 w-3.5' />
                  </span>
                  {t('batch.information')}
                </CardTitle>
              </CardHeader>
              <Separator />
              <CardContent className='flex-1 space-y-4 p-4'>
                {/* KPI destacado de existencias del lote */}
                <div className='flex items-center justify-between gap-3 rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-4 py-3'>
                  <div>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-emerald-800/80'>
                      {t('batch.batch_qty')}
                    </p>
                    <div className='flex items-baseline gap-2'>
                      <p className='text-2xl font-bold tracking-tight text-emerald-950'>
                        {formatNumber(batch.batch_qty ?? 0)}
                      </p>
                      <span className='text-sm font-medium text-emerald-900/80'>
                        {batch.stock_uom || 'Und'}
                      </span>
                    </div>
                  </div>
                  <div className='text-right'>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-emerald-800/80'>
                      Disponibilidad
                    </p>
                    {Number(batch.batch_qty || 0) > 0 ? (
                      <Badge
                        variant='outline'
                        className='mt-1 border-emerald-300 bg-white text-xs font-semibold text-emerald-800'
                      >
                        {t('batch.in_stock')}
                      </Badge>
                    ) : (
                      <Badge
                        variant='outline'
                        className='mt-1 border-slate-300 bg-white text-xs text-slate-600'
                      >
                        Sin stock
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Cuadrícula de campos */}
                <div className='grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3'>
                  <div className='col-span-2'>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                      {t('batch.batch_id')}
                    </p>
                    <p className='font-mono text-sm font-semibold text-foreground'>
                      {batch.batch_id || batch.name}
                    </p>
                  </div>
                  <div>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                      {t('batch.item_code')}
                    </p>
                    <p className='font-mono text-sm font-semibold text-foreground'>{batch.item}</p>
                  </div>
                  <div className='col-span-2'>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                      {t('batch.item_name')}
                    </p>
                    <p className='text-sm font-medium text-foreground'>{batch.item_name || '—'}</p>
                  </div>
                  <div>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                      {t('batch.supplier')}
                    </p>
                    <p className='text-sm font-medium text-foreground'>{batch.supplier || '—'}</p>
                  </div>
                  <div>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                      {t('batch.manufacturing_date')}
                    </p>
                    <p className='text-sm font-medium text-foreground'>
                      {batch.manufacturing_date || '—'}
                    </p>
                  </div>
                  <div>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                      {t('batch.expiry_date')}
                    </p>
                    <p className='text-sm font-medium text-foreground'>
                      {batch.expiry_date || 'Sin vencimiento'}
                    </p>
                  </div>
                  {batch.reference_name && (
                    <div>
                      <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                        {t('batch.reference')}
                      </p>
                      {referenceHref ? (
                        <Link
                          href={referenceHref}
                          className='font-mono text-sm font-semibold text-emerald-700 underline-offset-2 hover:underline'
                        >
                          {batch.reference_name}
                        </Link>
                      ) : (
                        <p className='font-mono text-sm font-medium text-foreground'>
                          {batch.reference_name}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {batch.description && (
                  <div className='rounded-lg border bg-muted/25 px-3 py-2.5'>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                      {t('batch.description')}
                    </p>
                    <p className='mt-0.5 text-sm text-foreground'>{batch.description}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Card derecha — Código QR Personalizado por Cliente + Lector Láser (+/-) */}
            <Card className='flex flex-col rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card xl:col-span-5'>
              <CardHeader className='px-4 py-3'>
                <CardTitle className='flex items-center gap-2 text-sm font-semibold text-foreground'>
                  <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                    <IconQrcode className='h-3.5 w-3.5' />
                  </span>
                  Etiqueta QR del Lote y Control de Stock (+/-)
                </CardTitle>
              </CardHeader>
              <Separator />
              <CardContent className='flex-1 p-4'>
                <QrProductLabel
                  itemCode={batch.item}
                  itemName={batch.item_name}
                  batchNo={batch.batch_id || batch.name}
                  defaultClient={batch.supplier || ''}
                  quantity={Number(batch.batch_qty || 0)}
                />
              </CardContent>
            </Card>
          </div>

          {/* Franja compacta de Trazabilidad */}
          <div className='flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border border-emerald-950/10 bg-white px-4 py-2.5 text-xs text-muted-foreground shadow-xs dark:bg-card'>
            <span className='inline-flex items-center gap-1.5 font-semibold text-foreground'>
              <IconClock className='h-3.5 w-3.5 text-emerald-700' />
              Trazabilidad
            </span>
            <span>
              Creado por: <strong className='text-foreground'>{batch.owner || '—'}</strong>
            </span>
            <span>
              Creación:{' '}
              <strong className='text-foreground'>
                {batch.creation ? new Date(batch.creation).toLocaleString('es-CO') : '—'}
              </strong>
            </span>
            <span>
              Último cambio:{' '}
              <strong className='text-foreground'>{batch.modified_by || '—'}</strong>
            </span>
            <span>
              Actualizado:{' '}
              <strong className='text-foreground'>
                {batch.modified ? new Date(batch.modified).toLocaleString('es-CO') : '—'}
              </strong>
            </span>
          </div>
        </div>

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
    </PageContainer>
  );
}
