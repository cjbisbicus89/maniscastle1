'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form';
import { ArrowLeft, Loader2 } from 'lucide-react';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import type { Batch, BatchFormData } from '@/features/compras/types/purchase.types';
import RelatedSelect from '@/features/compras/components/RelatedSelect';
import UOMSelect from '@/components/produccion/uom-select';

export default function ActualizarLotePage() {
  const params = useParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<BatchFormData>({
    batch_id: '',
    item: '',
    batch_qty: 0,
    manufacturing_date: '',
    expiry_date: '',
    supplier: '',
    stock_uom: '',
    use_batchwise_valuation: false
  });

  useEffect(() => {
    loadBatch();
  }, [params.id]);

  const loadBatch = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await purchaseManagementService.getBatch(params.id as string);
      if (response.success) {
        const batch = response.data;
        
        // Validar docstatus - solo permitir editar Draft (docstatus=0)
        if (batch.docstatus !== 0) {
          setError('No se puede editar este documento porque no está en estado Iniciada');
          setLoading(false);
          return;
        }
        
        setFormData({
          batch_id: batch.batch_id,
          item: batch.item,
          batch_qty: batch.batch_qty,
          manufacturing_date: batch.manufacturing_date || '',
          expiry_date: batch.expiry_date || '',
          supplier: batch.supplier || '',
          stock_uom: batch.stock_uom || '',
          use_batchwise_valuation: batch.use_batchwise_valuation || false
        });
      } else {
        setError(response.message || 'Error al cargar el lote');
      }
    } catch (err) {
      setError('Error al cargar el lote');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      // Según proceso1.md - enviar campos especificados
      const updateData = {
        batch_id: formData.batch_id,
        item: formData.item
      };
      
      const response = await purchaseManagementService.updateBatch(params.id as string, updateData);
      if (response.success) {
        router.push(`/dashboard/compras/lotes/detalle/${params.id}`);
      } else {
        setError(response.message || 'Error al actualizar el lote');
      }
    } catch (err) {
      setError('Error al actualizar el lote');
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (field: keyof BatchFormData, value: string | number | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  if (loading) {
    return (
      <div className="p-3 sm:p-4 lg:p-6 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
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
            Actualizar Lote: {String(params.id || '')}
          </h1>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card className="rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card">
        <CardHeader>
          <CardTitle>Información del Lote</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="batch_id">ID del Lote</Label>
                <Input
                  id="batch_id"
                  value={formData.batch_id}
                  onChange={(e) => handleInputChange('batch_id', e.target.value)}
                  required
                />
              </div>
              <div>
                <RelatedSelect
                  label="Código del Ítem"
                  value={formData.item}
                  onChange={(value) => handleInputChange('item', value)}
                  entityType="item"
                  placeholder="Seleccionar item..."
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="batch_qty">Cantidad</Label>
                <NumberInput
                  id="batch_qty"
                  value={formData.batch_qty || 0}
                  onChange={(value) => handleInputChange('batch_qty', value)}
                  decimals={0}
                />
              </div>
              <div>
                <RelatedSelect
                  label="Proveedor"
                  value={formData.supplier || ''}
                  onChange={(value) => handleInputChange('supplier', value)}
                  entityType="supplier"
                  placeholder="Seleccionar proveedor..."
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="manufacturing_date">Fecha de Fabricación</Label>
                <Input
                  id="manufacturing_date"
                  type="date"
                  value={formData.manufacturing_date}
                  onChange={(e) => handleInputChange('manufacturing_date', e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="expiry_date">Fecha de Expiración</Label>
                <Input
                  id="expiry_date"
                  type="date"
                  value={formData.expiry_date}
                  onChange={(e) => handleInputChange('expiry_date', e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <UOMSelect
                  label="Unidad de Medida (UOM)"
                  value={formData.stock_uom || 'Kg'}
                  onChange={(value) => handleInputChange('stock_uom', value)}
                />
              </div>
              <div className="flex items-center space-x-2 mt-6">
                <input
                  type="checkbox"
                  id="use_batchwise_valuation"
                  checked={formData.use_batchwise_valuation}
                  onChange={(e) => handleInputChange('use_batchwise_valuation', e.target.checked)}
                  className="h-4 w-4"
                />
                <Label htmlFor="use_batchwise_valuation" className="text-sm">
                  Valuación por lote
                </Label>
              </div>
            </div>

            <div className="flex gap-2 justify-end">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => router.push(`/dashboard/compras/lotes/detalle/${params.id}`)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Guardar Cambios
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
