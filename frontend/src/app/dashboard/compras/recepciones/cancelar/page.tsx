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
import { PurchaseReceipt } from '@/features/compras/types/purchase.types';

export default function CancelarRecepcionPage() {
  const params = useParams();
  const router = useRouter();
  const [receipt, setReceipt] = useState<PurchaseReceipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReceipt = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await purchaseManagementService.getPurchaseReceipt(params.id as string);
      if (response.success && response.data) {
        setReceipt(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar recepción');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReceipt();
  }, [params.id]);

  const handleCancel = async () => {
    try {
      setCancelling(true);
      setError(null);
      await purchaseManagementService.cancelPurchaseReceipt(params.id as string);
      router.push('/dashboard/compras/recepciones/listado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cancelar recepción');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <div className="p-3 sm:p-4 lg:p-6">Cargando...</div>;

  if (error) return <div className="p-3 sm:p-4 lg:p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  if (!receipt) return <div className="p-3 sm:p-4 lg:p-6">Recepción no encontrada</div>;

  if (receipt.docstatus !== 1) {
    return (
      <div className="p-3 sm:p-4 lg:p-6 max-w-4xl mx-auto">
        <div className="mb-6">
          <Link href={`/dashboard/compras/recepciones/detalle/${params.id}`}>
            <Button variant="ghost" size="sm">
              <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
            </Button>
          </Link>
        </div>
        <Card className="rounded-xl border border-emerald-950/10 bg-white shadow-xs">
          <CardContent className="p-3 sm:p-4 lg:p-6">
            <Alert variant="destructive"><AlertDescription>Solo se pueden cancelar recepciones en estado Submitted (docstatus = 1)</AlertDescription></Alert>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-4 lg:p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <Link href={`/dashboard/compras/recepciones/detalle/${params.id}`}>
          <Button variant="ghost" size="sm">
            <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
          </Button>
        </Link>
      </div>

      <Card className="rounded-xl border border-emerald-950/10 bg-white shadow-xs">
        <CardHeader>
          <CardTitle>Cancelar Recepción de Compra</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div>
            <p className="text-muted-foreground mb-4">¿Está seguro de cancelar la siguiente recepción de compra?</p>
            <div className="border rounded p-4">
              <p><strong>ID:</strong> {receipt.name}</p>
              <p><strong>Proveedor:</strong> {receipt.supplier_name}</p>
              <p><strong>Fecha:</strong> {receipt.posting_date}</p>
              <p><strong>Total:</strong> {formatNumber(receipt.grand_total)}</p>
            </div>
          </div>

          <div className="flex gap-4">
            <Link href={`/dashboard/compras/recepciones/detalle/${params.id}`}>
              <Button variant="outline">Cancelar</Button>
            </Link>
            <Button onClick={handleCancel} variant="destructive" disabled={cancelling}>
              <IconX className="mr-2 h-4 w-4" />
              {cancelling ? 'Cancelando...' : 'Cancelar Recepción'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

