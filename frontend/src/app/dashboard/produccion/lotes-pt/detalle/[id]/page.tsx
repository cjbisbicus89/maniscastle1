'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import CorporatePrintDocument from '@/components/print/CorporatePrintDocument';
import PrintWithSignaturesButton, {
  usePrintSignatures,
} from '@/components/print/PrintWithSignaturesButton';
import { QrProductLabel } from '@/features/inventario/components/QrProductLabel';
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
  IconCheck,
  IconEdit,
  IconKey,
  IconPower,
  IconBarcode,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { formatNumber } from '@/lib/utils';
import productionManagementService from '@/features/produccion/services/production-management.service';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { BatchPT } from '@/features/produccion/types/production.types';

export default function DetalleLotePtPage() {
  const params = useParams();
  const router = useRouter();
  const batchId = decodeURIComponent(String(params.id || ''));

  const [batch, setBatch] = useState<BatchPT | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const signatureLabels = useMemo<[string, string, string]>(
    () => ['Responsable Planta', 'Control Calidad PT', 'Bodega Despacho'],
    [],
  );
  const { slots: signatureSlots, setSlots: setSignatureSlots } = usePrintSignatures(
    batchId,
    signatureLabels,
  );

  const loadBatch = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getBatchPT(batchId);
      if (response.success && response.data) {
        setBatch(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar lote PT');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchId]);

  const handleToggleQuarantine = async () => {
    if (!batch) return;
    const isDisabled = Boolean((batch as any).disabled);
    const nextDisabled = isDisabled ? 0 : 1;
    try {
      setActionLoading('toggle');
      setError(null);
      setSuccessMsg(null);
      await purchaseManagementService.updateBatch(batch.name, { disabled: nextDisabled });
      setSuccessMsg(
        nextDisabled === 1
          ? `Lote PT ${batch.name} puesto en Cuarentena.`
          : `Lote PT ${batch.name} reactivado y disponible para despacho.`,
      );
      await loadBatch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el estado del lote PT.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    try {
      setActionLoading('delete');
      await productionManagementService.deleteBatchPT(batchId);
      router.push('/dashboard/produccion/lotes-pt/listado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar lote PT');
      setDeleteOpen(false);
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <PageContainer>
        <div className='h-48 animate-pulse rounded-xl bg-muted' />
      </PageContainer>
    );
  }

  if (!batch) {
    return (
      <PageContainer>
        <Alert variant='destructive'>
          <AlertDescription>{error || 'Lote de producto terminado no encontrado.'}</AlertDescription>
        </Alert>
      </PageContainer>
    );
  }

  const isDisabled = Boolean((batch as any).disabled);

  return (
    <PageContainer scrollable>
      <div className='w-full space-y-4 print:m-0 print:p-0'>
        <CorporatePrintDocument
          companyName="MANI'S CASTLE"
          subtitle='ERP Frutos Secos · Ficha Técnica de Lote Producto Terminado (PT)'
          documentTitle='FICHA LOTE PT'
          documentCode={batch.batch_id || batch.name}
          statusLabel={isDisabled ? 'Cuarentena / Inactivo' : 'Activo'}
          leftBoxTitle='DATOS DEL PRODUCTO TERMINADO'
          leftFields={[
            { label: 'ID Lote PT', value: batch.batch_id || batch.name, strong: true },
            { label: 'Producto', value: batch.item_name || batch.item, strong: true },
            { label: 'Código Ítem', value: batch.item || '—' },
          ]}
          rightBoxTitle='CONTROL FEFO Y EXISTENCIAS'
          rightFields={[
            { label: 'Fabricación', value: batch.manufacturing_date || '—' },
            { label: 'Vencimiento', value: batch.expiry_date || 'Sin vencimiento' },
            { label: 'Stock Disponible', value: formatNumber(batch.batch_qty ?? 0) },
          ]}
          columns={[
            { key: 'code', label: 'Código', mono: true, bold: true },
            { key: 'name', label: 'Producto Terminado', bold: true },
            { key: 'batch', label: 'Lote PT', mono: true },
            { key: 'qty', label: 'Stock Actual', align: 'right', bold: true },
          ]}
          rows={[
            {
              code: batch.item || '—',
              name: batch.item_name || batch.item || '—',
              batch: batch.batch_id || batch.name,
              qty: formatNumber(batch.batch_qty ?? 0),
            },
          ]}
          signatures={signatureLabels}
          signatureSlots={signatureSlots}
        />

        <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between print:hidden'>
          <div className='flex flex-wrap items-center gap-3'>
            <Link href='/dashboard/produccion/lotes-pt/listado'>
              <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                <IconArrowLeft className='h-4 w-4' /> Atrás
              </Button>
            </Link>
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
                  {isDisabled ? 'Cuarentena' : 'Activo'}
                </Badge>
              </div>
              <p className='text-xs text-muted-foreground'>
                {batch.item_name || batch.item} · Lote Producto Terminado
              </p>
            </div>
          </div>

          <div className='flex flex-wrap items-center gap-2'>
            <PrintWithSignaturesButton
              documentCode={batch.name}
              signatureLabels={signatureLabels}
              slots={signatureSlots}
              onChangeSlots={setSignatureSlots}
              buttonLabel='Imprimir'
            />
            <Link href={`/dashboard/produccion/lotes-pt/actualizar/${encodeURIComponent(batch.name)}`}>
              <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                <IconEdit className='h-4 w-4' /> Editar
              </Button>
            </Link>
            <Button
              variant='outline'
              size='sm'
              onClick={handleToggleQuarantine}
              disabled={Boolean(actionLoading)}
              className={
                isDisabled
                  ? 'h-9 gap-1.5 border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                  : 'h-9 gap-1.5 border-amber-300 text-amber-800 hover:bg-amber-50'
              }
            >
              {isDisabled ? (
                <>
                  <IconPower className='h-4 w-4' /> Reactivar Lote
                </>
              ) : (
                <>
                  <IconBan className='h-4 w-4' /> Poner en Cuarentena
                </>
              )}
            </Button>
            {batch.docstatus === 0 && (
              <Button
                variant='outline'
                size='sm'
                onClick={() => setDeleteOpen(true)}
                className='h-9 gap-1.5 border-red-300 text-red-700 hover:bg-red-50'
              >
                <IconTrash className='h-4 w-4' /> Eliminar
              </Button>
            )}
          </div>
        </div>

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
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Cinta única ejecutiva (7 / 5) */}
          <Card className='overflow-hidden rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
            <div className='grid grid-cols-1 divide-y divide-emerald-950/10 xl:grid-cols-12 xl:divide-x xl:divide-y-0'>
              <div className='flex flex-col xl:col-span-7'>
                <div className='flex items-center gap-2 border-b border-emerald-950/10 px-4 py-3 text-sm font-semibold text-foreground'>
                  <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                    <IconKey className='h-3.5 w-3.5' />
                  </span>
                  Información del Lote PT
                </div>
                <div className='flex-1 space-y-4 p-4'>
                  <div className='flex items-center justify-between rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-4 py-3'>
                    <div>
                      <p className='text-[11px] font-medium uppercase tracking-wide text-emerald-800/80'>
                        Stock del Lote PT
                      </p>
                      <p className='text-2xl font-bold text-emerald-950'>
                        {formatNumber(batch.batch_qty ?? 0)}
                      </p>
                    </div>
                    <Badge variant='outline' className='border-emerald-300 bg-white text-xs text-emerald-800'>
                      {Number(batch.batch_qty || 0) > 0 ? 'Disponible para Despacho' : 'Sin Stock'}
                    </Badge>
                  </div>

                  <div className='grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3'>
                    <div className='col-span-2'>
                      <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>ID Lote</p>
                      <p className='font-mono text-sm font-semibold text-foreground'>{batch.batch_id || batch.name}</p>
                    </div>
                    <div>
                      <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Código Ítem</p>
                      <p className='font-mono text-sm font-semibold text-foreground'>{batch.item || '—'}</p>
                    </div>
                    <div className='col-span-2'>
                      <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Producto Terminado</p>
                      <p className='text-sm font-medium text-foreground'>{batch.item_name || '—'}</p>
                    </div>
                    <div>
                      <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Fabricación</p>
                      <p className='text-sm font-medium text-foreground'>{batch.manufacturing_date || '—'}</p>
                    </div>
                    <div>
                      <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Vencimiento</p>
                      <p className='text-sm font-medium text-foreground'>{batch.expiry_date || 'Sin vencimiento'}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className='flex flex-col xl:col-span-5'>
                <div className='flex items-center gap-2 border-b border-emerald-950/10 px-4 py-3 text-sm font-semibold text-foreground'>
                  <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                    <IconBarcode className='h-3.5 w-3.5' />
                  </span>
                  Etiqueta Código de Barras Producto Terminado (+/-)
                </div>
                <div className='flex-1 p-4'>
                  <QrProductLabel
                    itemCode={batch.item || ''}
                    itemName={batch.item_name}
                    batchNo={batch.batch_id || batch.name}
                    quantity={Number(batch.batch_qty || 0)}
                  />
                </div>
              </div>
            </div>
          </Card>
        </div>

        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent className='sm:max-w-md'>
            <DialogHeader>
              <DialogTitle className='text-red-700'>Eliminar Lote PT</DialogTitle>
              <DialogDescription>
                ¿Deseas eliminar el lote <strong>{batch.name}</strong>? Si tiene movimientos vinculados, ponlo en Cuarentena.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className='gap-2 sm:gap-0'>
              <Button variant='outline' onClick={() => setDeleteOpen(false)} disabled={Boolean(actionLoading)}>
                Cancelar
              </Button>
              <Button variant='destructive' onClick={handleDelete} disabled={actionLoading === 'delete'}>
                {actionLoading === 'delete' ? 'Eliminando...' : 'Confirmar Eliminación'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </PageContainer>
  );
}
