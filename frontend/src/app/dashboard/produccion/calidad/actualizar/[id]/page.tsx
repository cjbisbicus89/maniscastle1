'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft } from '@tabler/icons-react';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { QualityInspectionPT } from '@/features/produccion/types/production.types';

export default function ActualizarCalidadPage() {
  const params = useParams();
  const router = useRouter();
  const [inspection, setInspection] = useState<QualityInspectionPT | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  
  const [formData, setFormData] = useState({
    item_code: '',
    inspection_type: 'In Process' as 'Outgoing' | 'In Process',
    reference_type: '',
    reference_name: '',
    inspected_by: '',
    report_date: ''
  });

  const loadInspection = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getQualityInspectionPT(params.id as string);
      if (response.success && response.data) {
        setInspection(response.data);
        setFormData({
          item_code: response.data.item_code || '',
          inspection_type: response.data.inspection_type || 'In Process',
          reference_type: response.data.reference_type || '',
          reference_name: response.data.reference_name || '',
          inspected_by: response.data.inspected_by || '',
          report_date: response.data.report_date || ''
        });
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError(null);
      
      const response = await productionManagementService.updateQualityInspectionPT(params.id as string, formData);
      if (response.success) {
        router.push('/dashboard/produccion/calidad');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar inspección');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-6">Cargando...</div>;

  if (error && !inspection) return <div className="p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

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
          <CardTitle>Actualizar Control de Calidad: {inspection.name}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <Label htmlFor="item_code">Código Item</Label>
                <Input
                  id="item_code"
                  value={formData.item_code}
                  onChange={(e) => setFormData({ ...formData, item_code: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="inspection_type">Tipo de Inspección</Label>
                <Input
                  id="inspection_type"
                  value={formData.inspection_type}
                  onChange={(e) => setFormData({ ...formData, inspection_type: e.target.value as 'Outgoing' | 'In Process' })}
                />
              </div>
              <div>
                <Label htmlFor="reference_type">Tipo Referencia</Label>
                <Input
                  id="reference_type"
                  value={formData.reference_type}
                  onChange={(e) => setFormData({ ...formData, reference_type: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="reference_name">Referencia</Label>
                <Input
                  id="reference_name"
                  value={formData.reference_name}
                  onChange={(e) => setFormData({ ...formData, reference_name: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="inspected_by">Inspeccionado Por</Label>
                <Input
                  id="inspected_by"
                  value={formData.inspected_by}
                  onChange={(e) => setFormData({ ...formData, inspected_by: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="report_date">Fecha Reporte</Label>
                <Input
                  id="report_date"
                  type="date"
                  value={formData.report_date}
                  onChange={(e) => setFormData({ ...formData, report_date: e.target.value })}
                />
              </div>
            </div>

            <div className="flex justify-end gap-4">
              <Link href="/dashboard/produccion/calidad">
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
