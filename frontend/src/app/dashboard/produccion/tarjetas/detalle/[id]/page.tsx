'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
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
  IconCheck,
  IconClockCheck,
  IconLayoutKanban,
  IconShieldCheck,
  IconTrash,
} from '@tabler/icons-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { formatNumber } from '@/lib/utils';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { JobCard } from '@/features/produccion/types/production.types';

export default function DetalleTarjetaPage() {
  const { translateStatus } = useStatusTranslation();
  const params = useParams();
  const router = useRouter();
  const cardId = decodeURIComponent(String(params.id || ''));

  const [card, setCard] = useState<JobCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Control de cantidad y validación al terminar en Estación de Trabajo
  const [producedQty, setProducedQty] = useState<string>('');
  const [rejectedQty, setRejectedQty] = useState<string>('0');
  const [operatorName, setOperatorName] = useState<string>('');
  const [validationNote, setValidationNote] = useState<string>('');
  const [chkQty, setChkQty] = useState(true);
  const [chkSeal, setChkSeal] = useState(true);
  const [chkQuality, setChkQuality] = useState(true);
  const [validating, setValidating] = useState(false);

  const signatureLabels = useMemo<[string, string, string]>(
    () => ['Operario Estación', 'Supervisor Planta', 'Control Calidad'],
    [],
  );
  const { slots: signatureSlots, setSlots: setSignatureSlots } = usePrintSignatures(
    cardId,
    signatureLabels,
  );

  const loadCard = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getJobCard(cardId);
      if (response.success && response.data) {
        setCard(response.data);
        const initQty = Number(response.data.total_completed_qty || response.data.for_quantity || 0);
        setProducedQty(String(initQty));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar tarjeta');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardId]);

  const handleValidateAndComplete = async () => {
    if (!card) return;
    const qtyNum = Number(producedQty || 0);
    const rejNum = Number(rejectedQty || 0);
    if (qtyNum <= 0) {
      toast.error('Ingresa una cantidad producida real mayor a 0.');
      return;
    }
    if (!chkQty || !chkSeal || !chkQuality) {
      toast.error('Completa las 3 verificaciones de control de estación antes de finalizar.');
      return;
    }
    try {
      setValidating(true);
      setError(null);
      const summaryRemarks = `[VALIDACION_ESTACION] Operario: ${operatorName.trim() || 'Planta'} | Producido: ${qtyNum} | Merma/Rechazo: ${rejNum} | Checks: Cantidad+Sellado+Calidad OK${validationNote.trim() ? ` | Obs: ${validationNote.trim()}` : ''}`;
      await productionManagementService.updateJobCard(card.name, {
        total_completed_qty: qtyNum,
        status: 'Completed',
        remarks: summaryRemarks,
        docstatus: 1,
      } as any);
      toast.success(`Estación validada y finalizada (${qtyNum} uds registradas).`);
      await loadCard();
    } catch (err: any) {
      const msg = err?.message || 'No se pudo validar la estación de trabajo.';
      setError(msg);
      toast.error(msg);
    } finally {
      setValidating(false);
    }
  };

  const handleDelete = async () => {
    try {
      setDeleting(true);
      await productionManagementService.deleteJobCard(cardId);
      router.push('/dashboard/produccion/tarjetas/listado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar tarjeta');
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <PageContainer>
        <div className='h-48 animate-pulse rounded-xl bg-muted' />
      </PageContainer>
    );
  }

  if (!card) {
    return (
      <PageContainer>
        <Alert variant='destructive'>
          <AlertDescription>{error || 'Tarjeta de trabajo no encontrada.'}</AlertDescription>
        </Alert>
      </PageContainer>
    );
  }

  const targetQty = Number(card.for_quantity || 0);
  const completedQty = Number(card.total_completed_qty || 0);
  const pct = targetQty > 0 ? Math.min(100, Math.round((completedQty / targetQty) * 100)) : 0;

  return (
    <PageContainer scrollable>
      <div className='w-full space-y-4 print:m-0 print:p-0'>
        <CorporatePrintDocument
          companyName="MANI'S CASTLE"
          subtitle='ERP Frutos Secos · Tarjeta de Trabajo en Estación (Job Card)'
          documentTitle='TARJETA DE TRABAJO'
          documentCode={card.name}
          statusLabel={translateStatus(card.status || '')}
          leftBoxTitle='DATOS DE LA OPERACIÓN'
          leftFields={[
            { label: 'Orden de Fabricación', value: card.work_order || '—', strong: true },
            { label: 'Operación', value: card.operation || '—', strong: true },
            { label: 'Estación de Trabajo', value: card.workstation || '—' },
          ]}
          rightBoxTitle='AVANCE DE LABOR'
          rightFields={[
            { label: 'Cant. Programada', value: formatNumber(targetQty) },
            { label: 'Cant. Completada', value: formatNumber(completedQty) },
            { label: 'Avance', value: `${pct}%` },
          ]}
          columns={[
            { key: 'wo', label: 'Orden', mono: true, bold: true },
            { key: 'op', label: 'Operación', bold: true },
            { key: 'ws', label: 'Estación' },
            { key: 'target', label: 'Programado', align: 'right' },
            { key: 'done', label: 'Completado', align: 'right', bold: true },
          ]}
          rows={[
            {
              wo: card.work_order || '—',
              op: card.operation || '—',
              ws: card.workstation || '—',
              target: formatNumber(targetQty),
              done: formatNumber(completedQty),
            },
          ]}
          signatures={signatureLabels}
          signatureSlots={signatureSlots}
        />

        <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between print:hidden'>
          <div className='flex flex-wrap items-center gap-3'>
            <Link href='/dashboard/produccion/tarjetas/listado'>
              <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                <IconArrowLeft className='h-4 w-4' /> Atrás
              </Button>
            </Link>
            <div>
              <div className='flex flex-wrap items-center gap-2'>
                <h1 className='text-lg font-bold tracking-tight text-foreground'>{card.name}</h1>
                <Badge variant='outline' className='border-emerald-300 bg-emerald-50 text-emerald-800'>
                  {translateStatus(card.status || '')}
                </Badge>
              </div>
            </div>
          </div>

          <div className='flex flex-wrap items-center gap-2'>
            <PrintWithSignaturesButton
              documentCode={card.name}
              signatureLabels={signatureLabels}
              slots={signatureSlots}
              onChangeSlots={setSignatureSlots}
              buttonLabel='Imprimir'
            />
            {card.docstatus === 0 && (
              <>
                <Link href={`/dashboard/produccion/tarjetas/actualizar/${encodeURIComponent(card.name)}`}>
                  <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'>
                    <IconClockCheck className='h-4 w-4' /> Completar Labor
                  </Button>
                </Link>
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
          </div>
        </div>

        <div className='space-y-4 print:hidden'>
          {error && (
            <Alert variant='destructive'>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Cinta única ejecutiva (7 / 5) */}
          <Card className='overflow-hidden rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
            <div className='grid grid-cols-1 divide-y divide-emerald-950/10 xl:grid-cols-12 xl:divide-x xl:divide-y-0'>
              <div className='flex flex-col xl:col-span-7'>
                <div className='flex items-center gap-2 border-b border-emerald-950/10 px-4 py-3 text-sm font-semibold text-foreground'>
                  <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                    <IconLayoutKanban className='h-3.5 w-3.5' />
                  </span>
                  Detalle de Operación
                </div>
                <div className='p-4'>
                  <div className='grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3'>
                    <div>
                      <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Orden de Trabajo</p>
                      {card.work_order ? (
                        <Link
                          href={`/dashboard/produccion/ordenes/detalle/${encodeURIComponent(card.work_order)}`}
                          className='font-mono text-sm font-semibold text-emerald-700 hover:underline'
                        >
                          {card.work_order}
                        </Link>
                      ) : (
                        <p className='text-sm text-muted-foreground'>—</p>
                      )}
                    </div>
                    <div>
                      <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Operación</p>
                      <p className='text-sm font-semibold text-foreground'>{card.operation || '—'}</p>
                    </div>
                    <div>
                      <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Estación</p>
                      <p className='text-sm font-medium text-foreground'>{card.workstation || '—'}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className='flex flex-col xl:col-span-5'>
                <div className='flex items-center gap-2 border-b border-emerald-950/10 px-4 py-3 text-sm font-semibold text-foreground'>
                  <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                    <IconClockCheck className='h-3.5 w-3.5' />
                  </span>
                  Progreso de Ejecución
                </div>
                <div className='space-y-3 p-4'>
                  <div className='flex items-center justify-between rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-4 py-3'>
                    <div>
                      <p className='text-[11px] font-medium uppercase tracking-wide text-emerald-800/80'>
                        Completado / Programado
                      </p>
                      <p className='text-2xl font-bold text-emerald-950'>
                        {formatNumber(completedQty)} / {formatNumber(targetQty)}
                      </p>
                    </div>
                    <p className='text-xl font-bold text-emerald-700'>{pct}%</p>
                  </div>
                  <div className='h-2 w-full overflow-hidden rounded-full bg-muted'>
                    <div className='h-full rounded-full bg-emerald-600' style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Panel de Control de Cantidad y Validación al Terminar en Estación de Trabajo */}
          <Card className='rounded-xl border-emerald-950/15 bg-white shadow-xs dark:bg-card'>
            <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-2 border-b border-emerald-950/10 px-4 py-3'>
              <CardTitle className='flex items-center gap-2 text-sm font-semibold text-emerald-950'>
                <IconShieldCheck className='h-4 w-4 text-emerald-700' />
                Control de Cantidad y Validación de Estación de Trabajo
              </CardTitle>
              <Badge
                variant='outline'
                className={
                  card.docstatus === 1 || card.status === 'Completed'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-amber-300 bg-amber-50 text-amber-900'
                }
              >
                {card.docstatus === 1 || card.status === 'Completed'
                  ? 'Estación Validada y Cerrada'
                  : 'Pendiente de Validación'}
              </Badge>
            </CardHeader>
            <CardContent className='space-y-4 p-4'>
              {(() => {
                const prodN = Number(producedQty || 0);
                const rejN = Number(rejectedQty || 0);
                const diff = prodN + rejN - targetQty;
                const isClosed = card.docstatus === 1 || card.status === 'Completed';
                return (
                  <>
                    <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
                      <div className='space-y-1'>
                        <Label className='text-xs text-muted-foreground'>Cantidad Programada</Label>
                        <Input
                          value={formatNumber(targetQty)}
                          disabled
                          className='h-9 bg-slate-50 font-semibold'
                        />
                      </div>
                      <div className='space-y-1'>
                        <Label className='text-xs font-medium'>Cantidad Producida Real *</Label>
                        <Input
                          type='number'
                          min={0}
                          step='any'
                          disabled={isClosed}
                          value={producedQty}
                          onChange={(e) => setProducedQty(e.target.value)}
                          className='h-9 bg-white'
                        />
                      </div>
                      <div className='space-y-1'>
                        <Label className='text-xs font-medium'>Merma / Rechazo</Label>
                        <Input
                          type='number'
                          min={0}
                          step='any'
                          disabled={isClosed}
                          value={rejectedQty}
                          onChange={(e) => setRejectedQty(e.target.value)}
                          className='h-9 bg-white'
                        />
                      </div>
                      <div className='space-y-1'>
                        <Label className='text-xs font-medium'>Operario Responsable</Label>
                        <Input
                          disabled={isClosed}
                          value={operatorName}
                          onChange={(e) => setOperatorName(e.target.value)}
                          placeholder='Nombre del operario'
                          className='h-9 bg-white'
                        />
                      </div>
                    </div>

                    <div className='flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs'>
                      <span>
                        Control de balance:{' '}
                        <strong>
                          {formatNumber(prodN)} producidas + {formatNumber(rejN)} merma ={' '}
                          {formatNumber(prodN + rejN)}
                        </strong>{' '}
                        frente a <strong>{formatNumber(targetQty)}</strong> programadas.
                      </span>
                      <Badge
                        variant='outline'
                        className={
                          diff === 0
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                            : 'border-amber-300 bg-amber-50 text-amber-900'
                        }
                      >
                        {diff === 0
                          ? 'Cuadre Exacto (0 diferencia)'
                          : `Diferencia: ${diff > 0 ? '+' : ''}${formatNumber(diff)}`}
                      </Badge>
                    </div>

                    <div className='grid grid-cols-1 gap-2 sm:grid-cols-3'>
                      <label className='flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-950/10 bg-white px-3 py-2 text-xs'>
                        <input
                          type='checkbox'
                          disabled={isClosed}
                          checked={chkQty}
                          onChange={(e) => setChkQty(e.target.checked)}
                          className='h-4 w-4 accent-emerald-700'
                        />
                        <span>Verificación de cantidad y peso</span>
                      </label>
                      <label className='flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-950/10 bg-white px-3 py-2 text-xs'>
                        <input
                          type='checkbox'
                          disabled={isClosed}
                          checked={chkSeal}
                          onChange={(e) => setChkSeal(e.target.checked)}
                          className='h-4 w-4 accent-emerald-700'
                        />
                        <span>Control de empaque y sellado</span>
                      </label>
                      <label className='flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-950/10 bg-white px-3 py-2 text-xs'>
                        <input
                          type='checkbox'
                          disabled={isClosed}
                          checked={chkQuality}
                          onChange={(e) => setChkQuality(e.target.checked)}
                          className='h-4 w-4 accent-emerald-700'
                        />
                        <span>Calidad y lote verificados</span>
                      </label>
                    </div>

                    <div className='flex flex-col gap-2 sm:flex-row sm:items-end'>
                      <div className='flex-1 space-y-1'>
                        <Label className='text-xs'>Observaciones de Validación</Label>
                        <Input
                          disabled={isClosed}
                          value={validationNote}
                          onChange={(e) => setValidationNote(e.target.value)}
                          placeholder='Novedades de máquina, sellos o rendimiento...'
                          className='h-9 bg-white text-xs'
                        />
                      </div>
                      {!isClosed && (
                        <Button
                          type='button'
                          size='sm'
                          disabled={validating}
                          onClick={handleValidateAndComplete}
                          className='h-9 gap-1.5 bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800'
                        >
                          <IconCheck className='h-4 w-4' />
                          {validating ? 'Validando...' : 'Validar y Finalizar Estación'}
                        </Button>
                      )}
                    </div>
                  </>
                );
              })()}
            </CardContent>
          </Card>
        </div>

        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent className='sm:max-w-md'>
            <DialogHeader>
              <DialogTitle className='text-red-700'>Eliminar Borrador de Tarjeta</DialogTitle>
              <DialogDescription>
                ¿Deseas eliminar la tarjeta <strong>{card.name}</strong>? Esta acción no se puede deshacer.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className='gap-2 sm:gap-0'>
              <Button variant='outline' onClick={() => setDeleteOpen(false)} disabled={deleting}>
                Cancelar
              </Button>
              <Button variant='destructive' onClick={handleDelete} disabled={deleting}>
                {deleting ? 'Eliminando...' : 'Eliminar Borrador'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </PageContainer>
  );
}
