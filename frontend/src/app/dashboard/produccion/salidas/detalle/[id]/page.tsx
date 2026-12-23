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
  IconEdit,
  IconPackage,
  IconTrash,
  IconTruckDelivery,
} from '@tabler/icons-react';
import { formatNumber } from '@/lib/utils';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { StockEntryManufacture } from '@/features/produccion/types/production.types';

export default function DetalleSalidaPage() {
  const params = useParams();
  const router = useRouter();
  const entryId = decodeURIComponent(String(params.id || ''));

  const [entry, setEntry] = useState<StockEntryManufacture | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const signatureLabels = useMemo<[string, string, string]>(
    () => ['Entregado por (Bodega)', 'Recibido por (Planta)', 'Verificado por'],
    [],
  );
  const { slots: signatureSlots, setSlots: setSignatureSlots } = usePrintSignatures(
    entryId,
    signatureLabels,
  );

  const loadEntry = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getStockEntryManufacture(entryId);
      if (response.success && response.data) {
        setEntry(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar salida de material');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEntry();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryId]);

  const handleDelete = async () => {
    try {
      setDeleting(true);
      await productionManagementService.deleteStockEntryManufacture(entryId);
      router.push('/dashboard/produccion/salidas/listado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar salida');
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

  if (!entry) {
    return (
      <PageContainer>
        <Alert variant='destructive'>
          <AlertDescription>{error || 'Salida de material no encontrada.'}</AlertDescription>
        </Alert>
      </PageContainer>
    );
  }

  const statusText =
    entry.docstatus === 2 ? 'Anulada' : entry.docstatus === 1 ? 'Confirmada' : 'Borrador';
  const totalQty = (entry.items || []).reduce((acc, it) => acc + (Number(it.qty) || 0), 0);

  return (
    <PageContainer scrollable>
      <div className='w-full space-y-4 print:m-0 print:p-0'>
        <CorporatePrintDocument
          companyName="MANI'S CASTLE"
          subtitle='ERP Frutos Secos · Comprobante de Salida de Materia Prima a Planta'
          documentTitle='SALIDA DE MATERIAL MP'
          documentCode={entry.name}
          statusLabel={statusText}
          leftBoxTitle='DATOS DEL MOVIMIENTO'
          leftFields={[
            { label: 'Tipo', value: entry.stock_entry_type || entry.purpose || 'Salida MP', strong: true },
            { label: 'Orden de Fabricación', value: entry.work_order || '—', strong: true },
            { label: 'Bodega Origen', value: entry.from_warehouse || '—' },
            { label: 'Bodega Destino', value: entry.to_warehouse || '—' },
          ]}
          rightBoxTitle='CONDICIONES DEL DOCUMENTO'
          rightFields={[
            { label: 'Fecha', value: entry.posting_date || entry.creation?.slice(0, 10) || '—' },
            { label: 'Cant. Total', value: formatNumber(totalQty) },
            { label: 'Monto Total', value: entry.total_amount ? `COP ${formatNumber(entry.total_amount)}` : '—' },
          ]}
          columns={[
            { key: 'idx', label: '#', align: 'center', widthClass: 'w-7' },
            { key: 'code', label: 'Código', mono: true, bold: true },
            { key: 'name', label: 'Producto', bold: true },
            { key: 'batch', label: 'Lote', mono: true },
            { key: 'qty', label: 'Cant.', align: 'right', bold: true },
            { key: 'uom', label: 'UOM', align: 'center' },
          ]}
          rows={(entry.items || []).map((item: any, idx: number) => ({
            idx: idx + 1,
            code: item.item_code,
            name: item.item_name || item.item_code,
            batch: item.batch_no || '—',
            qty: formatNumber(item.qty),
            uom: item.uom || item.stock_uom || 'Kg',
          }))}
          signatures={signatureLabels}
          signatureSlots={signatureSlots}
        />

        <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between print:hidden'>
          <div className='flex flex-wrap items-center gap-3'>
            <Link href='/dashboard/produccion/salidas/listado'>
              <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                <IconArrowLeft className='h-4 w-4' /> Atrás
              </Button>
            </Link>
            <div>
              <div className='flex flex-wrap items-center gap-2'>
                <h1 className='text-lg font-bold tracking-tight text-foreground'>{entry.name}</h1>
                <Badge
                  variant='outline'
                  className={
                    entry.docstatus === 2
                      ? 'border-red-300 bg-red-100 text-red-800'
                      : entry.docstatus === 1
                        ? 'border-emerald-300 bg-emerald-100 text-emerald-800'
                        : 'border-slate-300 bg-slate-100 text-slate-700'
                  }
                >
                  {statusText}
                </Badge>
              </div>
              <p className='text-xs text-muted-foreground'>
                {entry.stock_entry_type || entry.purpose || 'Salida de Material'}
                {entry.work_order ? ` · WO: ${entry.work_order}` : ''}
              </p>
            </div>
          </div>

          <div className='flex flex-wrap items-center gap-2'>
            <PrintWithSignaturesButton
              documentCode={entry.name}
              signatureLabels={signatureLabels}
              slots={signatureSlots}
              onChangeSlots={setSignatureSlots}
              buttonLabel='Imprimir'
            />
            {entry.docstatus === 0 && (
              <>
                <Link href={`/dashboard/produccion/salidas/actualizar/${encodeURIComponent(entry.name)}`}>
                  <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                    <IconEdit className='h-4 w-4' /> Editar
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

          <Card className='rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
            <CardHeader className='px-4 py-3'>
              <CardTitle className='flex items-center gap-2 text-sm font-semibold text-foreground'>
                <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                  <IconTruckDelivery className='h-3.5 w-3.5' />
                </span>
                Información de la Salida MP
              </CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className='p-4'>
              <div className='grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3 lg:grid-cols-6'>
                <div className='col-span-2'>
                  <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Tipo / Propósito</p>
                  <p className='text-sm font-semibold text-foreground'>{entry.stock_entry_type || entry.purpose || '—'}</p>
                </div>
                <div>
                  <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Orden de Trabajo</p>
                  {entry.work_order ? (
                    <Link
                      href={`/dashboard/produccion/ordenes/detalle/${encodeURIComponent(entry.work_order)}`}
                      className='font-mono text-sm font-semibold text-emerald-700 hover:underline'
                    >
                      {entry.work_order}
                    </Link>
                  ) : (
                    <p className='text-sm text-muted-foreground'>—</p>
                  )}
                </div>
                <div>
                  <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Fecha</p>
                  <p className='text-sm font-medium text-foreground'>{entry.posting_date || '—'}</p>
                </div>
                <div>
                  <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Origen</p>
                  <p className='text-xs font-medium text-foreground'>{entry.from_warehouse || '—'}</p>
                </div>
                <div>
                  <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Destino</p>
                  <p className='text-xs font-medium text-foreground'>{entry.to_warehouse || '—'}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className='overflow-hidden rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
            <CardHeader className='flex flex-row items-center justify-between px-4 py-3'>
              <CardTitle className='flex items-center gap-2 text-sm font-semibold text-foreground'>
                <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                  <IconPackage className='h-3.5 w-3.5' />
                </span>
                Ítems Transferidos
              </CardTitle>
              <Badge variant='outline' className='border-emerald-200 bg-emerald-50/70 text-[11px] font-semibold text-emerald-800'>
                {(entry.items || []).length} ítems
              </Badge>
            </CardHeader>
            <Separator />
            <CardContent className='p-0'>
              <div className='overflow-x-auto [touch-action:pan-x_pan-y] [-webkit-overflow-scrolling:touch]'>
                <div className='mb-1 text-[11px] font-medium text-slate-500 sm:hidden print:hidden'>Desliza horizontalmente para ver el detalle completo →</div><table className='w-full text-sm'>
                  <thead>
                    <tr className='border-b bg-muted/35 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                      <th className='w-10 px-3 py-2.5 text-center'>#</th>
                      <th className='px-4 py-2.5 text-left'>Código</th>
                      <th className='px-4 py-2.5 text-left'>Producto</th>
                      <th className='px-4 py-2.5 text-left'>Lote</th>
                      <th className='px-4 py-2.5 text-right'>Cantidad</th>
                      <th className='px-4 py-2.5 text-center'>UOM</th>
                    </tr>
                  </thead>
                  <tbody className='divide-y'>
                    {(entry.items || []).map((item: any, idx: number) => (
                      <tr key={idx} className='hover:bg-muted/20'>
                        <td className='px-3 py-2.5 text-center text-xs text-muted-foreground'>{idx + 1}</td>
                        <td className='px-4 py-2.5 font-mono text-xs font-semibold text-foreground'>{item.item_code}</td>
                        <td className='px-4 py-2.5 text-xs font-medium text-foreground'>{item.item_name || item.item_code}</td>
                        <td className='px-4 py-2.5 font-mono text-xs text-muted-foreground'>{item.batch_no || '—'}</td>
                        <td className='px-4 py-2.5 text-right text-xs font-semibold text-emerald-900'>{formatNumber(item.qty)}</td>
                        <td className='px-4 py-2.5 text-center text-xs text-muted-foreground'>{item.uom || item.stock_uom || 'Kg'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent className='sm:max-w-md'>
            <DialogHeader>
              <DialogTitle className='text-red-700'>Eliminar Borrador de Salida MP</DialogTitle>
              <DialogDescription>
                ¿Deseas eliminar el borrador <strong>{entry.name}</strong>? Esta acción no se puede deshacer.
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
