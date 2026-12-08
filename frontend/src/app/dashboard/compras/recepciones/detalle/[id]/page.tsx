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
  IconClipboardCheck,
  IconEdit,
  IconPrinter,
  IconShieldCheck,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { formatNumber } from '@/lib/utils';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import PageContainer from '@/components/layout/page-container';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { PurchaseReceipt } from '@/features/compras/types/purchase.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';

const RECEIPT_CANCEL_PRESET_REASONS = [
  'Error en cantidades recibidas o rechazadas',
  'Producto recibido no coincide con la orden de compra',
  'Recepción registrada por duplicado',
  'Rechazo total por control de calidad / inocuidad',
  'Error de bodega o proveedor asignado',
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
    return 'bg-red-100 text-red-800 border-red-300';
  }
  if (docstatus === 0 || status === 'Draft') {
    return 'bg-slate-100 text-slate-700 border-slate-300';
  }
  if (status === 'Completed' || docstatus === 1) {
    return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  }
  if (status === 'To Bill') {
    return 'bg-blue-100 text-blue-800 border-blue-300';
  }
  return 'bg-muted text-foreground';
}

export default function DetalleRecepcionPage() {
  const handlePrint = () => window.print();
  const { t } = useTranslation(['purchases', 'common']);
  const { translateStatus } = useStatusTranslation();
  const { activeRole, getPermissionForPath } = useDynamicMenu();
  const params = useParams();
  const router = useRouter();

  const routePerm = getPermissionForPath('/dashboard/compras/recepciones/listado');
  const qualityPerm = getPermissionForPath('/dashboard/compras/calidad/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canEdit = Boolean(routePerm?.canEdit);
  const canCancel = Boolean(hasLeadership && (routePerm?.canDelete || routePerm?.canEdit));
  const canDeleteDraft = Boolean(hasLeadership && routePerm?.canDelete);
  const canCreateQuality = Boolean(qualityPerm?.canCreate || qualityPerm?.canView);

  const [receipt, setReceipt] = useState<PurchaseReceipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Modal de Anulación
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelPreset, setCancelPreset] = useState(RECEIPT_CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  // Modal de Eliminar Borrador
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const loadReceipt = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await purchaseManagementService.getPurchaseReceipt(params.id as string);
      if (response.success && response.data) {
        setReceipt(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar recepción');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReceipt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const effectiveCancelReason = useMemo(() => {
    const extra = cancelDetails.trim();
    if (cancelPreset === 'Otro motivo') return extra;
    return extra ? `${cancelPreset} — ${extra}` : cancelPreset;
  }, [cancelPreset, cancelDetails]);

  const handleSubmit = async () => {
    if (!receipt) return;
    try {
      setActionLoading('submit');
      setError(null);
      setSuccessMsg(null);
      await purchaseManagementService.submitPurchaseReceipt(receipt.name);
      setSuccessMsg(
        `Recepción ${receipt.name} confirmada en inventario. Ya puedes proceder a Control de Calidad MP (Paso 4).`
      );
      await loadReceipt();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al confirmar recepción');
    } finally {
      setActionLoading(null);
    }
  };

  const openCancelModal = () => {
    setCancelPreset(RECEIPT_CANCEL_PRESET_REASONS[0]);
    setCancelDetails('');
    setCancelConfirmId('');
    setCancelModalError(null);
    setCancelModalOpen(true);
  };

  const handleConfirmCancel = async () => {
    if (!receipt) return;
    if (cancelConfirmId.trim() !== receipt.name) return;
    if (effectiveCancelReason.trim().length < 6) {
      setCancelModalError('Indica un motivo de anulación (mínimo 6 caracteres).');
      return;
    }

    try {
      setActionLoading('cancel');
      setCancelModalError(null);
      setSuccessMsg(null);
      await purchaseManagementService.cancelPurchaseReceipt(
        receipt.name,
        effectiveCancelReason.trim()
      );
      setCancelModalOpen(false);
      setSuccessMsg(
        `Recepción ${receipt.name} anulada correctamente. Motivo registrado: "${effectiveCancelReason.trim()}".`
      );
      await loadReceipt();
    } catch (err: any) {
      setCancelModalError(
        err?.message || 'Error al anular la recepción de mercancía en ERPNext.'
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!receipt) return;
    try {
      setActionLoading('delete');
      setError(null);
      await purchaseManagementService.deletePurchaseReceipt(receipt.name);
      router.push('/dashboard/compras/recepciones/listado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar recepción');
      setDeleteModalOpen(false);
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <PageContainer>
        <div className='mx-auto max-w-6xl space-y-4'>
          <div className='h-10 w-48 animate-pulse rounded bg-muted' />
          <div className='h-64 w-full animate-pulse rounded bg-muted' />
          <div className='h-48 w-full animate-pulse rounded bg-muted' />
        </div>
      </PageContainer>
    );
  }

  if (error && !receipt) {
    return (
      <PageContainer>
        <div className='mx-auto max-w-6xl'>
          <Alert variant='destructive'>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        </div>
      </PageContainer>
    );
  }

  if (!receipt) {
    return (
      <PageContainer>
        <div className='mx-auto max-w-6xl'>
          <Alert variant='destructive'>
            <AlertDescription>{t('purchase_receipt.not_found')}</AlertDescription>
          </Alert>
        </div>
      </PageContainer>
    );
  }

  const isCancelled = receipt.docstatus === 2 || receipt.status === 'Cancelled';
  const isDraft = receipt.docstatus === 0 || receipt.status === 'Draft';
  const isSubmitted = !isCancelled && !isDraft;

  return (
    <PageContainer scrollable>
      <div className='mx-auto w-full max-w-6xl space-y-6 print:m-0 print:w-full print:max-w-full print:p-0'>
        {/* Navegación y acciones - print:hidden */}
        <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden'>
          <div className='flex flex-wrap items-center gap-2'>
            <Link href='/dashboard/compras/recepciones/listado'>
              <Button variant='ghost' size='sm' className='min-h-[44px]'>
                <IconArrowLeft className='mr-2 h-4 w-4' />
                {t('common:back')}
              </Button>
            </Link>
            <span className='font-mono text-sm font-bold'>{receipt.name}</span>
            <Badge
              variant='outline'
              className={getStatusBadgeClass(receipt.status, receipt.docstatus)}
            >
              {isCancelled ? 'Anulada' : translateStatus(receipt.status || '')}
            </Badge>
            {canCancel && isSubmitted && (
              <Badge
                variant='outline'
                className='gap-1 border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700'
              >
                <IconShieldCheck className='h-3.5 w-3.5' />
                Jefatura ({activeRole?.name})
              </Badge>
            )}
          </div>

          <div className='flex flex-wrap gap-2'>
            <Button variant='outline' size='sm' onClick={handlePrint} className='min-h-[44px]'>
              <IconPrinter className='mr-2 h-4 w-4' />
              {t('common:print')}
            </Button>

            {/* Acciones solo para Borrador (docstatus = 0) */}
            {isDraft && canEdit && (
              <>
                <Button
                  onClick={handleSubmit}
                  disabled={actionLoading === 'submit'}
                  className='min-h-[44px]'
                >
                  <IconCheck className='mr-2 h-4 w-4' />
                  {actionLoading === 'submit'
                    ? t('common:sending')
                    : t('purchase_receipt.confirm_inventory')}
                </Button>
                <Link href={`/dashboard/compras/recepciones/actualizar/${receipt.name}`}>
                  <Button variant='outline' size='sm' className='min-h-[44px]'>
                    <IconEdit className='mr-2 h-4 w-4' />
                    {t('common:edit')}
                  </Button>
                </Link>
              </>
            )}

            {isDraft && canDeleteDraft && (
              <Button
                onClick={() => setDeleteModalOpen(true)}
                variant='destructive'
                disabled={actionLoading === 'delete'}
                className='min-h-[44px]'
              >
                <IconTrash className='mr-2 h-4 w-4' />
                {actionLoading === 'delete' ? t('common:deleting') : t('common:delete')}
              </Button>
            )}

            {/* Acciones solo para Recepción Confirmada (docstatus = 1) */}
            {isSubmitted && canCreateQuality && (
              <Link
                href={`/dashboard/compras/calidad/nueva?from_pr=${encodeURIComponent(receipt.name)}`}
              >
                <Button
                  variant='outline'
                  size='sm'
                  className='min-h-[44px] border-emerald-500/40 text-emerald-700 hover:bg-emerald-50'
                >
                  <IconClipboardCheck className='mr-2 h-4 w-4' />
                  {t('purchase_receipt.create_inspection')}
                </Button>
              </Link>
            )}

            {isSubmitted && canCancel && (
              <Button
                onClick={openCancelModal}
                variant='destructive'
                size='sm'
                disabled={actionLoading === 'cancel'}
                className='min-h-[44px]'
              >
                <IconBan className='mr-2 h-4 w-4' />
                Anular Recepción
              </Button>
            )}
          </div>
        </div>

        {/* Mensajes de estado - print:hidden */}
        {isCancelled && (
          <Alert variant='destructive' className='print:hidden'>
            <IconAlertTriangle className='h-4 w-4' />
            <AlertDescription>
              Esta recepción de mercancía fue <strong>anulada (docstatus = 2)</strong> en ERPNext y
              se muestra únicamente en modo de consulta histórica.
            </AlertDescription>
          </Alert>
        )}

        {successMsg && (
          <Alert className='border-emerald-300 bg-emerald-50 text-emerald-900 print:hidden'>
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
          <Alert variant='destructive' className='print:hidden'>
            <AlertDescription className='flex items-center justify-between gap-2'>
              <span>{error}</span>
              <button type='button' onClick={() => setError(null)}>
                <IconX className='h-4 w-4' />
              </button>
            </AlertDescription>
          </Alert>
        )}

        {/* Header profesional de impresión - hidden print:block */}
        <div className='mb-6 hidden border-b-2 border-black pb-4 print:block'>
          <div className='flex items-start justify-between'>
            <div className='flex items-center gap-3'>
              <img src='/logo-real.png' alt='Logo empresa' className='h-14 w-auto object-contain' />
            </div>
            <div className='text-right'>
              <h1 className='text-xl font-bold uppercase tracking-wide text-black'>
                {t('purchase_receipt.detail_title')}
              </h1>
              <p className='mt-1 text-base font-semibold text-black'>{receipt.name}</p>
              <p className='mt-1 text-sm text-gray-500'>
                {t('common:printed_on')}:{' '}
                {new Date().toLocaleDateString('es-CO', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </p>
              <p className='text-sm font-medium text-black'>
                {t('purchase_receipt.status')}:{' '}
                {isCancelled ? 'Anulada' : translateStatus(receipt.status)}
              </p>
            </div>
          </div>
        </div>

        {/* Sección principal */}
        <div className='grid grid-cols-1 gap-4 lg:grid-cols-2 print:grid-cols-2 print:gap-6'>
          <Card className='print-no-break'>
            <CardHeader className='pb-3 print:pb-2'>
              <CardTitle className='text-base'>{t('purchase_receipt.information')}</CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className='p-4 sm:p-5 lg:p-6 print:p-4'>
              <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 print:gap-3'>
                <div className='sm:col-span-2'>
                  <p className='text-sm text-muted-foreground print:text-gray-600'>
                    {t('purchase_receipt.supplier')}
                  </p>
                  <p className='font-semibold print:text-black'>
                    {receipt.supplier_name || receipt.supplier}
                  </p>
                </div>
                <div>
                  <p className='text-sm text-muted-foreground print:text-gray-600'>
                    {t('purchase_receipt.status')}
                  </p>
                  <Badge
                    variant='outline'
                    className={`${getStatusBadgeClass(receipt.status, receipt.docstatus)} print:hidden`}
                  >
                    {isCancelled ? 'Anulada' : translateStatus(receipt.status)}
                  </Badge>
                  <p className='hidden font-semibold print:block print:text-black'>
                    {isCancelled ? 'Anulada' : translateStatus(receipt.status)}
                  </p>
                </div>
                <div>
                  <p className='text-sm text-muted-foreground print:text-gray-600'>
                    {t('purchase_receipt.posting_date')}
                  </p>
                  <p className='font-semibold print:text-black'>{receipt.posting_date}</p>
                </div>
                {receipt.posting_time && (
                  <div>
                    <p className='text-sm text-muted-foreground print:text-gray-600'>
                      {t('purchase_receipt.posting_time')}
                    </p>
                    <p className='font-semibold print:text-black'>{receipt.posting_time}</p>
                  </div>
                )}
                <div>
                  <p className='text-sm text-muted-foreground print:text-gray-600'>
                    {t('purchase_receipt.currency')}
                  </p>
                  <p className='font-semibold print:text-black'>{receipt.currency}</p>
                </div>
                {receipt.per_billed !== undefined && (
                  <div>
                    <p className='text-sm text-muted-foreground print:text-gray-600'>
                      {t('purchase_receipt.per_billed')}
                    </p>
                    <p className='font-semibold print:text-black'>
                      {formatNumber(receipt.per_billed)}%
                    </p>
                  </div>
                )}
                {receipt.per_returned !== undefined && (
                  <div>
                    <p className='text-sm text-muted-foreground print:text-gray-600'>
                      {t('purchase_receipt.per_returned')}
                    </p>
                    <p className='font-semibold print:text-black'>
                      {formatNumber(receipt.per_returned)}%
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className='print-no-break'>
            <CardHeader className='pb-3 print:pb-2'>
              <CardTitle className='text-base'>{t('purchase_receipt.financial_info')}</CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className='p-4 sm:p-5 lg:p-6 print:p-4'>
              <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 print:gap-3'>
                <div className='sm:col-span-2'>
                  <p className='text-sm text-muted-foreground print:text-gray-600'>
                    {t('purchase_receipt.grand_total')}
                  </p>
                  <p className='text-lg font-bold print:text-black'>
                    {formatNumber(receipt.grand_total)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Items */}
        <div>
          <h3 className='mb-4 font-semibold print:mb-2 print:text-black'>
            {t('purchase_receipt.items')}
          </h3>
          <div className='space-y-3 print:space-y-2'>
            {(receipt.items || []).map((item, index) => (
              <Card key={index} className='print-no-break border print:shadow-none'>
                <CardContent className='p-4 print:p-3'>
                  <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4 print:gap-2'>
                    <div>
                      <p className='text-sm text-muted-foreground print:text-gray-600'>
                        {t('purchase_receipt.item_code')}
                      </p>
                      <p className='font-semibold print:text-black'>{item.item_code}</p>
                    </div>
                    <div>
                      <p className='text-sm text-muted-foreground print:text-gray-600'>
                        {t('purchase_receipt.item_name')}
                      </p>
                      <p className='font-semibold print:text-black'>{item.item_name}</p>
                    </div>
                    <div>
                      <p className='text-sm text-muted-foreground print:text-gray-600'>
                        {t('purchase_receipt.qty')}
                      </p>
                      <p className='font-semibold print:text-black'>{formatNumber(item.qty)}</p>
                    </div>
                    <div>
                      <p className='text-sm text-muted-foreground print:text-gray-600'>
                        {t('purchase_receipt.warehouse')}
                      </p>
                      <p className='font-semibold print:text-black'>{item.warehouse}</p>
                    </div>
                    {item.received_qty !== undefined && (
                      <div>
                        <p className='text-sm text-muted-foreground print:text-gray-600'>
                          {t('purchase_receipt.received_qty')}
                        </p>
                        <p className='font-semibold print:text-black'>
                          {formatNumber(item.received_qty)}
                        </p>
                      </div>
                    )}
                    {item.rejected_qty !== undefined && (
                      <div>
                        <p className='text-sm text-muted-foreground print:text-gray-600'>
                          {t('purchase_receipt.rejected_qty')}
                        </p>
                        <p className='font-semibold print:text-black'>
                          {formatNumber(item.rejected_qty)}
                        </p>
                      </div>
                    )}
                    {item.rate !== undefined && (
                      <div>
                        <p className='text-sm text-muted-foreground print:text-gray-600'>
                          {t('purchase_receipt.rate')}
                        </p>
                        <p className='font-semibold print:text-black'>{formatNumber(item.rate)}</p>
                      </div>
                    )}
                    {item.amount !== undefined && (
                      <div>
                        <p className='text-sm text-muted-foreground print:text-gray-600'>
                          {t('purchase_receipt.amount')}
                        </p>
                        <p className='font-semibold print:text-black'>
                          {formatNumber(item.amount)}
                        </p>
                      </div>
                    )}
                    {item.description && (
                      <div className='col-span-1 sm:col-span-2 lg:col-span-4'>
                        <p className='mb-1 text-sm text-muted-foreground print:text-gray-600'>
                          {t('purchase_receipt.description')}
                        </p>
                        <p className='rounded bg-muted p-3 text-sm print:border print:border-gray-200 print:bg-white'>
                          {item.description}
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Información de Auditoría - print:hidden */}
        <Card className='print:hidden'>
          <CardHeader className='pb-3'>
            <CardTitle className='text-base'>{t('purchase_receipt.audit_info')}</CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className='p-4 sm:p-5 lg:p-6'>
            <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
              {receipt.creation && (
                <div>
                  <p className='text-sm text-muted-foreground'>{t('purchase_receipt.creation')}</p>
                  <p className='font-semibold'>{receipt.creation}</p>
                </div>
              )}
              {receipt.modified && (
                <div>
                  <p className='text-sm text-muted-foreground'>{t('purchase_receipt.modified')}</p>
                  <p className='font-semibold'>{receipt.modified}</p>
                </div>
              )}
              {receipt.owner && (
                <div>
                  <p className='text-sm text-muted-foreground'>{t('purchase_receipt.owner')}</p>
                  <p className='font-semibold'>{receipt.owner}</p>
                </div>
              )}
              {receipt.modified_by && (
                <div>
                  <p className='text-sm text-muted-foreground'>
                    {t('purchase_receipt.modified_by')}
                  </p>
                  <p className='font-semibold'>{receipt.modified_by}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Footer de impresión - hidden print:block */}
        <div className='mt-8 hidden border-t border-black pt-4 print:block'>
          <div className='grid grid-cols-3 gap-8 text-center text-sm text-gray-600'>
            <div>
              <div className='mt-8 border-t border-black pt-2'>
                {t('common:print_signature_1')}
              </div>
            </div>
            <div>
              <div className='mt-8 border-t border-black pt-2'>
                {t('common:print_signature_2')}
              </div>
            </div>
            <div>
              <div className='mt-8 border-t border-black pt-2'>
                {t('common:print_signature_3')}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Profesional de Anulación de Recepción */}
      <Dialog open={cancelModalOpen} onOpenChange={(open) => !open && setCancelModalOpen(false)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Anular Recepción de Mercancía
            </DialogTitle>
            <DialogDescription>
              Esta acción cambiará la recepción <strong>{receipt.name}</strong> a estado{' '}
              <strong>Anulada (docstatus = 2)</strong> en ERPNext y revertirá el movimiento de
              inventario bajo el rol <strong>{activeRole?.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className='space-y-4 py-1'>
            <div className='space-y-1.5'>
              <Label htmlFor='detail-cancel-preset'>Motivo principal de anulación *</Label>
              <select
                id='detail-cancel-preset'
                className='flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm'
                value={cancelPreset}
                onChange={(e) => setCancelPreset(e.target.value)}
              >
                {RECEIPT_CANCEL_PRESET_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className='space-y-1.5'>
              <Label htmlFor='detail-cancel-details'>
                Observación / detalle{' '}
                {cancelPreset === 'Otro motivo' ? '(obligatorio)' : '(opcional)'}
              </Label>
              <Input
                id='detail-cancel-details'
                placeholder='Ej: Lote recibido con humedad fuera de especificación...'
                value={cancelDetails}
                onChange={(e) => setCancelDetails(e.target.value)}
              />
            </div>

            <div className='space-y-1.5'>
              <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                Para confirmar, escribe exactamente el ID de la recepción:{' '}
                <span className='select-all font-mono font-bold'>{receipt.name}</span>
              </div>
              <Input
                placeholder={receipt.name}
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
                cancelConfirmId.trim() !== receipt.name ||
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
            <DialogTitle className='text-red-700'>Eliminar Borrador de Recepción</DialogTitle>
            <DialogDescription>
              ¿Deseas eliminar el borrador <strong>{receipt.name}</strong>? Esta acción no se puede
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
    </PageContainer>
  );
}
