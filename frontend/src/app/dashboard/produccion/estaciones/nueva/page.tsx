'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import ExecutiveFormSummaryCard from '@/components/layout/ExecutiveFormSummaryCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { IconArrowLeft, IconCheck, IconLoader2, IconSettings } from '@tabler/icons-react';
import productionManagementService from '@/features/produccion/services/production-management.service';
import RelatedSelect from '@/features/produccion/components/RelatedSelect';

export default function EstacionesNuevaPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    workstation_name: '',
    workstation_type: '',
    production_capacity: 1,
    company: 'manis castle',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.workstation_name.trim()) {
      setError('Ingresa el nombre de la estación de trabajo.');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const response = await productionManagementService.createWorkstation(formData);
      if (response.success) {
        router.push('/dashboard/produccion/estaciones/listado');
      } else {
        setError(response.message || 'No se pudo crear la estación de trabajo.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear estación');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4'>
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center'>
          <div className='flex items-center gap-3'>
            <Link href='/dashboard/produccion/estaciones/listado'>
              <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                <IconArrowLeft className='h-4 w-4' /> Volver
              </Button>
            </Link>
            <span className='flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
              <IconSettings className='h-4 w-4' />
            </span>
            <div>
              <h1 className='text-base font-bold tracking-tight text-foreground sm:text-lg'>
                Nueva Estación de Trabajo
              </h1>
            </div>
          </div>
        </div>

        <div className='grid grid-cols-1 items-start gap-4 lg:grid-cols-12'>
        <Card className='lg:col-span-8 rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
          <CardHeader className='border-b border-emerald-950/10 pb-4'>
            <CardTitle className='text-base font-semibold'>Datos de la Estación</CardTitle>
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
                  <Label
                    htmlFor='workstation_name'
                    className='mb-1.5 block text-xs font-semibold text-foreground'
                  >
                    Nombre de la Estación <span className='text-red-500'>*</span>
                  </Label>
                  <Input
                    id='workstation_name'
                    placeholder='Ej: Tostadora Industrial 01'
                    value={formData.workstation_name}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, workstation_name: e.target.value }))
                    }
                    className='h-9 bg-white'
                    required
                  />
                </div>

                <div>
                  <Label
                    htmlFor='workstation_type'
                    className='mb-1.5 block text-xs font-semibold text-foreground'
                  >
                    Tipo de Estación (Opcional)
                  </Label>
                  <Input
                    id='workstation_type'
                    placeholder='Ej: Tostado / Empaque / Selección'
                    value={formData.workstation_type}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, workstation_type: e.target.value }))
                    }
                    className='h-9 bg-white'
                  />
                </div>

                <div>
                  <Label
                    htmlFor='production_capacity'
                    className='mb-1.5 block text-xs font-semibold text-foreground'
                  >
                    Capacidad Operativa
                  </Label>
                  <NumberInput
                    id='production_capacity'
                    value={formData.production_capacity}
                    onChange={(value) =>
                      setFormData((prev) => ({ ...prev, production_capacity: value || 1 }))
                    }
                    decimals={0}
                  />
                </div>

                <div>
                  <RelatedSelect
                    label='Empresa'
                    value={formData.company}
                    onChange={(value) => setFormData((prev) => ({ ...prev, company: value }))}
                    entityType='company'
                    placeholder='Seleccionar empresa...'
                  />
                </div>
              </div>

              <div className='flex items-center justify-end gap-2.5 border-t border-emerald-950/10 pt-4'>
                <Link href='/dashboard/produccion/estaciones/listado'>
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
                      <IconCheck className='h-4 w-4' /> Crear Estación
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
        <ExecutiveFormSummaryCard
          title='Resumen Estación / Máquina'
          badgeText='Maestro Planta'
          badgeTone='sky'
          rows={[
            { label: 'Nombre Estación', value: formData.workstation_name || 'Sin definir', highlight: true },
            { label: 'Tipo / Línea', value: formData.workstation_type || 'General' },
            { label: 'Capacidad', value: `${formData.production_capacity || 1} op.` },
            { label: 'Empresa', value: "Mani's Castle" },
          ]}
          checklistTitle='Uso en Producción'
          checklistItems={[
            'Se asigna a las operaciones de Recetas (BOM)',
            'Controla tiempos y validación en Tarjetas de Operación',
            'Disponible también en Maestros y Catálogos',
          ]}
        />
        </div>
      </div>
    </PageContainer>
  );
}
