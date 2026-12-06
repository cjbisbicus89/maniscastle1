'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft, IconTrash } from '@tabler/icons-react';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { Workstation } from '@/features/produccion/types/production.types';

export default function DetalleEstacionPage() {
  const params = useParams();
  const [workstation, setWorkstation] = useState<Workstation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const loadWorkstation = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getWorkstation(params.id as string);
      if (response.success && response.data) {
        setWorkstation(response.data);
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

  const handleDelete = async () => {
    if (!confirm('¿Está seguro de eliminar esta estación?')) return;
    try {
      setActionLoading('delete');
      await productionManagementService.deleteWorkstation(params.id as string);
      window.location.href = '/dashboard/produccion/estaciones';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar estación');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <div className="p-6">Cargando...</div>;

  if (error) return <div className="p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  if (!workstation) return <div className="p-6">Estación no encontrada</div>;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <Link href="/dashboard/produccion/estaciones">
          <Button variant="ghost" size="sm">
            <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Estación de Trabajo: {workstation.name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Nombre</p>
              <p className="font-semibold">{workstation.workstation_name || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Tipo</p>
              <p className="font-semibold">{workstation.workstation_type || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Capacidad</p>
              <p className="font-semibold">{workstation.production_capacity || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Estado</p>
              <p className="font-semibold">{workstation.status || '-'}</p>
            </div>
          </div>

          <div className="flex gap-4">
            {workstation.docstatus === 0 && (
              <Button onClick={handleDelete} variant="destructive" disabled={actionLoading === 'delete'}>
                <IconTrash className="mr-2 h-4 w-4" />
                {actionLoading === 'delete' ? 'Eliminando...' : 'Eliminar'}
              </Button>
            )}
            <Link href={`/dashboard/produccion/estaciones/actualizar/${workstation.name}`}>
              <Button variant="outline">Editar</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
