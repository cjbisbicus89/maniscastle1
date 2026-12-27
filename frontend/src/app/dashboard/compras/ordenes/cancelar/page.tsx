'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft, IconX } from '@tabler/icons-react';
import { formatNumber } from '@/lib/utils';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { PurchaseOrder } from '@/features/compras/types/purchase.types';

export default function CancelarOrdenPage() {
  const params = useParams();
  const router = useRouter();
  const [order, setOrder] = useState<PurchaseOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await purchaseManagementService.getPurchaseOrder(params.id as string);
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

  const handleCancel = async () => {
    try {
      setCancelling(true);
      setError(null);
      await purchaseManagementService.cancelPurchaseOrder(params.id as string);
      router.push('/dashboard/compras/ordenes/listado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cancelar orden');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <div className="p-3 sm:p-4 lg:p-6">Cargando...</div>;

  if (error) return <div className="p-3 sm:p-4 lg:p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  if (!order) return <div className="p-3 sm:p-4 lg:p-6">Orden no encontrada</div>;

  if (order.docstatus !== 1) {
    return (
      <div className="p-3 sm:p-4 lg:p-6 max-w-4xl mx-auto">
        <div className="mb-6">
          <Link href={`/dashboard/compras/ordenes/detalle/${params.id}`}>
            <Button variant="ghost" size="sm">
              <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
            </Button>
          </Link>
        </div>
        <Card className="rounded-xl border border-emerald-950/10 bg-white shadow-xs">
          <CardContent className="p-3 sm:p-4 lg:p-6">
            <Alert variant="destructive"><AlertDescription>Solo se pueden cancelar órdenes en estado Submitted (docstatus = 1)</AlertDescription></Alert>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-4 lg:p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <Link href={`/dashboard/compras/ordenes/detalle/${params.id}`}>
          <Button variant="ghost" size="sm">
            <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
          </Button>
        </Link>
      </div>

      <Card className="rounded-xl border border-emerald-950/10 bg-white shadow-xs">
        <CardHeader>
          <CardTitle>Cancelar Orden de Compra</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div>
            <p className="text-muted-foreground mb-4">¿Está seguro de cancelar la siguiente orden de compra?</p>
            <div className="border rounded p-4">
              <p><strong>ID:</strong> {order.name}</p>
              <p><strong>Proveedor:</strong> {order.supplier_name}</p>
              <p><strong>Fecha:</strong> {order.transaction_date}</p>
              <p><strong>Total:</strong> {formatNumber(order.grand_total)}</p>
            </div>
          </div>

          <div className="flex gap-4">
            <Link href={`/dashboard/compras/ordenes/detalle/${params.id}`}>
              <Button variant="outline">Cancelar</Button>
            </Link>
            <Button onClick={handleCancel} variant="destructive" disabled={cancelling}>
              <IconX className="mr-2 h-4 w-4" />
              {cancelling ? 'Cancelando...' : 'Cancelar Orden'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

