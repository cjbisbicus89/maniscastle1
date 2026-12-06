'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft, IconTrash } from '@tabler/icons-react';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { BatchPT } from '@/features/produccion/types/production.types';

export default function DetalleLotePtPage() {
  const { t } = useTranslation(['production', 'common']);
  const params = useParams();
  const [batch, setBatch] = useState<BatchPT | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const loadBatch = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getBatchPT(params.id as string);
      if (response.success && response.data) {
        setBatch(response.data);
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

  const handleDelete = async () => {
    if (!confirm('¿Está seguro de eliminar este lote?')) return;
    try {
      setActionLoading('delete');
      await productionManagementService.deleteBatchPT(params.id as string);
      window.location.href = '/dashboard/produccion/lotes-pt';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar lote');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <div className="p-6">{t('common:loading')}</div>;

  if (error) return <div className="p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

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
          <CardTitle>Lote de Producto Terminado: {batch.name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Batch ID</p>
              <p className="font-semibold">{batch.batch_id || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Item</p>
              <p className="font-semibold">{batch.item_name || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Cantidad</p>
              <p className="font-semibold">{batch.batch_qty || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Fecha Fabricación</p>
              <p className="font-semibold">{batch.manufacturing_date || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Fecha Vencimiento</p>
              <p className="font-semibold">{batch.expiry_date || '-'}</p>
            </div>
          </div>

          <div className="flex gap-4">
            {batch.docstatus === 0 && (
              <Button onClick={handleDelete} variant="destructive" disabled={actionLoading === 'delete'}>
                <IconTrash className="mr-2 h-4 w-4" />
                {actionLoading === 'delete' ? 'Eliminando...' : 'Eliminar'}
              </Button>
            )}
            <Link href={`/dashboard/produccion/lotes-pt/actualizar/${batch.name}`}>
              <Button variant="outline">Editar</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
