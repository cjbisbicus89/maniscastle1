'use client';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { IconArrowLeft } from '@tabler/icons-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import { Batch } from '@/features/inventario/types/inventory.types';

export default function LotesPtDetallePage() {
  const params = useParams();
  const { t } = useTranslation(['inventory', 'common']);
  const [batch, setBatch] = useState<Batch | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadBatch = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await inventoryManagementService.getBatch(params.id as string);
        if (response.success && response.data) setBatch(response.data);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('common:error'));
      } finally {
        setLoading(false);
      }
    };
    loadBatch();
  }, [params.id]);

  if (loading) return <div className="p-6 text-center">{t('common:loading')}</div>;
  if (error) return <div className="p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;
  if (!batch) return <div className="p-6">{t('inventory:batches.detail_title')} no encontrado</div>;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6"><Link href="/dashboard/inventario/lotes-pt/listado"><Button variant="ghost" size="sm"><IconArrowLeft className="mr-2 h-4 w-4" /> {t('common:back')}</Button></Link></div>
      <Card>
        <CardHeader>
          <div className="flex justify-between items-start">
            <div><CardTitle>{t('inventory:batches.detail_title')}</CardTitle><p className="text-muted-foreground">{batch.name}</p></div>
            <Badge variant={batch.status === 'Submitted' ? 'default' : 'secondary'}>{batch.status}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div><p className="text-sm text-muted-foreground">{t('inventory:batches.form.item')}</p><p className="font-medium">{batch.item_name || batch.item}</p></div>
            <div><p className="text-sm text-muted-foreground">{t('inventory:batches.form.batch_id')}</p><p className="font-medium">{batch.batch_id}</p></div>
            <div><p className="text-sm text-muted-foreground">{t('inventory:batches.form.manufacturing_date')}</p><p className="font-medium">{batch.manufacturing_date || '-'}</p></div>
            <div><p className="text-sm text-muted-foreground">{t('inventory:batches.form.expiry_date')}</p><p className="font-medium">{batch.expiry_date || '-'}</p></div>
            <div><p className="text-sm text-muted-foreground">Proveedor</p><p className="font-medium">{batch.supplier_name || batch.supplier || '-'}</p></div>
          </div>
          <div className="flex gap-4"><Link href={`/dashboard/inventario/lotes-pt/actualizar/${batch.name}`}><Button>{t('common:edit')}</Button></Link></div>
        </CardContent>
      </Card>
    </div>
  );
}
