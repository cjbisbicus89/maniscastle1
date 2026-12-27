'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowLeft, Loader2, Power, CheckCircle } from 'lucide-react';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import type { Batch } from '@/features/compras/types/purchase.types';
import { formatNumber } from '@/lib/utils';

export default function ActivarLotePage() {
  const params = useParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState(false);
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

  const handleActivate = async () => {
    if (!batch) return;
    if (!batch.disabled) {
      setError('El lote ya está activo');
      return;
    }

    setActivating(true);
    setError(null);
    try {
      const response = await purchaseManagementService.updateBatch(params.id as string, { disabled: false } as Partial<Batch>);
      if (response.success) {
        router.push(`/dashboard/compras/lotes/detalle/${params.id}`);
      } else {
        setError(response.message || 'Error al activar el lote');
      }
    } catch (err) {
      setError('Error al activar el lote');
    } finally {
      setActivating(false);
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
            Activar Lote: {batch.name}
          </h1>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card className="rounded-xl border-emerald-200 bg-white shadow-xs dark:bg-card">
        <CardHeader>
          <CardTitle className="text-green-700">Confirmar Activación</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                <div>
                  <p className="font-medium text-green-800">Información</p>
                  <p className="text-sm text-green-700">
                    Estado actual: {batch.disabled ? 'Inactivo' : 'Activo'}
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
                disabled={activating}
              >
                Cancelar
              </Button>
              <Button 
                variant="default" 
                onClick={handleActivate}
                disabled={activating || !batch.disabled}
              >
                {activating && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                <Power className="h-4 w-4 mr-2" />
                Activar
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

