'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft, IconTrash } from '@tabler/icons-react';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { QualityInspectionPT } from '@/features/produccion/types/production.types';

export default function DetalleCalidadPage() {
  const params = useParams();
  const [inspection, setInspection] = useState<QualityInspectionPT | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const loadInspection = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getQualityInspectionPT(params.id as string);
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
  }, [params.id]);

  const handleDelete = async () => {
    if (!confirm('¿Está seguro de eliminar esta inspección?')) return;
    try {
      setActionLoading('delete');
      await productionManagementService.deleteQualityInspectionPT(params.id as string);
      window.location.href = '/dashboard/produccion/calidad';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar inspección');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <div className="p-6">Cargando...</div>;

  if (error) return <div className="p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  if (!inspection) return <div className="p-6">Inspección no encontrada</div>;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <Link href="/dashboard/produccion/calidad">
          <Button variant="ghost" size="sm">
            <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Control de Calidad: {inspection.name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Item</p>
              <p className="font-semibold">{inspection.item_name || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Tipo de Inspección</p>
              <p className="font-semibold">{inspection.inspection_type || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Tipo Referencia</p>
              <p className="font-semibold">{inspection.reference_type || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Referencia</p>
              <p className="font-semibold">{inspection.reference_name || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Inspeccionado Por</p>
              <p className="font-semibold">{inspection.inspected_by || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Estado</p>
              <p className="font-semibold">{inspection.status || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Fecha Reporte</p>
              <p className="font-semibold">{inspection.report_date || '-'}</p>
            </div>
          </div>

          <div className="flex gap-4">
            {inspection.docstatus === 0 && (
              <Button onClick={handleDelete} variant="destructive" disabled={actionLoading === 'delete'}>
                <IconTrash className="mr-2 h-4 w-4" />
                {actionLoading === 'delete' ? 'Eliminando...' : 'Eliminar'}
              </Button>
            )}
            <Link href={`/dashboard/produccion/calidad/actualizar/${inspection.name}`}>
              <Button variant="outline">Editar</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
