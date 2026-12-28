'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import CorporatePrintDocument from '@/components/print/CorporatePrintDocument';
import PrintWithSignaturesButton, {
  usePrintSignatures,
} from '@/components/print/PrintWithSignaturesButton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
import {
  IconArrowLeft,
  IconBan,
  IconBuildingFactory,
  IconCheck,
  IconClipboardList,
  IconClock,
  IconEdit,
  IconPackage,
  IconTrash,
  IconTruckDelivery,
  IconX,
} from '@tabler/icons-react';
import { formatNumber } from '@/lib/utils';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { WorkOrder } from '@/features/produccion/types/production.types';

export default function DetalleOrdenPage() {
  const { t } = useTranslation(['production', 'common']);
  const { translateStatus } = useStatusTranslation();
  const params = useParams();
  const router = useRouter();
  const orderId = decodeURIComponent(String(params.id || ''));

  const [order, setOrder] = useState<WorkOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const signatureLabels = useMemo<[string, string, string]>(
    () => ['Planificador Producción', 'Supervisor Planta', 'Aprobado por'],
    [],
  );
  const { slots: signatureSlots, setSlots: setSignatureSlots } = usePrintSignatures(
    orderId,
    signatureLabels,
  );

  const loadOrder = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getWorkOrder(orderId);
      if (response.success && response.data) {
        setOrder(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar orden de fabricación');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const handleSubmit = async () => {
    try {
      setActionLoading('submit');
      setError(null);
      await productionManagementService.submitWorkOrder(orderId);
      setSuccessMsg(`Orden ${orderId} liberada correctamente a planta.`);
      await loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al enviar orden');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancel = async () => {
    try {
      setActionLoading('cancel');
      setError(null);
      await productionManagementService.cancelWorkOrder(orderId);
      setCancelOpen(false);
      setSuccessMsg(`Orden ${orderId} anulada correctamente.`);
      await loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al anular orden');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    try {
      setActionLoading('delete');
      setError(null);
      await productionManagementService.deleteWorkOrder(orderId);
      router.push('/dashboard/produccion/ordenes/listado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar orden');
      setDeleteOpen(false);
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <PageContainer>
        <div className='space-y-4'>
          <div className='h-14 animate-pulse rounded-xl bg-muted' />
          <div className='h-56 animate-pulse rounded-xl bg-muted' />
        </div>
      </PageContainer>
    );
  }

  if (!order) {
    return (
      <PageContainer>
        <Alert variant='destructive'>
          <AlertDescription>{error || 'Orden de fabricación no encontrada.'}</AlertDescription>
        </Alert>
      </PageContainer>
    );
  }

  const isCancelled = order.docstatus === 2 || order.status === 'Cancelled';
  const isDraft = order.docstatus === 0 || order.status === 'Draft';
  const isSubmitted = !isCancelled && !isDraft;
  const qty = Number(order.qty || 0);
  const produced = Number(order.produced_qty || 0);
  const transferred = Number(order.material_transferred_for_manufacturing || 0);
  const loss = Number(order.process_loss_qty || 0);
  const progressPct = qty > 0 ? Math.min(100, Math.round((produced / qty) * 100)) : 0;

  return (
    <PageContainer scrollable>
      <div className='w-full space-y-4 print:m-0 print:p-0'>
        {/* Formato corporativo de impresión en 1 hoja */}
        <CorporatePrintDocument
          companyName={(order.company || "MANI'S CASTLE").toUpperCase()}
          subtitle='ERP Frutos Secos · Orden de Fabricación en Planta'
          documentTitle='ORDEN DE FABRICACIÓN'
          documentCode={order.name}
          statusLabel={isCancelled ? 'Anulada' : translateStatus(order.status || '')}
          leftBoxTitle='DATOS DEL PRODUCTO Y RECETA (BOM)'
          leftFields={[
            { label: 'Producto Terminado', value: order.item_name || order.production_item, strong: true },
            { label: 'Código Ítem', value: order.production_item },
            { label: 'Receta (BOM)', value: order.bom_no || '—' },
            { label: 'Bodega Origen MP', value: order.source_warehouse || '—' },
            { label: 'Bodega Destino PT', value: order.fg_warehouse || '—' },
          ]}
          rightBoxTitle='PLANIFICACIÓN Y AVANCE'
          rightFields={[
            { label: 'Inicio Planificado', value: order.planned_start_date?.slice(0, 10) || '—' },
            { label: 'Meta a Producir', value: formatNumber(qty) },
            { label: 'Producido', value: `${formatNumber(produced)} (${progressPct}%)` },
            { label: 'Merma Real', value: formatNumber(loss) },
          ]}
          columns={[
            { key: 'code', label: 'Código Ítem', mono: true, bold: true },
            { key: 'name', label: 'Producto Terminado', bold: true },
            { key: 'bom', label: 'Receta BOM', mono: true },
            { key: 'qty', label: 'Meta', align: 'right', bold: true },
            { key: 'produced', label: 'Producido', align: 'right', bold: true },
            { key: 'loss', label: 'Merma', align: 'right' },
          ]}
          rows={[
            {
              code: order.production_item || '—',
              name: order.item_name || order.production_item || '—',
              bom: order.bom_no || '—',
              qty: formatNumber(qty),
              produced: formatNumber(produced),
              loss: formatNumber(loss),
            },
          ]}
          signatures={signatureLabels}
          signatureSlots={signatureSlots}
        />

        {/* Barra superior ejecutiva */}
        <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between print:hidden'>
          <div className='flex flex-wrap items-center gap-3'>
            <Link href='/dashboard/produccion/ordenes/listado'>
              <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                <IconArrowLeft className='h-4 w-4' />
                {t('common:back')}
              </Button>
            </Link>
            <div>
              <div className='flex flex-wrap items-center gap-2'>
                <h1 className='text-lg font-bold tracking-tight text-foreground'>{order.name}</h1>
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
                  {isCancelled ? 'Anulada' : translateStatus(order.status || '')}
                </Badge>
              </div>
              <p className='text-xs text-muted-foreground'>
                {order.item_name || order.production_item} {order.bom_no ? `· ${order.bom_no}` : ''}
              </p>
            </div>
          </div>

          <div className='flex flex-wrap items-center gap-2'>
            <PrintWithSignaturesButton
              documentCode={order.name}
              signatureLabels={signatureLabels}
              slots={signatureSlots}
              onChangeSlots={setSignatureSlots}
              buttonLabel='Imprimir'
            />
            {isDraft && (
              <>
                <Link href={`/dashboard/produccion/ordenes/actualizar/${encodeURIComponent(order.name)}`}>
                  <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                    <IconEdit className='h-4 w-4' /> Editar
                  </Button>
                </Link>
                <Button
                  size='sm'
                  onClick={handleSubmit}
                  disabled={actionLoading === 'submit'}
                  className='h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'
                >
                  <IconCheck className='h-4 w-4' />
                  {actionLoading === 'submit' ? 'Liberando...' : 'Liberar a Planta'}
                </Button>
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => setDeleteOpen(true)}
                  className='h-9 gap-1.5 border-red-300 text-red-700 hover:bg-red-50'
                >
                  <IconTrash className='h-4 w-4' /> Eliminar
                </Button>
              </>
            )}
            {isSubmitted && (
              <>
                <Link href={`/dashboard/produccion/salidas/nueva?from_wo=${encodeURIComponent(order.name)}`}>
                  <Button variant='outline' size='sm' className='h-9 gap-1.5 border-amber-300 text-amber-800 hover:bg-amber-50'>
                    <IconTruckDelivery className='h-4 w-4' /> 1. Salida MP
                  </Button>
                </Link>
                <Link href={`/dashboard/produccion/tarjetas/nueva?from_wo=${encodeURIComponent(order.name)}`}>
                  <Button variant='outline' size='sm' className='h-9 gap-1.5 border-sky-300 text-sky-800 hover:bg-sky-50'>
                    <IconCheck className='h-4 w-4' /> 2. Estación de Trabajo
                  </Button>
                </Link>
                <Link href={`/dashboard/produccion/fabricacion/nueva?from_wo=${encodeURIComponent(order.name)}`}>
                  <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'>
                    <IconBuildingFactory className='h-4 w-4' /> 3. Registrar Fabricación
                  </Button>
                </Link>
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => setCancelOpen(true)}
                  className='h-9 gap-1.5 border-red-300 text-red-700 hover:bg-red-50'
                >
                  <IconBan className='h-4 w-4' /> Anular
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Mensajes */}
        <div className='space-y-4 print:hidden'>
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

          {/* Cinta única ejecutiva (7 / 5) */}
          <Card className='overflow-hidden rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
            <div className='grid grid-cols-1 divide-y divide-emerald-950/10 xl:grid-cols-12 xl:divide-x xl:divide-y-0'>
              <div className='flex flex-col xl:col-span-7'>
                <div className='flex items-center gap-2 border-b border-emerald-950/10 px-4 py-3 text-sm font-semibold text-foreground'>
                  <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                    <IconClipboardList className='h-3.5 w-3.5' />
                  </span>
                  Información de la Orden de Fabricación
                </div>
                <div className='flex-1 p-4'>
                <div className='grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3'>
                  <div className='col-span-2'>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                      Producto Terminado
                    </p>
                    <p className='text-sm font-semibold text-foreground'>
                      {order.item_name || order.production_item}
                    </p>
                  </div>
                  <div>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                      Código Ítem
                    </p>
                    <p className='font-mono text-sm font-semibold text-foreground'>
                      {order.production_item || '—'}
                    </p>
                  </div>
                  <div className='col-span-2'>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                      Receta (BOM)
                    </p>
                    {order.bom_no ? (
                      <Link
                        href={`/dashboard/produccion/recetas/detalle/${encodeURIComponent(order.bom_no)}`}
                        className='font-mono text-sm font-semibold text-emerald-700 hover:underline'
                      >
                        {order.bom_no}
                      </Link>
                    ) : (
                      <p className='text-sm text-muted-foreground'>—</p>
                    )}
                  </div>
                  <div>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                      Inicio Planificado
                    </p>
                    <p className='text-sm font-medium text-foreground'>
                      {order.planned_start_date?.slice(0, 10) || '—'}
                    </p>
                  </div>
                  <div>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                      Bodega Origen MP
                    </p>
                    <p className='text-xs font-medium text-foreground'>
                      {order.source_warehouse || '—'}
                    </p>
                  </div>
                  <div>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                      Bodega Proceso (WIP)
                    </p>
                    <p className='text-xs font-medium text-foreground'>
                      {order.wip_warehouse || '—'}
                    </p>
                  </div>
                  <div>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
                      Bodega Destino PT
                    </p>
                    <p className='text-xs font-medium text-foreground'>
                      {order.fg_warehouse || '—'}
                    </p>
                  </div>
                </div>
                </div>
              </div>

              <div className='flex flex-col xl:col-span-5'>
                <div className='flex items-center gap-2 border-b border-emerald-950/10 px-4 py-3 text-sm font-semibold text-foreground'>
                  <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                    <IconPackage className='h-3.5 w-3.5' />
                  </span>
                  Avance Productivo y Merma
                </div>
                <div className='flex flex-1 flex-col justify-between space-y-4 p-4'>
                <div className='flex items-center justify-between gap-3 rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-4 py-3'>
                  <div>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-emerald-800/80'>
                      Producido / Meta
                    </p>
                    <p className='text-2xl font-bold tracking-tight text-emerald-950'>
                      {formatNumber(produced)} / {formatNumber(qty)}
                    </p>
                  </div>
                  <div className='text-right'>
                    <p className='text-[11px] font-medium uppercase tracking-wide text-emerald-800/80'>
                      Avance
                    </p>
                    <p className='text-xl font-bold text-emerald-700'>{progressPct}%</p>
                  </div>
                </div>

                <div className='space-y-1.5'>
                  <div className='h-2 w-full overflow-hidden rounded-full bg-muted'>
                    <div
                      className='h-full rounded-full bg-emerald-600 transition-all'
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className='grid grid-cols-2 gap-3 pt-2 text-xs'>
                    <div className='rounded-lg border bg-muted/20 px-3 py-2'>
                      <span className='text-muted-foreground'>Transferido MP</span>
                      <p className='mt-0.5 text-sm font-semibold text-foreground'>
                        {formatNumber(transferred)}
                      </p>
                    </div>
                    <div className='rounded-lg border bg-muted/20 px-3 py-2'>
                      <span className='text-muted-foreground'>Merma Real</span>
                      <p className='mt-0.5 text-sm font-semibold text-amber-800'>
                        {formatNumber(loss)}
                      </p>
                    </div>
                  </div>
                </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Franja de trazabilidad */}
          <div className='flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border border-emerald-950/10 bg-white px-4 py-2.5 text-xs text-muted-foreground shadow-xs dark:bg-card'>
            <span className='inline-flex items-center gap-1.5 font-semibold text-foreground'>
              <IconClock className='h-3.5 w-3.5 text-emerald-700' />
              Trazabilidad
            </span>
            <span>
              Empresa: <strong className='text-foreground'>{order.company || "Mani's Castle"}</strong>
            </span>
            {order.creation && (
              <span>
                Creación:{' '}
                <strong className='text-foreground'>
                  {new Date(order.creation).toLocaleString('es-CO')}
                </strong>
              </span>
            )}
          </div>
        </div>

        {/* Modales Shadcn */}
        <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
          <DialogContent className='sm:max-w-md'>
            <DialogHeader>
              <DialogTitle className='text-red-700'>Anular Orden de Fabricación</DialogTitle>
              <DialogDescription>
                ¿Deseas anular la orden <strong>{order.name}</strong> en el sistema? Esta acción cambiará su estado a Anulada.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className='gap-2 sm:gap-0'>
              <Button variant='outline' onClick={() => setCancelOpen(false)} disabled={Boolean(actionLoading)}>
                Cancelar
              </Button>
              <Button variant='destructive' onClick={handleCancel} disabled={actionLoading === 'cancel'}>
                {actionLoading === 'cancel' ? 'Anulando...' : 'Confirmar Anulación'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent className='sm:max-w-md'>
            <DialogHeader>
              <DialogTitle className='text-red-700'>Eliminar Borrador de Orden</DialogTitle>
              <DialogDescription>
                ¿Deseas eliminar el borrador <strong>{order.name}</strong>? Esta acción no se puede deshacer.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className='gap-2 sm:gap-0'>
              <Button variant='outline' onClick={() => setDeleteOpen(false)} disabled={Boolean(actionLoading)}>
                Cancelar
              </Button>
              <Button variant='destructive' onClick={handleDelete} disabled={actionLoading === 'delete'}>
                {actionLoading === 'delete' ? 'Eliminando...' : 'Eliminar Borrador'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </PageContainer>
  );
}
