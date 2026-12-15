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
  IconClock,
  IconCoin,
  IconEdit,
  IconPackage,
  IconPrinter,
  IconShieldCheck,
  IconTrash,
  IconTruck,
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
      <div className='w-full space-y-4 print:m-0 print:w-full print:max-w-full print:p-0'>
        {/* Navegación y acciones - print:hidden */}
        <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between print:hidden'>
          <div className='flex flex-wrap items-center gap-2.5'>
            <Link href='/dashboard/compras/recepciones/listado'>
              <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                <IconArrowLeft className='h-4 w-4' />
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

        {/* ================================================================ */}
        {/* FORMATO DEDICADO DE IMPRESIÓN EN 1 SOLA HOJA (RECEPCIÓN)         */}
        {/* ================================================================ */}
        <style>{`@media print { @page { size: auto; margin: 10mm 12mm; } }`}</style>
        <div className='hidden text-[11px] leading-snug text-black print:block'>
          <div className='flex items-start justify-between border-b-2 border-emerald-900 pb-2.5'>
            <div className='flex items-center gap-3'>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src='/logo-real.png' alt="Mani's Castle" className='h-12 w-auto object-contain' />
              <div>
                <p className='text-sm font-bold uppercase tracking-wide text-emerald-950'>
                  {receipt.company || "Mani's Castle"}
                </p>
                <p className='text-[10px] text-gray-600'>
                  ERP Frutos Secos · Comprobante de Ingreso a Bodega
                </p>
              </div>
            </div>
            <div className='text-right'>
              <h1 className='text-base font-extrabold uppercase tracking-wide text-emerald-950'>
                Recepción de Mercancía
              </h1>
              <p className='font-mono text-xs font-bold text-black'>{receipt.name}</p>
              <p className='text-[10px] text-gray-600'>
                Estado:{' '}
                <strong className='text-black'>
                  {isCancelled ? 'Anulada' : translateStatus(receipt.status || '')}
                </strong>{' '}
                · Impreso:{' '}
                {new Date().toLocaleDateString('es-CO', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                })}
              </p>
            </div>
          </div>

          <div className='mt-2.5 grid grid-cols-12 gap-2.5'>
            <div className='col-span-7 rounded border border-gray-300 p-2'>
              <p className='mb-1 border-b border-gray-200 pb-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-950'>
                Proveedor y Origen
              </p>
              <div className='space-y-1'>
                <div>
                  <span className='text-gray-500'>Proveedor: </span>
                  <strong className='text-black'>
                    {receipt.supplier_name || receipt.supplier}
                  </strong>
                </div>
                {receipt.company && (
                  <div>
                    <span className='text-gray-500'>Empresa: </span>
                    <span className='text-black'>{receipt.company}</span>
                  </div>
                )}
              </div>
            </div>
            <div className='col-span-5 rounded border border-gray-300 p-2'>
              <p className='mb-1 border-b border-gray-200 pb-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-950'>
                Datos de Recepción
              </p>
              <div className='grid grid-cols-2 gap-x-2 gap-y-1'>
                <div>
                  <span className='text-gray-500'>Fecha: </span>
                  <strong className='block text-black'>{receipt.posting_date}</strong>
                </div>
                <div>
                  <span className='text-gray-500'>Hora: </span>
                  <strong className='block text-black'>{receipt.posting_time || '—'}</strong>
                </div>
                <div>
                  <span className='text-gray-500'>Moneda: </span>
                  <strong className='text-black'>{receipt.currency || 'COP'}</strong>
                </div>
                <div>
                  <span className='text-gray-500'>Total: </span>
                  <strong className='text-black'>
                    {receipt.currency || 'COP'} {formatNumber(receipt.grand_total ?? 0)}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <div className='mt-2.5'>
            <table className='w-full border-collapse border border-gray-300 text-[10px]'>
              <thead>
                <tr className='bg-emerald-900 text-white'>
                  <th className='w-7 border border-gray-300 px-1.5 py-1 text-center font-semibold'>#</th>
                  <th className='w-24 border border-gray-300 px-2 py-1 text-left font-semibold'>Código</th>
                  <th className='border border-gray-300 px-2 py-1 text-left font-semibold'>Producto</th>
                  <th className='border border-gray-300 px-2 py-1 text-left font-semibold'>Bodega</th>
                  <th className='border border-gray-300 px-2 py-1 text-left font-semibold'>Lote</th>
                  <th className='w-14 border border-gray-300 px-2 py-1 text-right font-semibold'>Cant.</th>
                  <th className='w-20 border border-gray-300 px-2 py-1 text-right font-semibold'>Tarifa</th>
                  <th className='w-24 border border-gray-300 px-2 py-1 text-right font-semibold'>Monto</th>
                </tr>
              </thead>
              <tbody>
                {(receipt.items || []).map((item, idx) => (
                  <tr key={idx} className={idx % 2 === 1 ? 'bg-gray-50' : 'bg-white'}>
                    <td className='border border-gray-300 px-1.5 py-1 text-center text-gray-600'>
                      {idx + 1}
                    </td>
                    <td className='border border-gray-300 px-2 py-1 font-mono font-semibold text-black'>
                      {item.item_code}
                    </td>
                    <td className='border border-gray-300 px-2 py-1 font-medium text-black'>
                      {item.item_name}
                    </td>
                    <td className='border border-gray-300 px-2 py-1 text-gray-700'>
                      {item.warehouse || '—'}
                    </td>
                    <td className='border border-gray-300 px-2 py-1 font-mono text-gray-700'>
                      {item.batch_no || '—'}
                    </td>
                    <td className='border border-gray-300 px-2 py-1 text-right font-semibold text-black'>
                      {formatNumber(item.qty)}
                    </td>
                    <td className='border border-gray-300 px-2 py-1 text-right text-black'>
                      {formatNumber(item.rate ?? 0)}
                    </td>
                    <td className='border border-gray-300 px-2 py-1 text-right font-semibold text-black'>
                      {formatNumber(item.amount ?? 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className='mt-8 grid grid-cols-3 gap-6 text-center text-[10px] text-gray-700'>
            <div>
              <div className='border-t border-gray-500 pt-1'>{t('common:print_signature_1')}</div>
            </div>
            <div>
              <div className='border-t border-gray-500 pt-1'>{t('common:print_signature_2')}</div>
            </div>
            <div>
              <div className='border-t border-gray-500 pt-1'>{t('common:print_signature_3')}</div>
            </div>
          </div>
        </div>

        {/* Vista interactiva de pantalla — oculta al imprimir */}
        <div className='space-y-4 print:hidden'>
          {(() => {
            const totalQty = (receipt.items || []).reduce(
              (acc, it) => acc + (Number(it.qty) || 0),
              0,
            );
            const perBilled = Math.min(100, Math.max(0, Number(receipt.per_billed) || 0));
            const perReturned = Math.min(100, Math.max(0, Number(receipt.per_returned) || 0));
            const cleanTime = receipt.posting_time
              ? String(receipt.posting_time).split('.')[0]
              : null;

            return (
              <>
                {/* Dos Cards ejecutivas compactas lado a lado (7 / 5) */}
                <div className='grid grid-cols-1 items-stretch gap-4 xl:grid-cols-12'>
                  {/* Card izquierda — Información de la Recepción */}
                  <Card className='flex flex-col rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card xl:col-span-7'>
                    <CardHeader className='px-4 py-3'>
                      <CardTitle className='flex items-center gap-2 text-sm font-semibold text-foreground'>
                        <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                          <IconTruck className='h-3.5 w-3.5' />
                        </span>
                        {t('purchase_receipt.information')}
                      </CardTitle>
                    </CardHeader>
                    <Separator />
                    <CardContent className='flex-1 p-4'>
                      <div className='grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3'>
                        <div className='col-span-2'>
                          <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                            {t('purchase_receipt.supplier')}
                          </p>
                          <p className='text-sm font-semibold text-foreground'>
                            {receipt.supplier_name || receipt.supplier}
                          </p>
                        </div>
                        <div>
                          <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                            {t('purchase_receipt.currency')}
                          </p>
                          <p className='text-sm font-semibold text-foreground'>
                            {receipt.currency || 'COP'}
                          </p>
                        </div>
                        <div>
                          <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                            {t('purchase_receipt.posting_date')}
                          </p>
                          <p className='text-sm font-medium text-foreground'>
                            {receipt.posting_date}
                          </p>
                        </div>
                        {cleanTime && (
                          <div>
                            <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                              {t('purchase_receipt.posting_time')}
                            </p>
                            <p className='text-sm font-medium text-foreground'>{cleanTime}</p>
                          </div>
                        )}
                        <div>
                          <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                            {t('purchase_receipt.status')}
                          </p>
                          <Badge
                            variant='outline'
                            className={`mt-0.5 text-[11px] font-semibold ${getStatusBadgeClass(receipt.status, receipt.docstatus)}`}
                          >
                            {isCancelled ? 'Anulada' : translateStatus(receipt.status)}
                          </Badge>
                        </div>
                        {receipt.company && (
                          <div className='col-span-2'>
                            <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                              Empresa
                            </p>
                            <p className='text-sm font-medium text-foreground'>{receipt.company}</p>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Card derecha — Resumen Financiero y Avance */}
                  <Card className='flex flex-col rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card xl:col-span-5'>
                    <CardHeader className='px-4 py-3'>
                      <CardTitle className='flex items-center gap-2 text-sm font-semibold text-foreground'>
                        <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                          <IconCoin className='h-3.5 w-3.5' />
                        </span>
                        {t('purchase_receipt.financial_info')}
                      </CardTitle>
                    </CardHeader>
                    <Separator />
                    <CardContent className='flex flex-1 flex-col justify-between space-y-3.5 p-4'>
                      <div className='flex items-center justify-between gap-3 rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-4 py-3'>
                        <div>
                          <p className='text-[11px] font-medium uppercase tracking-wide text-emerald-800/80'>
                            {t('purchase_receipt.grand_total')}
                          </p>
                          <p className='text-2xl font-bold tracking-tight text-emerald-950'>
                            {receipt.currency || 'COP'} {formatNumber(receipt.grand_total ?? 0)}
                          </p>
                        </div>
                        <div className='text-right'>
                          <p className='text-[11px] font-medium uppercase tracking-wide text-emerald-800/80'>
                            Cantidad Total
                          </p>
                          <p className='text-lg font-bold text-emerald-900'>
                            {formatNumber(totalQty)}
                          </p>
                        </div>
                      </div>

                      <div className='grid grid-cols-2 gap-3 border-t pt-3'>
                        <div className='space-y-1'>
                          <div className='flex items-center justify-between text-xs'>
                            <span className='text-muted-foreground'>Facturado</span>
                            <span className='font-semibold text-foreground'>
                              {formatNumber(perBilled)}%
                            </span>
                          </div>
                          <div className='h-1.5 w-full overflow-hidden rounded-full bg-muted'>
                            <div
                              className='h-full rounded-full bg-emerald-600 transition-all'
                              style={{ width: `${perBilled}%` }}
                            />
                          </div>
                        </div>
                        <div className='space-y-1'>
                          <div className='flex items-center justify-between text-xs'>
                            <span className='text-muted-foreground'>Devuelto</span>
                            <span className='font-semibold text-foreground'>
                              {formatNumber(perReturned)}%
                            </span>
                          </div>
                          <div className='h-1.5 w-full overflow-hidden rounded-full bg-muted'>
                            <div
                              className='h-full rounded-full bg-amber-500 transition-all'
                              style={{ width: `${perReturned}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Franja compacta de Trazabilidad */}
                {(receipt.creation || receipt.modified || receipt.owner) && (
                  <div className='flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border border-emerald-950/10 bg-white px-4 py-2.5 text-xs text-muted-foreground shadow-xs dark:bg-card'>
                    <span className='inline-flex items-center gap-1.5 font-semibold text-foreground'>
                      <IconClock className='h-3.5 w-3.5 text-emerald-700' />
                      Trazabilidad
                    </span>
                    {receipt.owner && (
                      <span>
                        Creado por: <strong className='text-foreground'>{receipt.owner}</strong>
                      </span>
                    )}
                    {receipt.creation && (
                      <span>
                        Creación:{' '}
                        <strong className='text-foreground'>
                          {new Date(receipt.creation).toLocaleString('es-CO')}
                        </strong>
                      </span>
                    )}
                    {receipt.modified_by && (
                      <span>
                        Último cambio:{' '}
                        <strong className='text-foreground'>{receipt.modified_by}</strong>
                      </span>
                    )}
                    {receipt.modified && (
                      <span>
                        Actualizado:{' '}
                        <strong className='text-foreground'>
                          {new Date(receipt.modified).toLocaleString('es-CO')}
                        </strong>
                      </span>
                    )}
                  </div>
                )}

                {/* Tabla corporativa blanca de Ítems */}
                <Card className='overflow-hidden rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
                  <CardHeader className='flex flex-row items-center justify-between px-4 py-3'>
                    <CardTitle className='flex items-center gap-2 text-sm font-semibold text-foreground'>
                      <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                        <IconPackage className='h-3.5 w-3.5' />
                      </span>
                      {t('purchase_receipt.items')}
                    </CardTitle>
                    <Badge
                      variant='outline'
                      className='border-emerald-200 bg-emerald-50/70 text-[11px] font-semibold text-emerald-800'
                    >
                      {(receipt.items || []).length}{' '}
                      {(receipt.items || []).length === 1 ? 'ítem' : 'ítems'}
                    </Badge>
                  </CardHeader>
                  <Separator />
                  <CardContent className='p-0'>
                    <div className='overflow-x-auto'>
                      <table className='w-full text-sm'>
                        <thead>
                          <tr className='border-b bg-muted/35 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                            <th className='w-10 px-3 py-2.5 text-center'>#</th>
                            <th className='px-4 py-2.5 text-left'>
                              {t('purchase_receipt.item_code')}
                            </th>
                            <th className='px-4 py-2.5 text-left'>
                              {t('purchase_receipt.item_name')}
                            </th>
                            <th className='px-4 py-2.5 text-left'>
                              {t('purchase_receipt.warehouse')}
                            </th>
                            <th className='px-4 py-2.5 text-left'>Lote</th>
                            <th className='px-4 py-2.5 text-right'>{t('purchase_receipt.qty')}</th>
                            <th className='px-4 py-2.5 text-right'>
                              {t('purchase_receipt.rate')}
                            </th>
                            <th className='px-4 py-2.5 text-right'>
                              {t('purchase_receipt.amount')}
                            </th>
                          </tr>
                        </thead>
                        <tbody className='divide-y'>
                          {(receipt.items || []).map((item, index) => (
                            <tr key={index} className='transition-colors hover:bg-muted/20'>
                              <td className='px-3 py-2.5 text-center text-xs text-muted-foreground'>
                                {index + 1}
                              </td>
                              <td className='px-4 py-2.5 font-mono text-xs font-semibold text-foreground'>
                                {item.item_code}
                              </td>
                              <td className='px-4 py-2.5'>
                                <p className='font-medium text-foreground'>{item.item_name}</p>
                                {item.description &&
                                  item.description.trim() !== (item.item_name || '').trim() && (
                                    <p className='text-xs text-muted-foreground'>
                                      {item.description}
                                    </p>
                                  )}
                              </td>
                              <td className='px-4 py-2.5 text-xs text-muted-foreground'>
                                {item.warehouse || '—'}
                              </td>
                              <td className='px-4 py-2.5 font-mono text-xs text-muted-foreground'>
                                {item.batch_no || '—'}
                              </td>
                              <td className='px-4 py-2.5 text-right font-semibold text-foreground'>
                                {formatNumber(item.qty)}
                              </td>
                              <td className='px-4 py-2.5 text-right text-muted-foreground'>
                                {formatNumber(item.rate ?? 0)}
                              </td>
                              <td className='px-4 py-2.5 text-right font-semibold text-emerald-900'>
                                {receipt.currency || 'COP'} {formatNumber(item.amount ?? 0)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className='border-t bg-emerald-50/40 font-semibold'>
                            <td
                              colSpan={5}
                              className='px-4 py-2.5 text-right text-xs uppercase tracking-wide text-muted-foreground'
                            >
                              Total Recepción
                            </td>
                            <td className='px-4 py-2.5 text-right text-foreground'>
                              {formatNumber(totalQty)}
                            </td>
                            <td className='px-4 py-2.5' />
                            <td className='px-4 py-2.5 text-right text-base font-bold text-emerald-950'>
                              {receipt.currency || 'COP'} {formatNumber(receipt.grand_total ?? 0)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </>
            );
          })()}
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
