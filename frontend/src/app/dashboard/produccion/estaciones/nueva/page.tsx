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
import productionManagementService from '@/features/produccion/services/production-management.service';

export default function EstacionesNuevaPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    workstation_name: '',
    workstation_type: '',
    production_capacity: 1,
    company: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      
      const response = await productionManagementService.createWorkstation(formData);
      if (response.success) {
        router.push('/dashboard/produccion/estaciones');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear estación');
    } finally {
      setLoading(false);
    }
  };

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
          <CardTitle>Nueva Estación de Trabajo</CardTitle>
        </CardHeader>
        <CardContent>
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
                  required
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
                <Label htmlFor="company">Compañía</Label>
                <Input
                  id="company"
                  value={formData.company}
                  onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                />
              </div>
            </div>

            <div className="flex justify-end gap-4">
              <Link href="/dashboard/produccion/estaciones">
                <Button type="button" variant="outline">Cancelar</Button>
              </Link>
              <Button type="submit" disabled={loading}>
                {loading ? 'Guardando...' : 'Crear Estación'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

