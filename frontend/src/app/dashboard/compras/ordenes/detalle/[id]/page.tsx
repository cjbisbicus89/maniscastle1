'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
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
  IconBriefcase,
  IconCalendar,
  IconCheck,
  IconClock,
  IconCoin,
  IconEdit,
  IconPackage,
  IconX,
  IconTrash,
  IconTruck,
  IconPrinter,
} from '@tabler/icons-react';
import { formatNumber } from '@/lib/utils';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import PageContainer from '@/components/layout/page-container';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { PurchaseOrder } from '@/features/compras/types/purchase.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import CorporateSignaturesFooter from '@/components/print/CorporateSignaturesFooter';
import PrintWithSignaturesButton, {
  usePrintSignatures,
} from '@/components/print/PrintWithSignaturesButton';

const CANCEL_PRESET_REASONS = [
  'Error en cantidades o precios',
  'Cambio de proveedor',
  'Orden de compra duplicada',
  'Solicitud cancelada por gerencia / producción',
  'Incumplimiento de fecha de entrega',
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

export default function DetalleOrdenPage() {
  const { t } = useTranslation(['purchases', 'common']);
  const { translateStatus } = useStatusTranslation();
  const params = useParams();
  const router = useRouter();
  const { activeRole, isAdmin, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/compras/ordenes/listado');
  const hasLeadership = isAdmin || isLeadershipRole(activeRole);
  const canEdit = Boolean(isAdmin || routePerm?.canEdit);
  const canCancel = Boolean(hasLeadership && (isAdmin || routePerm?.canDelete || routePerm?.canEdit));
  const canDeleteDraft = Boolean(hasLeadership && (isAdmin || routePerm?.canDelete));

  const [order, setOrder] = useState<PurchaseOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Modales Shadcn (sin confirm() nativo)
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelPreset, setCancelPreset] = useState(CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const effectiveCancelReason = useMemo(() => {
    const extra = cancelDetails.trim();
    if (cancelPreset === 'Otro motivo') return extra;
    return extra ? `${cancelPreset} — ${extra}` : cancelPreset;
  }, [cancelPreset, cancelDetails]);

  const signatureLabels = useMemo<[string, string, string]>(
    () => [
      t('common:print_signature_1', 'Elaborado por'),
      t('common:print_signature_2', 'Revisado por'),
      t('common:print_signature_3', 'Aprobado por'),
    ],
    [t],
  );
  const { slots: signatureSlots, setSlots: setSignatureSlots } = usePrintSignatures(
    (params.id as string) || '',
    signatureLabels,
  );

  const loadOrder = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await purchaseManagementService.getPurchaseOrder(params.id as string);
      if (response.success && response.data) {
        setOrder(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar orden');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [params.id]);

  const handleSubmit = async () => {
    try {
      setActionLoading('submit');
      await purchaseManagementService.submitPurchaseOrder(params.id as string);
      toast.success(t('purchase_order.submit_success'));
      loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('purchase_order.error_submit'));
    } finally {
      setActionLoading(null);
    }
  };

  const openCancelDialog = () => {
    setCancelPreset(CANCEL_PRESET_REASONS[0]);
    setCancelDetails('');
    setCancelConfirmId('');
    setCancelModalError(null);
    setCancelOpen(true);
  };

  const handleConfirmCancel = async () => {
    if (!order) return;
    if (cancelConfirmId.trim() !== order.name) return;
    if (effectiveCancelReason.trim().length < 6) {
      setCancelModalError('Indica un motivo de anulación (mínimo 6 caracteres).');
      return;
    }
    try {
      setActionLoading('cancel');
      setCancelModalError(null);
      await purchaseManagementService.cancelPurchaseOrder(
        order.name,
        effectiveCancelReason.trim(),
      );
      toast.success(t('purchase_order.cancel_success'));
      setCancelOpen(false);
      await loadOrder();
    } catch (err) {
      setCancelModalError(
        err instanceof Error ? err.message : t('purchase_order.error_cancel'),
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!order) return;
    try {
      setActionLoading('delete');
      await purchaseManagementService.deletePurchaseOrder(order.name);
      toast.success(t('purchase_order.delete_success'));
      setDeleteOpen(false);
      router.push('/dashboard/compras/ordenes/listado');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('purchase_order.error_delete'));
      setDeleteOpen(false);
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <div className="p-3 sm:p-4 lg:p-6">{t('common:loading')}</div>;

  if (error) return <div className="p-3 sm:p-4 lg:p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  if (!order) return <div className="p-3 sm:p-4 lg:p-6">{t('purchase_order.not_found')}</div>;

  const statusBadgeClass =
    order.docstatus === 2 || order.status === 'Cancelled'
      ? 'border-red-300 bg-red-50 text-red-800'
      : order.docstatus === 0 || order.status === 'Draft'
        ? 'border-amber-300 bg-amber-50 text-amber-900'
        : 'border-emerald-300 bg-emerald-50 text-emerald-800';

  const perReceived = Math.min(100, Math.max(0, Number(order.per_received) || 0));
  const perBilled = Math.min(100, Math.max(0, Number(order.per_billed) || 0));

  return (
    <PageContainer scrollable>
      <div className="w-full space-y-4 print:max-w-full print:w-full print:m-0 print:p-0">
        {/* Barra superior ejecutiva — oculta en impresión */}
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between print:hidden">
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/dashboard/compras/ordenes/listado">
              <Button variant="outline" size="sm" className="h-9 gap-1.5">
                <IconArrowLeft className="h-4 w-4" /> {t('common:back')}
              </Button>
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
                  {order.name}
                </h1>
                <Badge variant="outline" className={`text-[11px] font-semibold ${statusBadgeClass}`}>
                  {translateStatus(order.status)}
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {order.docstatus === 1 && (
              <Link href={`/dashboard/compras/recepciones/nueva?from_po=${encodeURIComponent(order.name)}`}>
                <Button size="sm" className="h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800">
                  <IconTruck className="h-4 w-4" />
                  {t('purchase_order.create_receipt')}
                </Button>
              </Link>
            )}
            <PrintWithSignaturesButton
              documentCode={order.name}
              signatureLabels={signatureLabels}
              slots={signatureSlots}
              onChangeSlots={setSignatureSlots}
              buttonLabel={t('common:print')}
            />
            {order.docstatus === 0 && canEdit && (
              <Link href={`/dashboard/compras/ordenes/actualizar/${encodeURIComponent(order.name)}`}>
                <Button variant="outline" size="sm" className="h-9 gap-1.5">
                  <IconEdit className="h-4 w-4" />
                  {t('common:edit')}
                </Button>
              </Link>
            )}
            {order.docstatus === 0 && canEdit && (
              <Button
                size="sm"
                onClick={handleSubmit}
                disabled={actionLoading === 'submit'}
                className="h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800"
              >
                <IconCheck className="h-4 w-4" />
                {actionLoading === 'submit' ? t('common:loading') : t('purchase_order.submit_order')}
              </Button>
            )}
            {order.docstatus === 1 && canCancel && (
              <Button
                variant="outline"
                size="sm"
                onClick={openCancelDialog}
                disabled={actionLoading === 'cancel'}
                className="h-9 gap-1.5 border-red-300 text-red-700 hover:bg-red-50 hover:text-red-800"
              >
                <IconBan className="h-4 w-4" />
                {actionLoading === 'cancel' ? t('common:loading') : t('purchase_order.cancel_order')}
              </Button>
            )}
            {order.docstatus === 0 && canDeleteDraft && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setDeleteOpen(true)}
                disabled={actionLoading === 'delete'}
                className="h-9 gap-1.5"
              >
                <IconTrash className="h-4 w-4" />
                {actionLoading === 'delete' ? t('common:loading') : t('purchase_order.delete_order')}
              </Button>
            )}
          </div>
        </div>

        {/* Banner de solo lectura cuando está anulada */}
        {order.docstatus === 2 && (
          <Alert className="border-red-300 bg-red-50/70 text-red-900 print:hidden">
            <IconAlertTriangle className="h-4 w-4 text-red-700" />
            <AlertDescription>
              Esta Orden de Compra se encuentra <strong>Anulada</strong> en el sistema y es de solo lectura.
            </AlertDescription>
          </Alert>
        )}

        {/* ================================================================ */}
        {/* FORMATO DEDICADO DE IMPRESIÓN (1 HOJA COMPACTA Y PROFESIONAL)    */}
        {/* ================================================================ */}
        <style>{`@media print { @page { size: auto; margin: 10mm 12mm; } }`}</style>
        <div className="hidden print:block text-[11px] leading-snug text-black">
          {/* Encabezado corporativo */}
          <div className="flex items-start justify-between border-b-2 border-emerald-900 pb-2.5">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-real.png"
                alt="Mani's Castle"
                className="h-12 w-auto object-contain"
              />
              <div>
                <p className="text-sm font-bold uppercase tracking-wide text-emerald-950">
                  {order.company || "Mani's Castle"}
                </p>
                <p className="text-[10px] text-gray-600">
                  ERP Frutos Secos · Gestión de Abastecimiento
                </p>
              </div>
            </div>
            <div className="text-right">
              <h1 className="text-base font-extrabold uppercase tracking-wide text-emerald-950">
                Orden de Compra
              </h1>
              <p className="font-mono text-xs font-bold text-black">{order.name}</p>
              <p className="text-[10px] text-gray-600">
                Estado: <strong className="text-black">{translateStatus(order.status)}</strong> ·
                Impreso:{' '}
                {new Date().toLocaleDateString('es-CO', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                })}
              </p>
            </div>
          </div>

          {/* Bloque compacto de datos generales (2 columnas sin desperdicio de espacio) */}
          <div className="mt-2.5 grid grid-cols-12 gap-2.5">
            <div className="col-span-7 rounded border border-gray-300 p-2">
              <p className="mb-1 border-b border-gray-200 pb-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-950">
                Datos del Proveedor y Logística
              </p>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                <div className="col-span-2">
                  <span className="text-gray-500">Proveedor: </span>
                  <strong className="text-black">{order.supplier_name || order.supplier}</strong>
                </div>
                {order.contact_email && (
                  <div className="col-span-2">
                    <span className="text-gray-500">Correo: </span>
                    <span className="text-black">{order.contact_email}</span>
                  </div>
                )}
                {order.incoterm && (
                  <div>
                    <span className="text-gray-500">Incoterm: </span>
                    <strong className="text-black">{order.incoterm}</strong>
                  </div>
                )}
                {order.transporter && (
                  <div>
                    <span className="text-gray-500">Transportador: </span>
                    <span className="text-black">{order.transporter}</span>
                  </div>
                )}
                {order.terms && (
                  <div className="col-span-2 mt-0.5 whitespace-pre-line border-t border-gray-200 pt-1 text-[10px] text-gray-800">
                    {order.terms}
                  </div>
                )}
              </div>
            </div>

            <div className="col-span-5 rounded border border-gray-300 p-2">
              <p className="mb-1 border-b border-gray-200 pb-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-950">
                Condiciones del Documento
              </p>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                <div>
                  <span className="text-gray-500">Fecha Orden: </span>
                  <strong className="block text-black">{order.transaction_date}</strong>
                </div>
                <div>
                  <span className="text-gray-500">Fecha Entrega: </span>
                  <strong className="block text-black">{order.schedule_date}</strong>
                </div>
                <div>
                  <span className="text-gray-500">Moneda: </span>
                  <strong className="text-black">{order.currency}</strong>
                </div>
                <div>
                  <span className="text-gray-500">Cant. Total: </span>
                  <strong className="text-black">{formatNumber(order.total_qty ?? 0)}</strong>
                </div>
                {order.buying_price_list && (
                  <div className="col-span-2">
                    <span className="text-gray-500">Lista de precios: </span>
                    <span className="text-black">{order.buying_price_list}</span>
                  </div>
                )}
                {order.payment_schedule && order.payment_schedule.length > 0 && (
                  <div className="col-span-2 border-t border-gray-200 pt-1 text-[10px]">
                    <span className="text-gray-500">Pago programado: </span>
                    <strong className="text-black">
                      {order.payment_schedule
                        .map(
                          (s) =>
                            `${s.due_date} (${formatNumber(s.invoice_portion)}%: ${order.currency} ${formatNumber(s.payment_amount)})`,
                        )
                        .join(' · ')}
                    </strong>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Tabla compacta de Ítems (formato factura real) */}
          <div className="mt-2.5">
            <div className='mb-1 text-[11px] font-medium text-slate-500 sm:hidden print:hidden'>Desliza horizontalmente para ver el detalle completo →</div><table className="w-full border-collapse border border-gray-300 text-[10.5px]">
              <thead>
                <tr className="bg-emerald-900 text-white">
                  <th className="border border-gray-300 px-1.5 py-1 text-center font-semibold w-7">#</th>
                  <th className="border border-gray-300 px-2 py-1 text-left font-semibold w-24">Código</th>
                  <th className="border border-gray-300 px-2 py-1 text-left font-semibold">Producto / Descripción</th>
                  <th className="border border-gray-300 px-2 py-1 text-left font-semibold w-24">Grupo</th>
                  <th className="border border-gray-300 px-2 py-1 text-right font-semibold w-16">Cant.</th>
                  <th className="border border-gray-300 px-2 py-1 text-right font-semibold w-20">Vlr. Unit.</th>
                  <th className="border border-gray-300 px-2 py-1 text-right font-semibold w-24">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item, idx) => (
                  <tr key={idx} className={idx % 2 === 1 ? 'bg-gray-50' : 'bg-white'}>
                    <td className="border border-gray-300 px-1.5 py-1 text-center text-gray-600">
                      {idx + 1}
                    </td>
                    <td className="border border-gray-300 px-2 py-1 font-mono font-semibold text-black">
                      {item.item_code}
                    </td>
                    <td className="border border-gray-300 px-2 py-1 text-black">
                      <span className="font-semibold">{item.item_name}</span>
                      {item.description &&
                        item.description.trim() !== (item.item_name || '').trim() && (
                          <span className="block text-[9.5px] text-gray-600">
                            {item.description}
                          </span>
                        )}
                    </td>
                    <td className="border border-gray-300 px-2 py-1 text-gray-700">
                      {item.item_group || '—'}
                    </td>
                    <td className="border border-gray-300 px-2 py-1 text-right font-medium text-black">
                      {formatNumber(item.qty)}
                    </td>
                    <td className="border border-gray-300 px-2 py-1 text-right text-black">
                      {formatNumber(item.rate)}
                    </td>
                    <td className="border border-gray-300 px-2 py-1 text-right font-semibold text-black">
                      {formatNumber(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totales + Valor en Letras en una sola fila */}
          <div className="mt-2.5 grid grid-cols-12 items-start gap-2.5">
            <div className="col-span-7 space-y-1.5">
              {order.in_words && (
                <div className="rounded border border-gray-300 bg-gray-50 px-2.5 py-1.5">
                  <span className="text-[9.5px] font-bold uppercase text-gray-500">
                    Valor en Letras:{' '}
                  </span>
                  <span className="text-[10.5px] font-semibold italic text-black">
                    {order.in_words}
                  </span>
                </div>
              )}
              {(order.remarks || order.customer_notes) && (
                <div className="rounded border border-gray-200 px-2.5 py-1.5 text-[10px] text-gray-700">
                  <strong>Observaciones: </strong>
                  {[order.remarks, order.customer_notes].filter(Boolean).join(' · ')}
                </div>
              )}
            </div>

            <div className="col-span-5 rounded border border-gray-300 p-2">
              <div className="flex justify-between py-0.5 text-[10.5px]">
                <span className="text-gray-600">Subtotal Neto:</span>
                <span className="font-medium text-black">
                  {order.currency} {formatNumber(order.net_total ?? order.grand_total)}
                </span>
              </div>
              {Number(order.total_taxes_and_charges) > 0 && (
                <div className="flex justify-between py-0.5 text-[10.5px]">
                  <span className="text-gray-600">Impuestos:</span>
                  <span className="font-medium text-black">
                    {order.currency} {formatNumber(order.total_taxes_and_charges)}
                  </span>
                </div>
              )}
              {Number(order.discount_amount) > 0 && (
                <div className="flex justify-between py-0.5 text-[10.5px]">
                  <span className="text-gray-600">Descuento:</span>
                  <span className="font-medium text-black">
                    -{order.currency} {formatNumber(order.discount_amount)}
                  </span>
                </div>
              )}
              <div className="mt-1 flex justify-between border-t border-emerald-900 pt-1 text-xs font-extrabold text-emerald-950">
                <span>TOTAL GENERAL:</span>
                <span>
                  {order.currency} {formatNumber(order.grand_total)}
                </span>
              </div>
            </div>
          </div>

          {/* Firmas compactas (Manual o Electrónica) en la misma hoja */}
          <CorporateSignaturesFooter labels={signatureLabels} slots={signatureSlots} />
        </div>

        {/* Vista interactiva de pantalla — oculta al imprimir para ahorrar papel */}
        <div className="space-y-4 print:hidden">

        {/* Error */}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Cinta única ejecutiva: Información de la Orden + Resumen Financiero */}
        <div className="print-no-break rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card">
          <div className="grid grid-cols-1 divide-y divide-emerald-950/10 xl:grid-cols-12 xl:divide-x xl:divide-y-0">
            {/* Izquierda (8 cols): Datos del Proveedor, Fechas y Logística */}
            <div className="p-4 xl:col-span-8">
              <div className="mb-3 flex items-center gap-2 border-b border-emerald-950/10 pb-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
                  <IconBriefcase className="h-3.5 w-3.5" />
                </span>
                <span className="text-xs font-bold uppercase tracking-wide text-foreground">
                  {t('purchase_order.information')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-x-5 gap-y-2.5 sm:grid-cols-4">
                <div className="col-span-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {t('purchase_order.supplier')}
                  </p>
                  <p className="text-sm font-bold text-foreground">
                    {order.supplier_name || order.supplier}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {t('purchase_order.date')}
                  </p>
                  <p className="text-xs font-semibold text-foreground">{order.transaction_date}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {t('purchase_order.delivery_date')}
                  </p>
                  <p className="text-xs font-semibold text-foreground">{order.schedule_date}</p>
                </div>

                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {t('purchase_order.currency')}
                  </p>
                  <p className="text-xs font-semibold text-foreground">{order.currency}</p>
                </div>
                {order.company && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {t('purchase_order.company')}
                    </p>
                    <p className="text-xs font-semibold text-foreground">{order.company}</p>
                  </div>
                )}
                {order.incoterm && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {t('purchase_order.incoterm')}
                    </p>
                    <p className="text-xs font-semibold text-foreground">{order.incoterm}</p>
                  </div>
                )}
                {order.buying_price_list && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Lista de Precios
                    </p>
                    <p className="text-xs font-semibold text-foreground">{order.buying_price_list}</p>
                  </div>
                )}

                {order.contact_email && (
                  <div className="col-span-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {t('purchase_order.contact_email')}
                    </p>
                    <p className="truncate text-xs font-medium text-foreground">{order.contact_email}</p>
                  </div>
                )}
                {order.transporter && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {t('purchase_order.transporter')}
                    </p>
                    <p className="text-xs font-medium text-foreground">{order.transporter}</p>
                  </div>
                )}
                {order.transporter_contact_no && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {t('purchase_order.transporter_phone')}
                    </p>
                    <p className="text-xs font-medium text-foreground">{order.transporter_contact_no}</p>
                  </div>
                )}
                {order.shipping_address_name && (
                  <div className="col-span-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {t('purchase_order.shipping_address')}
                    </p>
                    <p className="text-xs font-medium text-foreground">{order.shipping_address_name}</p>
                  </div>
                )}
                {order.billing_address_name && (
                  <div className="col-span-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {t('purchase_order.billing_address')}
                    </p>
                    <p className="text-xs font-medium text-foreground">{order.billing_address_name}</p>
                  </div>
                )}
              </div>

              {(order.terms || order.remarks || order.customer_notes) && (
                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-emerald-950/10 pt-2.5 sm:grid-cols-2">
                  {order.terms && (
                    <div className={order.remarks || order.customer_notes ? '' : 'sm:col-span-2'}>
                      <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Términos y Logística
                      </p>
                      <div className="whitespace-pre-line rounded-md border bg-muted/30 px-2.5 py-1.5 text-xs leading-snug text-foreground">
                        {order.terms}
                      </div>
                    </div>
                  )}
                  {(order.remarks || order.customer_notes) && (
                    <div className="space-y-1.5">
                      {order.remarks && (
                        <div>
                          <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            {t('purchase_order.remarks')}
                          </p>
                          <div className="whitespace-pre-line rounded-md border bg-muted/30 px-2.5 py-1.5 text-xs text-foreground">
                            {order.remarks}
                          </div>
                        </div>
                      )}
                      {order.customer_notes && (
                        <div>
                          <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            {t('purchase_order.customer_notes')}
                          </p>
                          <div className="whitespace-pre-line rounded-md border bg-muted/30 px-2.5 py-1.5 text-xs text-foreground">
                            {order.customer_notes}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Derecha (4 cols): Resumen Financiero y Avance */}
            <div className="flex flex-col justify-between gap-3 p-4 xl:col-span-4">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 border-b border-emerald-950/10 pb-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
                    <IconCoin className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wide text-foreground">
                    {t('purchase_order.financial_info')}
                  </span>
                </div>

                {/* Total destacado + Cantidad */}
                <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-800/80">
                      {t('purchase_order.grand_total')}
                    </p>
                    <p className="text-xl font-bold tracking-tight text-emerald-950">
                      {order.currency} {formatNumber(order.grand_total)}
                    </p>
                  </div>
                  {order.total_qty !== undefined && (
                    <div className="text-right">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-800/80">
                        Cant. Total
                      </p>
                      <p className="text-base font-bold text-emerald-900">
                        {formatNumber(order.total_qty)}
                      </p>
                    </div>
                  )}
                </div>

                {/* Desglose compacto */}
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Subtotal Neto</p>
                    <p className="font-semibold text-foreground">{formatNumber(order.net_total ?? order.grand_total)}</p>
                  </div>
                  {Number(order.total_taxes_and_charges) > 0 && (
                    <div>
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Impuestos</p>
                      <p className="font-semibold text-foreground">{formatNumber(order.total_taxes_and_charges)}</p>
                    </div>
                  )}
                  {Number(order.discount_amount) > 0 && (
                    <div>
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Descuento</p>
                      <p className="font-semibold text-emerald-700">-{formatNumber(order.discount_amount)}</p>
                    </div>
                  )}
                  {Number(order.advance_paid) > 0 && (
                    <div>
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Anticipo</p>
                      <p className="font-semibold text-foreground">{formatNumber(order.advance_paid)}</p>
                    </div>
                  )}
                  {Number(order.total_net_weight) > 0 && (
                    <div>
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Peso Neto</p>
                      <p className="font-semibold text-foreground">{formatNumber(order.total_net_weight)} kg</p>
                    </div>
                  )}
                </div>

                {order.in_words && (
                  <div className="rounded-md border bg-muted/30 px-2.5 py-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Valor en Letras
                    </p>
                    <p className="text-[11px] font-medium italic text-foreground">{order.in_words}</p>
                  </div>
                )}
              </div>

              {/* Barras compactas de cumplimiento (% Recibido y % Facturado) */}
              <div className="grid grid-cols-2 gap-3 border-t border-emerald-950/10 pt-2.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">Recibido</span>
                    <span className="font-semibold text-foreground">{formatNumber(perReceived)}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all"
                      style={{ width: `${perReceived}%` }}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">Facturado</span>
                    <span className="font-semibold text-foreground">{formatNumber(perBilled)}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all"
                      style={{ width: `${perBilled}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Franja compacta de Trazabilidad (reemplaza las 2 tarjetas grandes vacías) */}
        {(order.creation || order.modified || order.owner || order.project || order.cost_center) && (
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-xl border border-emerald-950/10 bg-white px-4 py-2.5 text-xs text-muted-foreground shadow-xs dark:bg-card print:hidden">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <IconClock className="h-3.5 w-3.5 text-emerald-700" />
                Trazabilidad
              </span>
              {order.owner && (
                <span>
                  Creado por: <strong className="text-foreground">{order.owner}</strong>
                </span>
              )}
              {order.creation && (
                <span>
                  Creación:{' '}
                  <strong className="text-foreground">
                    {new Date(order.creation).toLocaleString('es-CO')}
                  </strong>
                </span>
              )}
              {order.modified_by && (
                <span>
                  Último cambio: <strong className="text-foreground">{order.modified_by}</strong>
                </span>
              )}
              {order.modified && (
                <span>
                  Actualizado:{' '}
                  <strong className="text-foreground">
                    {new Date(order.modified).toLocaleString('es-CO')}
                  </strong>
                </span>
              )}
            </div>
            {(order.project || order.cost_center || order.payment_terms_template) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {order.payment_terms_template && (
                  <span>
                    Pago: <strong className="text-foreground">{order.payment_terms_template}</strong>
                  </span>
                )}
                {order.project && (
                  <span>
                    Proyecto: <strong className="text-foreground">{order.project}</strong>
                  </span>
                )}
                {order.cost_center && (
                  <span>
                    Centro de costos: <strong className="text-foreground">{order.cost_center}</strong>
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Cronograma de Pagos — tabla blanca compacta */}
        {order.payment_schedule && order.payment_schedule.length > 0 && (
          <Card className="overflow-hidden rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card">
            <CardHeader className="px-4 py-3">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
                  <IconCalendar className="h-3.5 w-3.5" />
                </span>
                {t('purchase_order.payment_schedule')}
              </CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="p-0">
              <div className="overflow-x-auto [touch-action:pan-x_pan-y] [-webkit-overflow-scrolling:touch]">
                <div className='mb-1 text-[11px] font-medium text-slate-500 sm:hidden print:hidden'>Desliza horizontalmente para ver el detalle completo →</div><table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/35 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-2.5 text-left">{t('purchase_order.due_date')}</th>
                      <th className="px-4 py-2.5 text-right">{t('purchase_order.invoice_portion')}</th>
                      <th className="px-4 py-2.5 text-right">{t('purchase_order.payment_amount')}</th>
                      <th className="px-4 py-2.5 text-right">{t('purchase_order.outstanding')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {order.payment_schedule.map((schedule, index) => (
                      <tr key={index} className="transition-colors hover:bg-muted/20">
                        <td className="px-4 py-2.5 font-medium text-foreground">{schedule.due_date}</td>
                        <td className="px-4 py-2.5 text-right text-muted-foreground">
                          {formatNumber(schedule.invoice_portion)}%
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-foreground">
                          {order.currency} {formatNumber(schedule.payment_amount)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-emerald-800">
                          {order.currency} {formatNumber(schedule.outstanding)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tabla corporativa de Ítems */}
        <Card className="overflow-hidden rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card">
          <CardHeader className="flex flex-row items-center justify-between px-4 py-3">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
                <IconPackage className="h-3.5 w-3.5" />
              </span>
              {t('purchase_order.items')}
            </CardTitle>
            <Badge
              variant="outline"
              className="border-emerald-200 bg-emerald-50/70 text-[11px] font-semibold text-emerald-800"
            >
              {order.items.length} {order.items.length === 1 ? 'ítem' : 'ítems'}
            </Badge>
          </CardHeader>
          <Separator />
          <CardContent className="p-0">
            <div className="overflow-x-auto [touch-action:pan-x_pan-y] [-webkit-overflow-scrolling:touch]">
              <div className='mb-1 text-[11px] font-medium text-slate-500 sm:hidden print:hidden'>Desliza horizontalmente para ver el detalle completo →</div><table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/35 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <th className="w-10 px-3 py-2.5 text-center">#</th>
                    <th className="px-4 py-2.5 text-left">{t('purchase_order.item_code')}</th>
                    <th className="px-4 py-2.5 text-left">{t('purchase_order.item_name')}</th>
                    <th className="px-4 py-2.5 text-left">{t('purchase_order.item_group')}</th>
                    <th className="px-4 py-2.5 text-right">{t('purchase_order.qty')}</th>
                    <th className="px-4 py-2.5 text-right">{t('purchase_order.rate')}</th>
                    <th className="px-4 py-2.5 text-right">{t('purchase_order.amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {order.items.map((item, index) => (
                    <tr key={index} className="transition-colors hover:bg-muted/20">
                      <td className="px-3 py-2.5 text-center text-xs text-muted-foreground">
                        {index + 1}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold text-foreground">
                        {item.item_code}
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-foreground">{item.item_name}</p>
                        {item.description &&
                          item.description.trim() !== (item.item_name || '').trim() && (
                            <p className="text-xs text-muted-foreground">{item.description}</p>
                          )}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {item.item_group || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-foreground">
                        {formatNumber(item.qty)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-muted-foreground">
                        {formatNumber(item.rate)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-emerald-900">
                        {order.currency} {formatNumber(item.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t bg-emerald-50/40 font-semibold">
                    <td colSpan={4} className="px-4 py-2.5 text-right text-xs uppercase tracking-wide text-muted-foreground">
                      Total Orden
                    </td>
                    <td className="px-4 py-2.5 text-right text-foreground">
                      {formatNumber(order.total_qty ?? 0)}
                    </td>
                    <td className="px-4 py-2.5" />
                    <td className="px-4 py-2.5 text-right text-base font-bold text-emerald-950">
                      {order.currency} {formatNumber(order.grand_total)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Acción crear recepción — oculta en impresión */}
        {order.docstatus === 1 && (
          <div className="print:hidden">
            <Link href={`/dashboard/compras/recepciones/nueva?from_po=${order.name}`}>
              <Button className="min-h-[44px]">
                <IconTruck className="mr-2 h-4 w-4" />
                {t('purchase_order.create_receipt')}
              </Button>
            </Link>
          </div>
        )}
        </div>

      </div>

      {/* Modal de Anulación auditada con motivo y doble confirmación */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-700">
              <IconBan className="h-5 w-5" />
              Anular Orden de Compra
            </DialogTitle>
            <DialogDescription>
              Esta acción anulará la orden <strong>{order.name}</strong> en el sistema. Indica el
              motivo y escribe el código exacto para confirmar.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-1">
            {cancelModalError && (
              <Alert variant="destructive">
                <AlertDescription>{cancelModalError}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs">Motivo de anulación</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm"
                value={cancelPreset}
                onChange={(e) => setCancelPreset(e.target.value)}
              >
                {CANCEL_PRESET_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {reason}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">
                Detalle adicional {cancelPreset === 'Otro motivo' ? '(obligatorio)' : '(opcional)'}
              </Label>
              <Input
                value={cancelDetails}
                onChange={(e) => setCancelDetails(e.target.value)}
                placeholder="Explica brevemente el motivo de anulación..."
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">
                Escribe <span className="select-all font-mono font-bold">{order.name}</span> para confirmar
              </Label>
              <Input
                value={cancelConfirmId}
                onChange={(e) => setCancelConfirmId(e.target.value)}
                placeholder={order.name}
                autoComplete="off"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setCancelOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={
                actionLoading === 'cancel' ||
                cancelConfirmId.trim() !== order.name ||
                effectiveCancelReason.trim().length < 6
              }
              onClick={handleConfirmCancel}
            >
              <IconBan className="mr-1.5 h-4 w-4" />
              {actionLoading === 'cancel' ? 'Anulando...' : 'Confirmar Anulación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Eliminación de Borrador */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-red-700">Eliminar Borrador</DialogTitle>
            <DialogDescription>
              ¿Deseas eliminar permanentemente el borrador <strong>{order.name}</strong> en
              el sistema? Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={actionLoading === 'delete'}
              onClick={handleConfirmDelete}
            >
              <IconTrash className="mr-1.5 h-4 w-4" />
              {actionLoading === 'delete' ? 'Eliminando...' : 'Eliminar Borrador'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
