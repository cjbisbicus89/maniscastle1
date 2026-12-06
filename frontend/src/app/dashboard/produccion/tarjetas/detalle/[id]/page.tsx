'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft, IconTrash, IconClockCheck } from '@tabler/icons-react';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { JobCard } from '@/features/produccion/types/production.types';

export default function DetalleTarjetaPage() {
  const { t } = useTranslation(['production', 'common']);
  const params = useParams();
  const [card, setCard] = useState<JobCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const loadCard = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getJobCard(params.id as string);
      if (response.success && response.data) {
        setCard(response.data);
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

  const handleDelete = async () => {
    if (!confirm('¿Está seguro de eliminar esta tarjeta?')) return;
    try {
      setActionLoading('delete');
      await productionManagementService.deleteJobCard(params.id as string);
      window.location.href = '/dashboard/produccion/tarjetas';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar tarjeta');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <div className="p-6">{t('common:loading')}</div>;

  if (error) return <div className="p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  if (!card) return <div className="p-6">Tarjeta no encontrada</div>;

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
          <CardTitle>Tarjeta de Trabajo: {card.name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Orden de Trabajo</p>
              <p className="font-semibold">{card.work_order || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Operación</p>
              <p className="font-semibold">{card.operation || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Estación</p>
              <p className="font-semibold">{card.workstation || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Estado</p>
              <p className="font-semibold">{card.status || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Cantidad Programada</p>
              <p className="font-semibold">{card.for_quantity}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Cantidad Completada</p>
              <p className="font-semibold">{card.total_completed_qty || 0}</p>
            </div>
          </div>

          <div className="flex gap-4">
            {card.docstatus === 0 && (
              <>
                <Link href={`/dashboard/produccion/tarjetas/actualizar/${card.name}`}>
                  <Button className="bg-orange-600 hover:bg-orange-700">
                    <IconClockCheck className="mr-2 h-4 w-4" />
                    Completar Labor
                  </Button>
                </Link>
                
                <Button onClick={handleDelete} variant="destructive" disabled={actionLoading === 'delete'}>
                  <IconTrash className="mr-2 h-4 w-4" />
                  {actionLoading === 'delete' ? 'Eliminando...' : 'Eliminar'}
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
