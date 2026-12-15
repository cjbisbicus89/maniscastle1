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
import { StockEntryManufacture } from '@/features/produccion/types/production.types';

export default function DetalleSalidaPage() {
  const { t } = useTranslation(['production', 'common']);
  const params = useParams();
  const [entry, setEntry] = useState<StockEntryManufacture | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const loadEntry = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getStockEntryManufacture(params.id as string);
      if (response.success && response.data) {
        setEntry(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar salida');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEntry();
  }, [params.id]);

  const handleDelete = async () => {
    if (!confirm('¿Está seguro de eliminar esta salida?')) return;
    try {
      setActionLoading('delete');
      await productionManagementService.deleteStockEntryManufacture(params.id as string);
      window.location.href = '/dashboard/produccion/salidas';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar salida');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <div className="p-6">{t('common:loading')}</div>;

  if (error) return <div className="p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  if (!entry) return <div className="p-6">Salida no encontrada</div>;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <Link href="/dashboard/produccion/salidas">
          <Button variant="ghost" size="sm">
            <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Salida de Material: {entry.name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Tipo</p>
              <p className="font-semibold">{entry.stock_entry_type || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Estado</p>
              <p className="font-semibold">{entry.status || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Fecha</p>
              <p className="font-semibold">{entry.posting_date || entry.creation}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Orden de Trabajo</p>
              <p className="font-semibold">{entry.work_order || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Almacén Origen</p>
              <p className="font-semibold">{entry.from_warehouse || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Almacén Destino</p>
              <p className="font-semibold">{entry.to_warehouse || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total</p>
              <p className="font-semibold">{entry.total_amount ? entry.total_amount.toLocaleString() : '-'}</p>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-4">Items</h3>
            <div className="border rounded">
              {entry.items && entry.items.length > 0 ? (
                entry.items.map((item, index) => (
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
                        <p className="text-sm text-muted-foreground">Almacén</p>
                        <p className="font-medium">{item.warehouse}</p>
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
            {entry.docstatus === 0 && (
              <Button onClick={handleDelete} variant="destructive" disabled={actionLoading === 'delete'}>
                <IconTrash className="mr-2 h-4 w-4" />
                {actionLoading === 'delete' ? 'Eliminando...' : 'Eliminar'}
              </Button>
            )}
            <Link href={`/dashboard/produccion/salidas/actualizar/${entry.name}`}>
              <Button variant="outline">Editar</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
