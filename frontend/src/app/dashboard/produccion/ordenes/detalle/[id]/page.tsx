'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft, IconCheck, IconX, IconTrash, IconTruckDelivery, IconPackage } from '@tabler/icons-react';
import { formatNumber } from '@/lib/utils';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { WorkOrder } from '@/features/produccion/types/production.types';

export default function DetalleOrdenPage() {
  const { t } = useTranslation(['production', 'common']);
  const params = useParams();
  const [order, setOrder] = useState<WorkOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const loadOrder = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getWorkOrder(params.id as string);
      if (response.success && response.data) {
        setOrder(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar orden');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [params.id]);

  const handleSubmit = async () => {
    try {
      setActionLoading('submit');
      await productionManagementService.submitWorkOrder(params.id as string);
      loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al enviar orden');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancel = async () => {
    try {
      setActionLoading('cancel');
      await productionManagementService.cancelWorkOrder(params.id as string);
      loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cancelar orden');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    if (!confirm('¿Está seguro de eliminar esta orden?')) return;
    try {
      setActionLoading('delete');
      await productionManagementService.deleteWorkOrder(params.id as string);
      window.location.href = '/dashboard/produccion/ordenes/listado';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar orden');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <div className="p-6">{t('common:loading')}</div>;

  if (error) return <div className="p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  if (!order) return <div className="p-6">Orden no encontrada</div>;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <Link href="/dashboard/produccion/ordenes/listado">
          <Button variant="ghost" size="sm">
            <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Orden de Trabajo: {order.name}</CardTitle>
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
              <p className="font-semibold">{order.item_name}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Estado</p>
              <p className="font-semibold">{order.status}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Fecha</p>
              <p className="font-semibold">{order.creation}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Cantidad</p>
              <p className="font-semibold">{formatNumber(order.qty)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">BOM</p>
              <p className="font-semibold">{order.bom_no || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Completado</p>
              <p className="font-semibold">{formatNumber(order.produced_qty)} / {formatNumber(order.qty)}</p>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-4">Operaciones</h3>
            <div className="border rounded">
              {order.operations && order.operations.length > 0 ? (
                order.operations.map((op, index) => (
                  <div key={index} className="p-4 border-b last:border-b-0">
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground">Operación</p>
                        <p className="font-medium">{op.operation}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Estación</p>
                        <p className="font-medium">{op.workstation}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Estado</p>
                        <p className="font-medium">{op.status}</p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-4 text-muted-foreground">{t('no_operations')}</div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            {order.docstatus === 0 && (
              <>
                <Button onClick={handleSubmit} disabled={actionLoading === 'submit'}>
                  <IconCheck className="mr-2 h-4 w-4" />
                  {actionLoading === 'submit' ? 'Enviando...' : 'Enviar'}
                </Button>
                <Button onClick={handleDelete} variant="destructive" disabled={actionLoading === 'delete'}>
                  <IconTrash className="mr-2 h-4 w-4" />
                  {actionLoading === 'delete' ? 'Eliminando...' : 'Eliminar'}
                </Button>
              </>
            )}
            
            {order.docstatus === 1 && order.status !== 'Completed' && (
              <>
                <Link href={`/dashboard/produccion/salidas/nueva?from_wo=${order.name}`}>
                  <Button variant="default" className="bg-blue-600 hover:bg-blue-700">
                    <IconTruckDelivery className="mr-2 h-4 w-4" />
                    Transferir MP a WIP
                  </Button>
                </Link>
                
                <Link href={`/dashboard/produccion/fabricacion/nueva?from_wo=${order.name}`}>
                  <Button variant="default" className="bg-green-600 hover:bg-green-700">
                    <IconPackage className="mr-2 h-4 w-4" />
                    Finalizar Fabricación (PT)
                  </Button>
                </Link>
              </>
            )}

            {order.docstatus === 0 && (
              <Link href={`/dashboard/produccion/ordenes/actualizar/${order.name}`}>
                <Button variant="outline">Editar</Button>
              </Link>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
