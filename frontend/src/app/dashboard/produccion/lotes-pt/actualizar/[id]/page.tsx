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
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { BatchPT } from '@/features/produccion/types/production.types';

export default function ActualizarLotePtPage() {
  const { t } = useTranslation(['production', 'common']);
  const params = useParams();
  const router = useRouter();
  const [batch, setBatch] = useState<BatchPT | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  
  const [formData, setFormData] = useState({
    item: '',
    batch_id: '',
    batch_qty: 1,
    manufacturing_date: '',
    expiry_date: ''
  });

  const loadBatch = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getBatchPT(params.id as string);
      if (response.success && response.data) {
        setBatch(response.data);
        setFormData({
          item: response.data.item || '',
          batch_id: response.data.batch_id || '',
          batch_qty: response.data.batch_qty || 1,
          manufacturing_date: response.data.manufacturing_date || '',
          expiry_date: response.data.expiry_date || ''
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar lote');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBatch();
  }, [params.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError(null);
      
      const response = await productionManagementService.updateBatchPT(params.id as string, formData);
      if (response.success) {
        router.push('/dashboard/produccion/lotes-pt');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar lote');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-6">{t('common:loading')}</div>;

  if (error && !batch) return <div className="p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  if (!batch) return <div className="p-6">Lote no encontrado</div>;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <Link href="/dashboard/produccion/lotes-pt">
          <Button variant="ghost" size="sm">
            <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Actualizar Lote de Producto Terminado: {batch.name}</CardTitle>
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
                <Label htmlFor="item">Item</Label>
                <Input
                  id="item"
                  value={formData.item}
                  onChange={(e) => setFormData({ ...formData, item: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="batch_id">Batch ID</Label>
                <Input
                  id="batch_id"
                  value={formData.batch_id}
                  onChange={(e) => setFormData({ ...formData, batch_id: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="batch_qty">Cantidad</Label>
                <NumberInput
                  id="batch_qty"
                  value={formData.batch_qty || 0}
                  onChange={(value) => setFormData({ ...formData, batch_qty: value })}
                  decimals={0}
                />
              </div>
              <div>
                <Label htmlFor="manufacturing_date">Fecha Fabricación</Label>
                <Input
                  id="manufacturing_date"
                  type="date"
                  value={formData.manufacturing_date}
                  onChange={(e) => setFormData({ ...formData, manufacturing_date: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="expiry_date">Fecha Vencimiento</Label>
                <Input
                  id="expiry_date"
                  type="date"
                  value={formData.expiry_date}
                  onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })}
                />
              </div>
            </div>

            <div className="flex justify-end gap-4">
              <Link href="/dashboard/produccion/lotes-pt">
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
