'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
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

export default function CalidadNuevoPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    item_code: '',
    inspection_type: 'In Process' as 'Outgoing' | 'In Process',
    reference_type: '',
    reference_name: '',
    inspected_by: '',
    report_date: new Date().toISOString().split('T')[0]
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      
      const response = await productionManagementService.createQualityInspectionPT(formData);
      if (response.success) {
        router.push('/dashboard/produccion/calidad');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear inspección');
    } finally {
      setLoading(false);
    }
  };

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
          <CardTitle>Nuevo Control de Calidad</CardTitle>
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
                  required
                />
              </div>
              <div>
                <Label htmlFor="inspection_type">Tipo de Inspección</Label>
                <Input
                  id="inspection_type"
                  value={formData.inspection_type}
                  onChange={(e) => setFormData({ ...formData, inspection_type: e.target.value as 'Outgoing' | 'In Process' })}
                  required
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
                  required
                />
              </div>
            </div>

            <div className="flex justify-end gap-4">
              <Link href="/dashboard/produccion/calidad">
                <Button type="button" variant="outline">Cancelar</Button>
              </Link>
              <Button type="submit" disabled={loading}>
                {loading ? 'Guardando...' : 'Crear Inspección'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

