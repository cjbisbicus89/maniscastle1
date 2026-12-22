'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { IconArrowLeft, IconCheck, IconKey, IconLoader2 } from '@tabler/icons-react';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { BatchPT } from '@/features/produccion/types/production.types';

export default function ActualizarLotePtPage() {
  const params = useParams();
  const router = useRouter();
  const batchIdParam = decodeURIComponent(String(params.id || ''));

  const [batch, setBatch] = useState<BatchPT | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    manufacturing_date: '',
    expiry_date: '',
    description: '',
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await productionManagementService.getBatchPT(batchIdParam);
        if (active && response.success && response.data) {
          setBatch(response.data);
          setFormData({
            manufacturing_date: response.data.manufacturing_date || '',
            expiry_date: response.data.expiry_date || '',
            description: (response.data as any).description || '',
          });
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Error al cargar lote');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [batchIdParam]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError(null);

      const response = await productionManagementService.updateBatchPT(batchIdParam, {
        manufacturing_date: formData.manufacturing_date || undefined,
        expiry_date: formData.expiry_date || undefined,
        description: formData.description || undefined,
      } as any);
      if (response.success) {
        router.push(`/dashboard/produccion/lotes-pt/detalle/${encodeURIComponent(batchIdParam)}`);
      } else {
        setError(response.message || 'No se pudo actualizar el lote');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar lote');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <PageContainer scrollable>
        <div className='py-12 text-center text-sm text-muted-foreground'>Cargando lote...</div>
      </PageContainer>
    );
  }

  if (!batch) {
    return (
      <PageContainer scrollable>
        <Alert variant='destructive'>
          <AlertDescription>{error || 'Lote no encontrado'}</AlertDescription>
        </Alert>
      </PageContainer>
    );
  }

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4'>
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center'>
          <div className='flex items-center gap-3'>
            <Link href={`/dashboard/produccion/lotes-pt/detalle/${encodeURIComponent(batchIdParam)}`}>
              <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                <IconArrowLeft className='h-4 w-4' /> Volver
              </Button>
            </Link>
            <span className='flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
              <IconKey className='h-4 w-4' />
            </span>
            <div>
              <h1 className='text-base font-bold tracking-tight text-foreground sm:text-lg'>
                Actualizar Lote PT: {batch.name}
              </h1>
            </div>
          </div>
        </div>

        <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
          <CardHeader className='border-b border-emerald-950/10 pb-4'>
            <CardTitle className='text-base font-semibold'>Información del Lote</CardTitle>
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
                  <Label className='mb-1.5 block text-xs font-semibold text-muted-foreground'>
                    ID de Lote
                  </Label>
                  <Input
                    value={batch.batch_id || batch.name}
                    disabled
                    className='h-9 bg-muted/40 font-mono text-sm'
                  />
                </div>
                <div>
                  <Label className='mb-1.5 block text-xs font-semibold text-muted-foreground'>
                    Producto Terminado
                  </Label>
                  <Input
                    value={batch.item_name ? `${batch.item} — ${batch.item_name}` : batch.item || ''}
                    disabled
                    className='h-9 bg-muted/40 text-sm'
                  />
                </div>
                <div>
                  <Label
                    htmlFor='manufacturing_date'
                    className='mb-1.5 block text-xs font-semibold text-foreground'
                  >
                    Fecha de Fabricación
                  </Label>
                  <Input
                    id='manufacturing_date'
                    type='date'
                    value={formData.manufacturing_date}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, manufacturing_date: e.target.value }))
                    }
                    className='h-9 bg-white'
                  />
                </div>
                <div>
                  <Label
                    htmlFor='expiry_date'
                    className='mb-1.5 block text-xs font-semibold text-foreground'
                  >
                    Fecha de Vencimiento (FEFO)
                  </Label>
                  <Input
                    id='expiry_date'
                    type='date'
                    value={formData.expiry_date}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, expiry_date: e.target.value }))
                    }
                    className='h-9 bg-white'
                  />
                </div>
                <div className='md:col-span-2'>
                  <Label
                    htmlFor='description'
                    className='mb-1.5 block text-xs font-semibold text-foreground'
                  >
                    Observaciones / Notas del Lote
                  </Label>
                  <Input
                    id='description'
                    value={formData.description}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, description: e.target.value }))
                    }
                    className='h-9 bg-white'
                  />
                </div>
              </div>

              <div className='flex items-center justify-end gap-2.5 border-t border-emerald-950/10 pt-4'>
                <Link href='/dashboard/produccion/lotes-pt/listado'>
                  <Button type='button' variant='outline' size='sm' className='h-9 px-4'>
                    Cancelar
                  </Button>
                </Link>
                <Button
                  type='submit'
                  size='sm'
                  disabled={submitting}
                  className='h-9 gap-1.5 bg-emerald-700 px-5 text-white hover:bg-emerald-800'
                >
                  {submitting ? (
                    <>
                      <IconLoader2 className='h-4 w-4 animate-spin' /> Guardando...
                    </>
                  ) : (
                    <>
                      <IconCheck className='h-4 w-4' /> Guardar Cambios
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
