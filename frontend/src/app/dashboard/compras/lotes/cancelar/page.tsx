'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowLeft, Loader2, X, AlertTriangle } from 'lucide-react';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import type { Batch } from '@/features/compras/types/purchase.types';
import { formatNumber } from '@/lib/utils';

export default function CancelarLotePage() {
  const params = useParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [batch, setBatch] = useState<Batch | null>(null);

  useEffect(() => {
    loadBatch();
  }, [params.id]);

  const loadBatch = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await purchaseManagementService.getBatch(params.id as string);
      if (response.success) {
        setBatch(response.data);
      } else {
        setError(response.message || 'Error al cargar el lote');
      }
    } catch (err) {
      setError('Error al cargar el lote');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!batch) return;
    if (batch.docstatus !== 1) {
      setError('Solo se pueden cancelar lotes en estado Submitted');
      return;
    }

    setCancelling(true);
    setError(null);
    try {
      const response = await purchaseManagementService.cancelBatch(params.id as string);
      if (response.success) {
        router.push(`/dashboard/compras/lotes/detalle/${params.id}`);
      } else {
        setError(response.message || 'Error al cancelar el lote');
      }
    } catch (err) {
      setError('Error al cancelar el lote');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="p-3 sm:p-4 lg:p-6 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!batch) {
    return (
      <div className="p-3 sm:p-4 lg:p-6">
        <Alert variant="destructive">
          <AlertDescription>Lote no encontrado</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 p-3 sm:p-4 lg:p-6">
      <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push(`/dashboard/compras/lotes/detalle/${params.id}`)}
            className="h-9 gap-1.5 whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver
          </Button>
          <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
            Cancelar Lote: {batch.name}
          </h1>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card className="rounded-xl border-orange-200 bg-white shadow-xs dark:bg-card">
        <CardHeader>
          <CardTitle className="text-orange-700">Confirmar Cancelación</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-orange-600 mt-0.5" />
                <div>
                  <p className="font-medium text-orange-800">Advertencia</p>
                  <p className="text-sm text-orange-700">
                    Solo se pueden cancelar lotes en estado Submitted. 
                    Estado actual: {batch.docstatus === 0 ? 'Draft' : batch.docstatus === 1 ? 'Submitted' : 'Cancelled'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">ID del Lote</p>
                <p className="font-medium">{batch.batch_id}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Código del Ítem</p>
                <p className="font-medium">{batch.item}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Cantidad</p>
                <p className="font-medium">{formatNumber(batch.batch_qty)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Estado</p>
                <p className="font-medium">{batch.disabled ? 'Inactivo' : 'Activo'}</p>
              </div>
            </div>

            <div className="flex gap-2 justify-end">
              <Button 
                variant="outline" 
                onClick={() => router.push(`/dashboard/compras/lotes/detalle/${params.id}`)}
                disabled={cancelling}
              >
                Volver sin cancelar
              </Button>
              <Button 
                variant="destructive" 
                onClick={handleCancel}
                disabled={cancelling || batch.docstatus !== 1}
              >
                {cancelling && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                <X className="h-4 w-4 mr-2" />
                Cancelar Lote
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

