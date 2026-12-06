'use client';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { IconArrowLeft } from '@tabler/icons-react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import { BatchFormData, Batch } from '@/features/inventario/types/inventory.types';

export default function LotesPtActualizarPage() {
  const router = useRouter();
  const params = useParams();
  const { t } = useTranslation(['inventory', 'common']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [formData, setFormData] = useState<BatchFormData>({
    item: '',
    batch_id: '',
    manufacturing_date: new Date().toISOString().split('T')[0],
    expiry_date: ''
  });

  useEffect(() => {
    const loadItems = async () => {
      try {
        const response = await inventoryManagementService.getItems();
        if (response.success && response.data) {
          setItems(response.data);
        }
      } catch (err) {
        console.error('Error loading items:', err);
      } finally {
        setLoadingItems(false);
      }
    };
    loadItems();
  }, []);

  useEffect(() => {
    const loadBatch = async () => {
      try {
        setLoading(true);
        const response = await inventoryManagementService.getBatch(params.id as string);
        if (response.success && response.data) {
          const batch = response.data as Batch;
          setFormData({
            item: batch.item,
            batch_id: batch.batch_id,
            manufacturing_date: batch.manufacturing_date || new Date().toISOString().split('T')[0],
            expiry_date: batch.expiry_date || '',
            supplier: batch.supplier
          });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : t('common:error'));
      } finally {
        setLoading(false);
      }
    };
    loadBatch();
  }, [params.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      const response = await inventoryManagementService.updateBatch(params.id as string, formData);
      if (response.success) router.push('/dashboard/inventario/lotes-pt/listado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar lote');
    } finally {
      setLoading(false);
    }
  };

  if (loading && !formData.item) return <div className="p-6 text-center">{t('common:loading')}</div>;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6"><Link href="/dashboard/inventario/lotes-pt/listado"><Button variant="ghost" size="sm"><IconArrowLeft className="mr-2 h-4 w-4" /> {t('common:back')}</Button></Link></div>
      <Card>
        <CardHeader><CardTitle>Actualizar Lote PT</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Item</Label>
                {loadingItems ? (
                  <Input disabled value="Cargando..." />
                ) : (
                  <select
                    value={formData.item}
                    onChange={(e) => setFormData({ ...formData, item: e.target.value })}
                    className="w-full h-10 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    <option value="">Seleccionar item...</option>
                    {items.map((itemData: any) => (
                      <option key={itemData.name} value={itemData.item_code}>
                        {itemData.item_name} ({itemData.item_code})
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div><Label>Batch ID</Label><Input value={formData.batch_id} onChange={(e) => setFormData({ ...formData, batch_id: e.target.value })} required /></div>
              <div><Label>Fecha Fabricación</Label><Input type="date" value={formData.manufacturing_date} onChange={(e) => setFormData({ ...formData, manufacturing_date: e.target.value })} required /></div>
              <div><Label>Fecha Expiración</Label><Input type="date" value={formData.expiry_date} onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })} /></div>
              <div><Label>Proveedor</Label><Input value={formData.supplier || ''} onChange={(e) => setFormData({ ...formData, supplier: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-4">
              <Link href="/dashboard/inventario/lotes-pt/listado"><Button type="button" variant="outline">{t('common:cancel')}</Button></Link>
              <Button type="submit" disabled={loading}>{loading ? t('common:loading') : 'Actualizar'}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
