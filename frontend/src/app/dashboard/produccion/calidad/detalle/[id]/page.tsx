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
import { IconArrowLeft, IconEdit, IconShieldCheck, IconTrash } from '@tabler/icons-react';
import { useQualityInspectionTranslation } from '@/lib/utils/translation-utils';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { QualityInspectionPT } from '@/features/produccion/types/production.types';

export default function DetalleCalidadPage() {
  const { translateInspectionType, translateStatus } = useQualityInspectionTranslation();
  const params = useParams();
  const router = useRouter();
  const qiId = decodeURIComponent(String(params.id || ''));

  const [inspection, setInspection] = useState<QualityInspectionPT | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const signatureLabels = useMemo<[string, string, string]>(
    () => ['Inspector Calidad PT', 'Jefe de Calidad', 'Aprobado por'],
    [],
  );
  const { slots: signatureSlots, setSlots: setSignatureSlots } = usePrintSignatures(
    qiId,
    signatureLabels,
  );

  const loadInspection = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getQualityInspectionPT(qiId);
      if (response.success && response.data) {
        setInspection(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar inspección');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInspection();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qiId]);

  const handleDelete = async () => {
    try {
      setDeleting(true);
      await productionManagementService.deleteQualityInspectionPT(qiId);
      router.push('/dashboard/produccion/calidad/listado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar inspección');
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

  if (!inspection) {
    return (
      <PageContainer>
        <Alert variant='destructive'>
          <AlertDescription>{error || 'Inspección de calidad PT no encontrada.'}</AlertDescription>
        </Alert>
      </PageContainer>
    );
  }

  const statusText =
    inspection.docstatus === 2
      ? 'Anulada'
      : inspection.docstatus === 0
        ? 'Borrador'
        : translateStatus(inspection.status || '');

  return (
    <PageContainer scrollable>
      <div className='w-full space-y-4 print:m-0 print:p-0'>
        <CorporatePrintDocument
          companyName="MANI'S CASTLE"
          subtitle='ERP Frutos Secos · Certificado de Control de Calidad Producto Terminado'
          documentTitle='CONTROL DE CALIDAD PT'
          documentCode={inspection.name}
          statusLabel={statusText}
          leftBoxTitle='PRODUCTO TERMINADO Y REFERENCIA'
          leftFields={[
            { label: 'Producto', value: inspection.item_name || inspection.item_code || '—', strong: true },
            { label: 'Tipo Referencia', value: inspection.reference_type || '—' },
            { label: 'Documento Referencia', value: inspection.reference_name || '—' },
          ]}
          rightBoxTitle='CONDICIONES DE INSPECCIÓN'
          rightFields={[
            { label: 'Fecha Reporte', value: inspection.report_date || '—' },
            { label: 'Tipo', value: translateInspectionType(inspection.inspection_type || 'Outgoing') },
            { label: 'Inspector', value: inspection.inspected_by || '—' },
          ]}
          columns={[
            { key: 'idx', label: '#', align: 'center', widthClass: 'w-7' },
            { key: 'param', label: 'Parámetro Evaluado', bold: true },
            { key: 'val', label: 'Lectura', align: 'right', bold: true },
            { key: 'status', label: 'Resultado', align: 'center', bold: true },
          ]}
          rows={((inspection as any).readings || []).map((r: any, idx: number) => ({
            idx: idx + 1,
            param: r.specification || r.parameter || 'Parámetro',
            val: r.reading_1 ?? r.reading_value ?? '—',
            status: r.status === 'Accepted' ? 'Aprobado' : r.status === 'Rejected' ? 'Rechazado' : (r.status || '—'),
          }))}
          signatures={signatureLabels}
          signatureSlots={signatureSlots}
        />

        <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between print:hidden'>
          <div className='flex flex-wrap items-center gap-3'>
            <Link href='/dashboard/produccion/calidad/listado'>
              <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                <IconArrowLeft className='h-4 w-4' /> Atrás
              </Button>
            </Link>
            <div>
              <div className='flex flex-wrap items-center gap-2'>
                <h1 className='text-lg font-bold tracking-tight text-foreground'>{inspection.name}</h1>
                <Badge variant='outline' className='border-emerald-300 bg-emerald-50 text-emerald-800'>
                  {statusText}
                </Badge>
              </div>
            </div>
          </div>

          <div className='flex flex-wrap items-center gap-2'>
            <PrintWithSignaturesButton
              documentCode={inspection.name}
              signatureLabels={signatureLabels}
              slots={signatureSlots}
              onChangeSlots={setSignatureSlots}
              buttonLabel='Imprimir'
            />
            {inspection.docstatus === 0 && (
              <>
                <Link href={`/dashboard/produccion/calidad/actualizar/${encodeURIComponent(inspection.name)}`}>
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
                  <IconShieldCheck className='h-3.5 w-3.5' />
                </span>
                Información de Inspección de Calidad PT
              </CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className='p-4'>
              <div className='grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3 lg:grid-cols-4'>
                <div className='col-span-2'>
                  <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Producto Terminado</p>
                  <p className='text-sm font-semibold text-foreground'>{inspection.item_name || '—'}</p>
                </div>
                <div>
                  <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Tipo de Inspección</p>
                  <p className='text-sm font-medium text-foreground'>
                    {translateInspectionType(inspection.inspection_type || 'Outgoing')}
                  </p>
                </div>
                <div>
                  <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Fecha Reporte</p>
                  <p className='text-sm font-medium text-foreground'>{inspection.report_date || '—'}</p>
                </div>
                <div>
                  <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Tipo Referencia</p>
                  <p className='text-sm font-medium text-foreground'>{inspection.reference_type || '—'}</p>
                </div>
                <div>
                  <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Referencia</p>
                  <p className='font-mono text-sm font-semibold text-foreground'>{inspection.reference_name || '—'}</p>
                </div>
                <div>
                  <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Inspector</p>
                  <p className='text-sm font-medium text-foreground'>{inspection.inspected_by || '—'}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent className='sm:max-w-md'>
            <DialogHeader>
              <DialogTitle className='text-red-700'>Eliminar Borrador de Inspección</DialogTitle>
              <DialogDescription>
                ¿Deseas eliminar la inspección <strong>{inspection.name}</strong>? Esta acción no se puede deshacer.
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
