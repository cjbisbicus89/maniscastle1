'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft } from '@tabler/icons-react';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { JobCard } from '@/features/produccion/types/production.types';

export default function ActualizarTarjetaPage() {
  const { t } = useTranslation(['production', 'common']);
  const params = useParams();
  const router = useRouter();
  const [card, setCard] = useState<JobCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  
  const [formData, setFormData] = useState({
    work_order: '',
    operation: '',
    workstation: '',
    for_quantity: 1,
    status: 'Pending'
  });

  const loadCard = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getJobCard(params.id as string);
      if (response.success && response.data) {
        setCard(response.data);
        setFormData({
          work_order: response.data.work_order || '',
          operation: response.data.operation || '',
          workstation: response.data.workstation || '',
          for_quantity: response.data.for_quantity || 1,
          status: response.data.status || 'Pending'
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar tarjeta');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCard();
  }, [params.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError(null);
      
      const response = await productionManagementService.updateJobCard(params.id as string, formData);
      if (response.success) {
        router.push('/dashboard/produccion/tarjetas');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar tarjeta');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-3 sm:p-4 lg:p-6">{t('common:loading')}</div>;

  if (error && !card) return <div className="p-3 sm:p-4 lg:p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  if (!card) return <div className="p-3 sm:p-4 lg:p-6">Tarjeta no encontrada</div>;

  return (
    <div className="w-full space-y-4 p-3 sm:p-4 lg:p-6">
      <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/produccion/tarjetas/listado">
            <Button variant="outline" size="sm" className="h-9 gap-1.5 whitespace-nowrap bg-white">
              <IconArrowLeft className="h-4 w-4" /> Volver
            </Button>
          </Link>
          <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
            Actualizar Tarjeta de Trabajo: {card.name}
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
                <Label htmlFor="work_order">Orden de Trabajo</Label>
                <Input
                  id="work_order"
                  value={formData.work_order}
                  onChange={(e) => setFormData({ ...formData, work_order: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="operation">Operación</Label>
                <Input
                  id="operation"
                  value={formData.operation}
                  onChange={(e) => setFormData({ ...formData, operation: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="workstation">Estación</Label>
                <Input
                  id="workstation"
                  value={formData.workstation}
                  onChange={(e) => setFormData({ ...formData, workstation: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="for_quantity">Cantidad</Label>
                <NumberInput
                  id="for_quantity"
                  value={formData.for_quantity || 0}
                  onChange={(value) => setFormData({ ...formData, for_quantity: value })}
                  decimals={0}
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
