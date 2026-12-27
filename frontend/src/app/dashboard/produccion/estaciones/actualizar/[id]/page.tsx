'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft } from '@tabler/icons-react';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { Workstation } from '@/features/produccion/types/production.types';

export default function ActualizarEstacionPage() {
  const params = useParams();
  const router = useRouter();
  const [workstation, setWorkstation] = useState<Workstation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  
  const [formData, setFormData] = useState({
    workstation_name: '',
    workstation_type: '',
    production_capacity: 1
  });

  const loadWorkstation = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getWorkstation(params.id as string);
      if (response.success && response.data) {
        setWorkstation(response.data);
        setFormData({
          workstation_name: response.data.workstation_name || '',
          workstation_type: response.data.workstation_type || '',
          production_capacity: response.data.production_capacity || 1
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar estación');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkstation();
  }, [params.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError(null);
      
      const response = await productionManagementService.updateWorkstation(params.id as string, formData);
      if (response.success) {
        router.push('/dashboard/produccion/estaciones');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar estación');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-3 sm:p-4 lg:p-6">Cargando...</div>;

  if (error && !workstation) return <div className="p-3 sm:p-4 lg:p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  if (!workstation) return <div className="p-3 sm:p-4 lg:p-6">Estación no encontrada</div>;

  return (
    <div className="w-full space-y-4 p-3 sm:p-4 lg:p-6">
      <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/produccion/estaciones/listado">
            <Button variant="outline" size="sm" className="h-9 gap-1.5 whitespace-nowrap bg-white">
              <IconArrowLeft className="h-4 w-4" /> Volver
            </Button>
          </Link>
          <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
            Actualizar Estación de Trabajo: {workstation.name}
          </h1>
        </div>
      </div>

      <Card className="rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card">
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="workstation_name">Nombre</Label>
                <Input
                  id="workstation_name"
                  value={formData.workstation_name}
                  onChange={(e) => setFormData({ ...formData, workstation_name: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="workstation_type">Tipo</Label>
                <Input
                  id="workstation_type"
                  value={formData.workstation_type}
                  onChange={(e) => setFormData({ ...formData, workstation_type: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="production_capacity">Capacidad</Label>
                <NumberInput
                  id="production_capacity"
                  value={formData.production_capacity || 0}
                  onChange={(value) => setFormData({ ...formData, production_capacity: value })}
                  decimals={0}
                />
              </div>
            </div>

            <div className="flex justify-end gap-4">
              <Link href="/dashboard/produccion/estaciones">
                <Button type="button" variant="outline">Cancelar</Button>
              </Link>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Guardando...' : 'Actualizar'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
