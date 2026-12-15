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

export default function TarjetasNuevaPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    work_order: '',
    operation: '',
    workstation: '',
    for_quantity: 1,
    status: 'Pending'
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      
      const response = await productionManagementService.createJobCard(formData);
      if (response.success) {
        router.push('/dashboard/produccion/tarjetas');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear tarjeta');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <Link href="/dashboard/produccion/tarjetas">
          <Button variant="ghost" size="sm">
            <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Nueva Tarjeta de Trabajo</CardTitle>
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
                <Label htmlFor="work_order">Orden de Trabajo</Label>
                <Input
                  id="work_order"
                  value={formData.work_order}
                  onChange={(e) => setFormData({ ...formData, work_order: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="operation">Operación</Label>
                <Input
                  id="operation"
                  value={formData.operation}
                  onChange={(e) => setFormData({ ...formData, operation: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="workstation">Estación de Trabajo</Label>
                <Input
                  id="workstation"
                  value={formData.workstation}
                  onChange={(e) => setFormData({ ...formData, workstation: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="status">Estado</Label>
                <Input
                  id="status"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                />
              </div>
            </div>

            <div className="flex justify-end gap-4">
              <Link href="/dashboard/produccion/tarjetas">
                <Button type="button" variant="outline">Cancelar</Button>
              </Link>
              <Button type="submit" disabled={loading}>
                {loading ? 'Guardando...' : 'Crear Tarjeta'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

