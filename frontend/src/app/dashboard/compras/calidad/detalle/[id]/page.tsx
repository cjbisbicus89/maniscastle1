'use client';

import { useState, useEffect, useMemo, use } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { formatNumber } from '@/lib/utils';
import PageContainer from '@/components/layout/page-container';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconBan,
  IconCheck,
  IconEdit,
  IconHistory,
  IconLoader,
  IconPackage,
  IconPrinter,
  IconShieldCheck,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import type { QualityInspection } from '@/features/compras/types/purchase.types';
import { useQualityInspectionTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import CorporatePrintDocument from '@/components/print/CorporatePrintDocument';
import PrintWithSignaturesButton, {
  usePrintSignatures,
} from '@/components/print/PrintWithSignaturesButton';

const QI_CANCEL_PRESET_REASONS = [
  'Error en mediciones de humedad o parámetros',
  'Muestra o lote asignado incorrectamente',
  'Inspección registrada por duplicado',
  'Re-inspección requerida por dirección de calidad',
  'Recepción de mercancía vinculada fue anulada',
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
  if (status === 'Accepted') {
    return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  }
  if (status === 'Rejected') {
    return 'bg-rose-100 text-rose-800 border-rose-300';
  }
  return 'bg-muted text-foreground';
}

export default function DetalleCalidadPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const { t } = useTranslation(['purchases', 'common']);
  const { translateInspectionType, translateStatus } = useQualityInspectionTranslation();
  const { activeRole, getPermissionForPath } = useDynamicMenu();
  const router = useRouter();

  const routePerm = getPermissionForPath('/dashboard/compras/calidad/listado');
  const batchPerm = getPermissionForPath('/dashboard/compras/lotes/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canEdit = Boolean(routePerm?.canEdit);
  const canCancel = Boolean(hasLeadership && (routePerm?.canDelete || routePerm?.canEdit));
  const canDeleteDraft = Boolean(hasLeadership && routePerm?.canDelete);
  const canCreateBatch = Boolean(batchPerm?.canCreate || batchPerm?.canView);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [inspection, setInspection] = useState<QualityInspection | null>(null);
  const [itemRequiresBatch, setItemRequiresBatch] = useState(false);

  // Modal Anulación
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelPreset, setCancelPreset] = useState(QI_CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  // Modal Eliminar Borrador
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const signatureLabels = useMemo<[string, string, string]>(
    () => ['Inspector de Calidad', 'Jefe de Calidad', 'Aprobado por'],
    [],
  );
  const { slots: signatureSlots, setSlots: setSignatureSlots } = usePrintSignatures(
    resolvedParams.id || '',
    signatureLabels,
  );

  const formatDateTime = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  };

  useEffect(() => {
    loadInspection();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedParams.id]);

  const loadInspection = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await purchaseManagementService.getQualityInspection(resolvedParams.id);
      if (response.success) {
        setInspection(response.data);
        if (response.data.item_code) {
          checkItemBatch(response.data.item_code);
        }
      } else {
        setError(response.message || t('quality_inspection.error_load'));
      }
    } catch {
      setError(t('quality_inspection.error_load'));
    } finally {
      setLoading(false);
    }
  };

  const checkItemBatch = async (itemCode: string) => {
    try {
      const res = await purchaseManagementService.getItem(itemCode);
      if (res.success && res.data) {
        setItemRequiresBatch(res.data.has_batch_no === 1);
      }
    } catch {
      // Sin impacto crítico si no se puede leer el flag del ítem
    }
  };

  const effectiveCancelReason = useMemo(() => {
    const extra = cancelDetails.trim();
    if (cancelPreset === 'Otro motivo') return extra;
    return extra ? `${cancelPreset} — ${extra}` : cancelPreset;
  }, [cancelPreset, cancelDetails]);

  const handleSubmit = async () => {
    if (!inspection) return;
    setActionLoading('submit');
    setError(null);
    setSuccessMsg(null);
    try {
      const response = await purchaseManagementService.submitQualityInspection(inspection.name);
      if (response.success) {
        toast.success(t('quality_inspection.submit_success'));
        setSuccessMsg(`Inspección ${inspection.name} validada oficialmente en el sistema.`);
        await loadInspection();
      } else {
        setError(response.message || t('quality_inspection.error_submit'));
      }
    } catch (err: any) {
      setError(err?.message || t('quality_inspection.error_submit'));
    } finally {
      setActionLoading(null);
    }
  };

  const openCancelModal = () => {
    setCancelPreset(QI_CANCEL_PRESET_REASONS[0]);
    setCancelDetails('');
    setCancelConfirmId('');
    setCancelModalError(null);
    setCancelModalOpen(true);
  };

  const handleConfirmCancel = async () => {
    if (!inspection) return;
    if (cancelConfirmId.trim() !== inspection.name) return;
    if (effectiveCancelReason.trim().length < 6) {
      setCancelModalError('Indica un motivo de anulación (mínimo 6 caracteres).');
      return;
    }
    setActionLoading('cancel');
    setCancelModalError(null);
    setSuccessMsg(null);
    try {
      await purchaseManagementService.cancelQualityInspection(
        inspection.name,
        effectiveCancelReason.trim()
      );
      setCancelModalOpen(false);
      setSuccessMsg(
        `Inspección ${inspection.name} anulada correctamente. Motivo registrado: "${effectiveCancelReason.trim()}".`
      );
      await loadInspection();
    } catch (err: any) {
      setCancelModalError(
        err?.message || 'No se pudo anular la inspección de calidad en el sistema.'
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!inspection) return;
    setActionLoading('delete');
    setError(null);
    try {
      await purchaseManagementService.deleteQualityInspection(inspection.name);
      router.push('/dashboard/compras/calidad/listado');
    } catch (err: any) {
      setError(err?.message || 'Error al eliminar el borrador de inspección.');
      setDeleteModalOpen(false);
    } finally {
      setActionLoading(null);
    }
  };

  const isCancelled = Boolean(
    inspection && (inspection.docstatus === 2 || inspection.status === 'Cancelled')
  );
  const isDraft = Boolean(
    inspection && (inspection.docstatus === 0 || inspection.status === 'Draft')
  );
  const isSubmitted = Boolean(inspection && !isCancelled && !isDraft);

  return (
    <PageContainer scrollable isLoading={loading}>
      <div className='w-full space-y-4 print:m-0 print:p-0'>
        {inspection && (
          <CorporatePrintDocument
            companyName="MANI'S CASTLE"
            subtitle='ERP Frutos Secos · Certificado de Control de Calidad'
            documentTitle='INSPECCIÓN DE CALIDAD'
            documentCode={inspection.name}
            statusLabel={isCancelled ? 'Anulada' : translateStatus(inspection.status)}
            leftBoxTitle='DATOS DEL PRODUCTO Y REFERENCIA'
            leftFields={[
              { label: 'Producto', value: inspection.item_name || inspection.item_code, strong: true },
              { label: 'Código Ítem', value: inspection.item_code },
              { label: 'Documento Origen', value: inspection.reference_name },
              { label: 'Tipo Referencia', value: inspection.reference_type },
            ]}
            leftNotes={inspection.remarks ? [`Observaciones: ${inspection.remarks}`] : undefined}
            rightBoxTitle='CONDICIONES DE INSPECCIÓN'
            rightFields={[
              { label: 'Fecha Reporte', value: inspection.report_date },
              { label: 'Tipo', value: translateInspectionType(inspection.inspection_type) },
              { label: 'Lote', value: inspection.batch_no || '—' },
              { label: 'Tamaño Muestra', value: formatNumber(inspection.sample_size ?? 0) },
            ]}
            rightFootnote={`Inspector: ${inspection.inspected_by || '—'} · Resultado: ${
              isCancelled ? 'Anulada' : translateStatus(inspection.status)
            }`}
            columns={[
              { key: 'idx', label: '#', align: 'center', widthClass: 'w-7' },
              { key: 'param', label: 'Parámetro Evaluado', bold: true },
              { key: 'min', label: 'Mín.', align: 'right', widthClass: 'w-16' },
              { key: 'max', label: 'Máx.', align: 'right', widthClass: 'w-16' },
              { key: 'val', label: 'Lectura', align: 'right', widthClass: 'w-20', bold: true },
              { key: 'status', label: 'Estado', align: 'center', widthClass: 'w-24', bold: true },
            ]}
            rows={(inspection.readings || []).map((r: any, idx: number) => ({
              idx: idx + 1,
              param: r.specification || r.parameter || 'Parámetro',
              min: r.min_value ?? '—',
              max: r.max_value ?? '—',
              val: r.reading_1 ?? r.reading_value ?? '—',
              status: r.status === 'Accepted' ? 'Aceptado' : r.status === 'Rejected' ? 'Rechazado' : (r.status || '—'),
            }))}
            signatures={signatureLabels}
            signatureSlots={signatureSlots}
          />
        )}

        {/* Barra superior ejecutiva */}
        <div className='flex flex-col items-start justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center print:hidden'>
          <div className='flex flex-wrap items-center gap-2.5'>
            <Button
              variant='outline'
              size='sm'
              className='h-9 gap-1.5'
              onClick={() => router.push('/dashboard/compras/calidad/listado')}
            >
              <IconArrowLeft className='h-4 w-4' />
              {t('common:back')}
            </Button>
            {inspection && (
              <>
                <span className='font-mono text-sm font-bold'>{inspection.name}</span>
                <Badge
                  variant='outline'
                  className={getStatusBadgeClass(inspection.status, inspection.docstatus)}
                >
                  {isCancelled ? 'Anulada' : translateStatus(inspection.status)}
                </Badge>
              </>
            )}
          </div>

          <div className='flex flex-wrap gap-2'>
            {inspection && (
              <PrintWithSignaturesButton
                documentCode={inspection.name}
                signatureLabels={signatureLabels}
                slots={signatureSlots}
                onChangeSlots={setSignatureSlots}
                buttonLabel={t('common:print', 'Imprimir')}
              />
            )}
            {inspection && isDraft && canEdit && (
              <>
                <Link href={`/dashboard/compras/calidad/actualizar/${resolvedParams.id}`}>
                  <Button variant='outline' size='sm' disabled={Boolean(actionLoading)}>
                    <IconEdit className='mr-2 h-4 w-4' /> {t('common:edit')}
                  </Button>
                </Link>
                <Button
                  variant='default'
                  size='sm'
                  onClick={handleSubmit}
                  disabled={Boolean(actionLoading)}
                >
                  {actionLoading === 'submit' ? (
                    <IconLoader className='mr-2 h-4 w-4 animate-spin' />
                  ) : (
                    <IconCheck className='mr-2 h-4 w-4' />
                  )}
                  {actionLoading === 'submit' ? t('common:sending') : t('common:submit')}
                </Button>
              </>
            )}

            {inspection && isDraft && canDeleteDraft && (
              <Button
                variant='destructive'
                size='sm'
                onClick={() => setDeleteModalOpen(true)}
                disabled={Boolean(actionLoading)}
              >
                <IconTrash className='mr-2 h-4 w-4' /> {t('common:delete')}
              </Button>
            )}

            {inspection && isSubmitted && inspection.status === 'Accepted' && itemRequiresBatch && canCreateBatch && (
              <Link
                href={`/dashboard/compras/lotes/nuevo?from_qi=${encodeURIComponent(inspection.name)}`}
              >
                <Button size='sm' className='bg-green-600 text-white hover:bg-green-700'>
                  <IconPackage className='mr-2 h-4 w-4' />
                  {t('quality_inspection.create_batch')}
                </Button>
              </Link>
            )}

            {inspection && isSubmitted && canCancel && (
              <Button
                variant='destructive'
                size='sm'
                onClick={openCancelModal}
                disabled={Boolean(actionLoading)}
              >
                <IconBan className='mr-2 h-4 w-4' /> Anular Inspección
              </Button>
            )}
          </div>
        </div>

        {isCancelled && (
          <Alert variant='destructive'>
            <IconAlertTriangle className='h-4 w-4' />
            <AlertDescription>
              Esta inspección de calidad fue <strong>anulada (docstatus = 2)</strong> en el sistema y
              se muestra únicamente en modo de consulta histórica.
            </AlertDescription>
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

        {inspection && (
          <div className='space-y-4 print:hidden'>
            {/* Cinta única ejecutiva: Datos de Inspección + Auditoría y Plantilla */}
            <div className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
              <div className='grid grid-cols-1 divide-y divide-emerald-950/10 xl:grid-cols-12 xl:divide-x xl:divide-y-0'>
                {/* Izquierda (8 cols): Datos Principales */}
                <div className='p-4 xl:col-span-8'>
                  <div className='mb-3 flex items-center justify-between gap-2 border-b border-emerald-950/10 pb-2'>
                    <div className='flex items-center gap-2'>
                      <span className='text-xs font-bold uppercase tracking-wide text-foreground'>
                        {t('quality_inspection.detail_title')}
                      </span>
                      <span className='font-mono text-xs text-muted-foreground'>{inspection.name}</span>
                    </div>
                    <Badge
                      variant='outline'
                      className={getStatusBadgeClass(inspection.status, inspection.docstatus)}
                    >
                      {isCancelled ? 'Anulada' : translateStatus(inspection.status)}
                    </Badge>
                  </div>

                  <div className='grid grid-cols-2 gap-x-5 gap-y-2.5 sm:grid-cols-4'>
                    <div className='col-span-2'>
                      <p className='text-[10px] font-semibold uppercase tracking-wide text-muted-foreground'>
                        {t('quality_inspection.item_name')}
                      </p>
                      <p className='text-sm font-bold text-foreground'>
                        {inspection.item_name || inspection.item_code || '-'}
                      </p>
                    </div>
                    <div>
                      <p className='text-[10px] font-semibold uppercase tracking-wide text-muted-foreground'>
                        {t('quality_inspection.item_code')}
                      </p>
                      <p className='font-mono text-xs font-semibold text-foreground'>
                        {inspection.item_code}
                      </p>
                    </div>
                    <div>
                      <p className='text-[10px] font-semibold uppercase tracking-wide text-muted-foreground'>
                        {t('quality_inspection.report_date')}
                      </p>
                      <p className='text-xs font-semibold text-foreground'>
                        {inspection.report_date}
                      </p>
                    </div>

                    <div>
                      <p className='text-[10px] font-semibold uppercase tracking-wide text-muted-foreground'>
                        {t('quality_inspection.inspection_type')}
                      </p>
                      <p className='text-xs font-semibold text-foreground'>
                        {translateInspectionType(inspection.inspection_type)}
                      </p>
                    </div>
                    <div>
                      <p className='text-[10px] font-semibold uppercase tracking-wide text-muted-foreground'>
                        {t('quality_inspection.reference_type')}
                      </p>
                      <p className='text-xs font-semibold text-foreground'>
                        {inspection.reference_type}
                      </p>
                    </div>
                    <div>
                      <p className='text-[10px] font-semibold uppercase tracking-wide text-muted-foreground'>
                        {t('quality_inspection.reference_name')}
                      </p>
                      {inspection.reference_type === 'Purchase Receipt' &&
                      inspection.reference_name ? (
                        <Link
                          href={`/dashboard/compras/recepciones/detalle/${encodeURIComponent(inspection.reference_name)}`}
                          className='font-mono text-xs font-semibold text-emerald-700 underline-offset-2 hover:underline'
                        >
                          {inspection.reference_name}
                        </Link>
                      ) : (
                        <p className='font-mono text-xs font-semibold text-foreground'>
                          {inspection.reference_name}
                        </p>
                      )}
                    </div>
                    <div>
                      <p className='text-[10px] font-semibold uppercase tracking-wide text-muted-foreground'>
                        {t('quality_inspection.sample_size')}
                      </p>
                      <p className='text-xs font-semibold text-foreground'>
                        {formatNumber(inspection.sample_size)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Derecha (4 cols): Inspector, Plantilla y Auditoría */}
                <div className='flex flex-col justify-between gap-2.5 p-4 xl:col-span-4'>
                  <div className='space-y-2.5'>
                    <div className='flex items-center gap-2 border-b border-emerald-950/10 pb-2'>
                      <IconHistory className='h-4 w-4 text-emerald-700' />
                      <span className='text-xs font-bold uppercase tracking-wide text-foreground'>
                        {t('quality_inspection.audit_info')}
                      </span>
                    </div>

                    <div className='grid grid-cols-2 gap-x-3 gap-y-2 text-xs'>
                      <div>
                        <p className='text-[10px] uppercase text-muted-foreground'>
                          {t('quality_inspection.inspected_by')}
                        </p>
                        <p className='font-semibold text-foreground'>{inspection.inspected_by}</p>
                      </div>
                      <div>
                        <p className='text-[10px] uppercase text-muted-foreground'>
                          {t('quality_inspection.owner')}
                        </p>
                        <p className='font-medium text-foreground'>{inspection.owner}</p>
                      </div>
                      <div>
                        <p className='text-[10px] uppercase text-muted-foreground'>
                          {t('quality_inspection.creation')}
                        </p>
                        <p className='font-medium text-foreground'>
                          {formatDateTime(inspection.creation || '')}
                        </p>
                      </div>
                      <div>
                        <p className='text-[10px] uppercase text-muted-foreground'>
                          {t('quality_inspection.modified')}
                        </p>
                        <p className='font-medium text-foreground'>
                          {formatDateTime(inspection.modified || '')}
                        </p>
                      </div>
                    </div>

                    {inspection.quality_inspection_template && (
                      <div className='rounded-md border border-emerald-200/70 bg-emerald-50/40 px-2.5 py-1.5'>
                        <p className='text-[10px] font-semibold uppercase text-emerald-800/80'>
                          {t('quality_inspection.quality_inspection_template')}
                        </p>
                        <p className='text-xs font-semibold text-emerald-950'>
                          {inspection.quality_inspection_template}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Sección de Lecturas (Readings) en tarjeta blanca a ancho completo */}
            <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
              <CardHeader className='border-b border-emerald-950/10 px-4 py-3'>
                <CardTitle className='text-sm font-bold'>
                  {t('quality_inspection.readings')}
                </CardTitle>
              </CardHeader>
              <CardContent className='p-0'>
                {inspection.readings && inspection.readings.length > 0 ? (
                  <div className='divide-y'>
                    {inspection.readings.map((reading, index) => (
                      <div key={index} className='space-y-2.5 p-4'>
                        <div className='flex items-center justify-between'>
                          <span className='text-xs font-bold uppercase text-muted-foreground'>
                            {t('quality_inspection.reading')} {index + 1}
                          </span>
                          <Badge
                            variant='outline'
                            className={
                              reading.status === 'Accepted'
                                ? 'border-emerald-300 bg-emerald-100 text-emerald-800'
                                : 'border-rose-300 bg-rose-100 text-rose-800'
                            }
                          >
                            {reading.status === 'Accepted'
                              ? t('quality_inspection.accepted')
                              : t('quality_inspection.rejected')}
                          </Badge>
                        </div>
                        <div className='grid grid-cols-2 gap-3 sm:grid-cols-5'>
                          <div className='col-span-2 sm:col-span-1'>
                            <p className='text-[10px] uppercase text-muted-foreground'>
                              {t('quality_inspection.specification')}
                            </p>
                            <p className='text-xs font-semibold'>{reading.specification}</p>
                          </div>
                          <div>
                            <p className='text-[10px] uppercase text-muted-foreground'>
                              {t('quality_inspection.value')}
                            </p>
                            <p className='text-xs font-medium'>{reading.value || '-'}</p>
                          </div>
                          <div>
                            <p className='text-[10px] uppercase text-muted-foreground'>
                              {t('quality_inspection.numeric')}
                            </p>
                            <p className='text-xs font-medium'>
                              {reading.numeric !== undefined ? formatNumber(reading.numeric) : '-'}
                            </p>
                          </div>
                          <div>
                            <p className='text-[10px] uppercase text-muted-foreground'>
                              {t('quality_inspection.min_value')}
                            </p>
                            <p className='text-xs font-medium'>
                              {reading.min_value !== undefined
                                ? formatNumber(reading.min_value)
                                : '-'}
                            </p>
                          </div>
                          <div>
                            <p className='text-[10px] uppercase text-muted-foreground'>
                              {t('quality_inspection.max_value')}
                            </p>
                            <p className='text-xs font-medium'>
                              {reading.max_value !== undefined
                                ? formatNumber(reading.max_value)
                                : '-'}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className='p-3 sm:p-4 lg:p-6 text-center text-xs italic text-muted-foreground'>
                    {t('quality_inspection.no_readings')}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Modal Profesional de Anulación */}
      <Dialog open={cancelModalOpen} onOpenChange={(open) => !open && setCancelModalOpen(false)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Anular Inspección de Calidad
            </DialogTitle>
            <DialogDescription>
              Esta acción marcará la inspección <strong>{inspection?.name}</strong> como{' '}
              <strong>Anulada (docstatus = 2)</strong> en el sistema y quedará registrada en auditoría
              bajo el rol <strong>{activeRole?.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          {inspection && (
            <div className='space-y-4 py-1'>
              <div className='space-y-1.5'>
                <Label htmlFor='detail-qi-cancel-preset'>Motivo principal de anulación *</Label>
                <select
                  id='detail-qi-cancel-preset'
                  className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                  value={cancelPreset}
                  onChange={(e) => setCancelPreset(e.target.value)}
                >
                  {QI_CANCEL_PRESET_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='detail-qi-cancel-details'>
                  Observación / detalle{' '}
                  {cancelPreset === 'Otro motivo' ? '(obligatorio)' : '(opcional)'}
                </Label>
                <Input
                  id='detail-qi-cancel-details'
                  placeholder='Ej: Se repite lectura con higrómetro calibrado...'
                  value={cancelDetails}
                  onChange={(e) => setCancelDetails(e.target.value)}
                />
              </div>

              <div className='space-y-1.5'>
                <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                  Para confirmar, escribe exactamente el ID de la inspección:{' '}
                  <span className='select-all font-mono font-bold'>{inspection.name}</span>
                </div>
                <Input
                  placeholder={inspection.name}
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
          )}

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
                !inspection ||
                cancelConfirmId.trim() !== inspection.name ||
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
            <DialogTitle className='text-red-700'>Eliminar Borrador de Inspección</DialogTitle>
            <DialogDescription>
              ¿Deseas eliminar el borrador <strong>{inspection?.name}</strong>? Esta acción no se
              puede deshacer.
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
