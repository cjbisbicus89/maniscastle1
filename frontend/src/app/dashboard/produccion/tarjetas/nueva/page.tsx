'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import ExecutiveFormSummaryCard from '@/components/layout/ExecutiveFormSummaryCard';
import { Button } from '@/components/ui/button';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { IconArrowLeft, IconCheck, IconClock, IconLoader2 } from '@tabler/icons-react';
import productionManagementService from '@/features/produccion/services/production-management.service';
import RelatedSelect from '@/features/produccion/components/RelatedSelect';

export default function TarjetasNuevaPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    work_order: '',
    operation: '',
    workstation: '',
    for_quantity: 1,
    status: 'Open',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.work_order) {
      setError('Selecciona una Orden de Fabricación.');
      return;
    }
    if (!formData.operation) {
      setError('Selecciona la Operación a ejecutar.');
      return;
    }
    if (!formData.workstation) {
      setError('Selecciona la Estación de Trabajo.');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const response = await productionManagementService.createJobCard(formData);
      if (response.success) {
        router.push('/dashboard/produccion/tarjetas/listado');
      } else {
        setError(response.message || 'No se pudo crear la tarjeta de trabajo.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear tarjeta');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4'>
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center'>
          <div className='flex items-center gap-3'>
            <Link href='/dashboard/produccion/tarjetas/listado'>
              <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                <IconArrowLeft className='h-4 w-4' /> Volver
              </Button>
            </Link>
            <span className='flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
              <IconClock className='h-4 w-4' />
            </span>
            <div>
              <h1 className='text-base font-bold tracking-tight text-foreground sm:text-lg'>
                Nueva Tarjeta de Trabajo
              </h1>
            </div>
          </div>
        </div>

        <div className='grid grid-cols-1 items-start gap-4 lg:grid-cols-12'>
        <Card className='lg:col-span-8 rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
          <CardHeader className='border-b border-emerald-950/10 pb-4'>
            <CardTitle className='text-base font-semibold'>Datos de la Tarjeta (Job Card)</CardTitle>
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
                    label='Orden de Fabricación *'
                    value={formData.work_order}
                    onChange={(value) => setFormData((prev) => ({ ...prev, work_order: value }))}
                    entityType='work-order'
                    placeholder='Seleccionar orden de fabricación...'
                    required
                  />
                </div>

                <div>
                  <RelatedSelect
                    label='Operación *'
                    value={formData.operation}
                    onChange={(value) => setFormData((prev) => ({ ...prev, operation: value }))}
                    entityType='operation'
                    placeholder='Seleccionar operación...'
                    required
                  />
                </div>

                <div>
                  <RelatedSelect
                    label='Estación de Trabajo *'
                    value={formData.workstation}
                    onChange={(value) => setFormData((prev) => ({ ...prev, workstation: value }))}
                    entityType='workstation'
                    placeholder='Seleccionar estación...'
                    required
                  />
                </div>

                <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                  <div>
                    <Label
                      htmlFor='for_quantity'
                      className='mb-1.5 block text-xs font-semibold text-foreground'
                    >
                      Cantidad a Procesar <span className='text-red-500'>*</span>
                    </Label>
                    <NumberInput
                      id='for_quantity'
                      value={formData.for_quantity}
                      onChange={(value) =>
                        setFormData((prev) => ({ ...prev, for_quantity: value || 1 }))
                      }
                      decimals={0}
                      required
                    />
                  </div>
                  <div>
                    <Label
                      htmlFor='status'
                      className='mb-1.5 block text-xs font-semibold text-foreground'
                    >
                      Estado Inicial
                    </Label>
                    <select
                      id='status'
                      className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                      value={formData.status}
                      onChange={(e) => setFormData((prev) => ({ ...prev, status: e.target.value }))}
                    >
                      <option value='Open'>Abierta (Open)</option>
                      <option value='Work In Progress'>En Proceso</option>
                      <option value='Completed'>Completada</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className='flex items-center justify-end gap-2.5 border-t border-emerald-950/10 pt-4'>
                <Link href='/dashboard/produccion/tarjetas/listado'>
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
                      <IconCheck className='h-4 w-4' /> Crear Tarjeta
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
        <ExecutiveFormSummaryCard
          title='Resumen Tarjeta de Operación'
          badgeText={formData.status === 'Open' ? 'Abierta' : formData.status}
          badgeTone='amber'
          rows={[
            { label: 'Orden de Fabricación', value: formData.work_order || 'Sin seleccionar', mono: true },
            { label: 'Operación', value: formData.operation || 'Sin seleccionar' },
            { label: 'Estación / Máquina', value: formData.workstation || 'Sin seleccionar' },
            { label: 'Cantidad Objetivo', value: `${formData.for_quantity || 1} und`, highlight: true },
          ]}
          checklistTitle='Validación en Estación'
          checklistItems={[
            'Permite verificar cantidad real al finalizar la estación',
            'Registra conformidad de empaque y sellado',
            'Trazable directamente desde la Orden de Fabricación',
          ]}
        />
        </div>
      </div>
    </PageContainer>
  );
}
