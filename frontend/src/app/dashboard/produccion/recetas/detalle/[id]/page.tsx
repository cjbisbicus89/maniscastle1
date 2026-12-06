'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft, IconTrash } from '@tabler/icons-react';
import { formatNumber } from '@/lib/utils';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { BOM } from '@/features/produccion/types/production.types';

export default function DetalleRecetaPage() {
  const { t } = useTranslation(['production', 'common']);
  const params = useParams();
  const [bom, setBom] = useState<BOM | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const loadBOM = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getBOM(params.id as string);
      if (response.success && response.data) {
        setBom(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar receta');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBOM();
  }, [params.id]);

  const handleDelete = async () => {
    if (!confirm('¿Está seguro de eliminar esta receta?')) return;
    try {
      setActionLoading('delete');
      await productionManagementService.deleteBOM(params.id as string);
      window.location.href = '/dashboard/produccion/recetas';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar receta');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <div className="p-6">{t('common:loading')}</div>;

  if (error) return <div className="p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  if (!bom) return <div className="p-6">Receta no encontrada</div>;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <Link href="/dashboard/produccion/recetas">
          <Button variant="ghost" size="sm">
            <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Receta (BOM): {bom.name}</CardTitle>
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
              <p className="font-semibold">{bom.item_name}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Estado</p>
              <p className="font-semibold">{bom.status || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Cantidad</p>
              <p className="font-semibold">{bom.quantity}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">UOM</p>
              <p className="font-semibold">{bom.uom}</p>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-4">Items</h3>
            <div className="border rounded">
              {bom.items && bom.items.length > 0 ? (
                bom.items.map((item, index) => (
                  <div key={index} className="p-4 border-b last:border-b-0">
                    <div className="grid grid-cols-4 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground">Código</p>
                        <p className="font-medium">{item.item_code}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Nombre</p>
                        <p className="font-medium">{item.item_name}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Cantidad</p>
                        <p className="font-medium">{formatNumber(item.qty)}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">UOM</p>
                        <p className="font-medium">{item.uom}</p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-4 text-muted-foreground">{t('no_items')}</div>
              )}
            </div>
          </div>

          <div className="flex gap-4">
            {bom.docstatus === 0 && (
              <Button onClick={handleDelete} variant="destructive" disabled={actionLoading === 'delete'}>
                <IconTrash className="mr-2 h-4 w-4" />
                {actionLoading === 'delete' ? 'Eliminando...' : 'Eliminar'}
              </Button>
            )}
            <Link href={`/dashboard/produccion/recetas/actualizar/${bom.name}`}>
              <Button variant="outline">Editar</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
