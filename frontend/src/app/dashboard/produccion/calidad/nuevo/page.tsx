'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { IconArrowLeft, IconCheck, IconClipboardCheck, IconLoader2 } from '@tabler/icons-react';
import productionManagementService from '@/features/produccion/services/production-management.service';
import relatedDataService from '@/features/produccion/services/related-data.service';
import RelatedSelect from '@/features/produccion/components/RelatedSelect';

export default function CalidadNuevoPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromWO = searchParams.get('from_wo');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refOptions, setRefOptions] = useState<Array<{ name: string; label: string }>>([]);
  const [loadingRefs, setLoadingRefs] = useState(false);

  const [formData, setFormData] = useState({
    item_code: '',
    inspection_type: 'In Process' as 'Outgoing' | 'In Process',
    reference_type: 'Stock Entry',
    reference_name: '',
    batch_no: '',
    sample_size: 1,
    status: 'Accepted' as 'Accepted' | 'Rejected',
    inspected_by: 'Administrator',
    report_date: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    if (!fromWO) return;
    let active = true;
    (async () => {
      try {
        const res = await productionManagementService.getWorkOrder(fromWO);
        if (active && res.success && res.data) {
          setFormData((prev) => ({
            ...prev,
            item_code: res.data.production_item || prev.item_code,
            reference_type: 'Job Card',
            reference_name: fromWO,
          }));
        }
      } catch {
        // Allow manual entry
      }
    })();
    return () => {
      active = false;
    };
  }, [fromWO]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoadingRefs(true);
        const res = await relatedDataService.getReferenceDocuments(formData.reference_type);
        const rows: any[] = Array.isArray((res as any)?.data?.data)
          ? (res as any).data.data
          : Array.isArray(res?.data)
            ? (res.data as any)
            : [];
        if (!active) return;
        const formatted = rows.map((r) => {
          const detail =
            r.stock_entry_type ||
            r.operation ||
            r.customer_name ||
            r.work_order ||
            r.posting_date ||
            '';
          return {
            name: r.name,
            label: detail ? `${r.name} — ${detail}` : r.name,
          };
        });
        setRefOptions(formatted);
      } catch {
        if (active) setRefOptions([]);
      } finally {
        if (active) setLoadingRefs(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [formData.reference_type]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.item_code.trim()) {
      setError('Selecciona un Producto Terminado del catálogo.');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const payload: Record<string, unknown> = {
        item_code: formData.item_code,
        inspection_type: formData.inspection_type,
        reference_type: formData.reference_type,
        reference_name: formData.reference_name || undefined,
        batch_no: formData.batch_no || undefined,
        sample_size: Number(formData.sample_size || 1),
        status: formData.status,
        inspected_by: formData.inspected_by || 'Administrator',
        report_date: formData.report_date,
      };

      const response = await productionManagementService.createQualityInspectionPT(payload as any);
      if (response.success) {
        router.push('/dashboard/produccion/calidad/listado');
      } else {
        setError(response.message || 'No se pudo crear el control de calidad PT.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear inspección');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4'>
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center'>
          <div className='flex items-center gap-3'>
            <Link href='/dashboard/produccion/calidad/listado'>
              <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                <IconArrowLeft className='h-4 w-4' /> Volver
              </Button>
            </Link>
            <span className='flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
              <IconClipboardCheck className='h-4 w-4' />
            </span>
            <div>
              <h1 className='text-base font-bold tracking-tight text-foreground sm:text-lg'>
                Nuevo Control de Calidad PT
              </h1>
            </div>
          </div>
        </div>

        <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
          <CardHeader className='border-b border-emerald-950/10 pb-4'>
            <CardTitle className='text-base font-semibold'>Datos de la Inspección</CardTitle>
          </CardHeader>
          <CardContent className='pt-5'>
            <form onSubmit={handleSubmit} className='space-y-6'>
              {error && (
                <Alert variant='destructive'>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className='grid grid-cols-1 gap-5 md:grid-cols-2'>
                <div>
                  <RelatedSelect
                    label='Producto Terminado (Ítem) *'
                    value={formData.item_code}
                    onChange={(value) => setFormData((prev) => ({ ...prev, item_code: value }))}
                    entityType='item'
                    placeholder='Seleccionar producto...'
                    required
                  />
                </div>

                <div>
                  <Label
                    htmlFor='inspection_type'
                    className='mb-1.5 block text-xs font-semibold text-foreground'
                  >
                    Tipo de Inspección <span className='text-red-500'>*</span>
                  </Label>
                  <select
                    id='inspection_type'
                    className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                    value={formData.inspection_type}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        inspection_type: e.target.value as 'Outgoing' | 'In Process',
                      }))
                    }
                  >
                    <option value='In Process'>En Proceso (In Process)</option>
                    <option value='Outgoing'>Producto Terminado (Outgoing)</option>
                  </select>
                </div>

                <div>
                  <Label
                    htmlFor='reference_type'
                    className='mb-1.5 block text-xs font-semibold text-foreground'
                  >
                    Tipo de Referencia
                  </Label>
                  <select
                    id='reference_type'
                    className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                    value={formData.reference_type}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        reference_type: e.target.value,
                        reference_name: '',
                      }))
                    }
                  >
                    <option value='Stock Entry'>Movimiento de Inventario (Stock Entry)</option>
                    <option value='Job Card'>Tarjeta de Trabajo (Job Card)</option>
                    <option value='Delivery Note'>Nota de Entrega (Delivery Note)</option>
                  </select>
                </div>

                <div>
                  <Label
                    htmlFor='reference_name'
                    className='mb-1.5 block text-xs font-semibold text-foreground'
                  >
                    Documento de Referencia
                  </Label>
                  <select
                    id='reference_name'
                    className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                    value={formData.reference_name}
                    disabled={loadingRefs}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, reference_name: e.target.value }))
                    }
                  >
                    <option value=''>
                      {loadingRefs
                        ? 'Cargando documentos...'
                        : refOptions.length === 0
                          ? 'Sin documentos registrados'
                          : 'Seleccionar documento de referencia...'}
                    </option>
                    {formData.reference_name &&
                      !refOptions.some((o) => o.name === formData.reference_name) && (
                        <option value={formData.reference_name}>{formData.reference_name}</option>
                      )}
                    {refOptions.map((opt) => (
                      <option key={opt.name} value={opt.name}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <RelatedSelect
                    label='Lote PT (Opcional)'
                    value={formData.batch_no}
                    onChange={(value) => setFormData((prev) => ({ ...prev, batch_no: value }))}
                    entityType='batch'
                    filters={formData.item_code ? { item: formData.item_code } : undefined}
                    placeholder='Seleccionar lote...'
                  />
                </div>

                <div>
                  <Label
                    htmlFor='sample_size'
                    className='mb-1.5 block text-xs font-semibold text-foreground'
                  >
                    Tamaño de Muestra
                  </Label>
                  <NumberInput
                    id='sample_size'
                    value={formData.sample_size}
                    onChange={(value) => setFormData((prev) => ({ ...prev, sample_size: value }))}
                    decimals={0}
                  />
                </div>

                <div>
                  <Label htmlFor='status' className='mb-1.5 block text-xs font-semibold text-foreground'>
                    Resultado de Inspección
                  </Label>
                  <select
                    id='status'
                    className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                    value={formData.status}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        status: e.target.value as 'Accepted' | 'Rejected',
                      }))
                    }
                  >
                    <option value='Accepted'>Aprobada (Accepted)</option>
                    <option value='Rejected'>Rechazada (Rejected)</option>
                  </select>
                </div>

                <div>
                  <Label
                    htmlFor='report_date'
                    className='mb-1.5 block text-xs font-semibold text-foreground'
                  >
                    Fecha de Reporte <span className='text-red-500'>*</span>
                  </Label>
                  <Input
                    id='report_date'
                    type='date'
                    value={formData.report_date}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, report_date: e.target.value }))
                    }
                    className='h-9 bg-white'
                    required
                  />
                </div>
              </div>

              <div className='flex items-center justify-end gap-2.5 border-t border-emerald-950/10 pt-4'>
                <Link href='/dashboard/produccion/calidad/listado'>
                  <Button type='button' variant='outline' size='sm' className='h-9 px-4'>
                    Cancelar
                  </Button>
                </Link>
                <Button
                  type='submit'
                  size='sm'
                  disabled={loading}
                  className='h-9 gap-1.5 bg-emerald-700 px-5 text-white hover:bg-emerald-800'
                >
                  {loading ? (
                    <>
                      <IconLoader2 className='h-4 w-4 animate-spin' /> Guardando...
                    </>
                  ) : (
                    <>
                      <IconCheck className='h-4 w-4' /> Crear Control PT
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
