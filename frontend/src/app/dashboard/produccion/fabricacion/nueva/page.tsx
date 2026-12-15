'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft, IconPlus, IconTrash } from '@tabler/icons-react';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form';
import productionManagementService from '@/features/produccion/services/production-management.service';

export default function FabricacionNuevaPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromWO = searchParams.get('from_wo');
  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<any>({
    stock_entry_type: 'Manufacture',
    purpose: 'Manufacture',
    posting_date: new Date().toISOString().split('T')[0],
    company: '',
    from_warehouse: '',
    to_warehouse: '',
    work_order: '',
    bom_no: '',
    fg_completed_qty: 0,
    items: []
  });

  useEffect(() => {
    if (fromWO) {
      prepareFromWO(fromWO);
    }
  }, [fromWO]);

  const prepareFromWO = async (woId: string) => {
    try {
      setPreparing(true);
      const response = await productionManagementService.prepareManufacture(woId);
      if (response.success) {
        const data = response.data;
        setFormData({
          stock_entry_type: 'Manufacture',
          purpose: 'Manufacture',
          posting_date: new Date().toISOString().split('T')[0],
          company: data.company,
          to_warehouse: data.fg_warehouse,
          work_order: data.work_order,
          bom_no: data.bom_no,
          fg_completed_qty: data.fg_completed_qty,
          items: data.items.map((item: any) => ({
            item_code: item.item_code,
            item_name: item.item_name,
            qty: item.qty,
            uom: item.uom,
            s_warehouse: item.s_warehouse,
            t_warehouse: item.t_warehouse,
            batch_no: item.batch_no || '',
            is_finished_item: item.is_finished_item ? 1 : 0
          }))
        });
      }
    } catch (err: any) {
      setError(err.message || 'Error al preparar fabricación');
    } finally {
      setPreparing(false);
    }
  };

  const addItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { item_code: '', item_name: '', qty: 1, warehouse: '' }]
    });
  };

  const removeItem = (index: number) => {
    setFormData({
      ...formData,
      items: formData.items.filter((_: any, i: number) => i !== index)
    });
  };

  const updateItem = (index: number, field: string, value: any) => {
    const updatedItems = [...formData.items];
    updatedItems[index] = { ...updatedItems[index], [field]: value };
    setFormData({ ...formData, items: updatedItems });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      
      const response = await productionManagementService.createStockEntryManufacture(formData);
      if (response.success) {
        router.push('/dashboard/produccion/fabricacion');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear fabricación');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/dashboard/produccion/fabricacion">
          <Button variant="ghost" size="sm">
            <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
          </Button>
        </Link>
        {fromWO && <div className="text-sm font-medium text-green-600">Preparando desde WO: {fromWO}</div>}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Nueva Fabricación</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <Label htmlFor="posting_date">Fecha de Producción</Label>
                <Input
                  id="posting_date"
                  type="date"
                  value={formData.posting_date}
                  onChange={(e) => setFormData({ ...formData, posting_date: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="company">Compañía</Label>
                <Input
                  id="company"
                  value={formData.company}
                  onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="work_order">Orden de Trabajo</Label>
                <Input
                  id="work_order"
                  value={formData.work_order}
                  readOnly
                  className="bg-muted"
                />
              </div>
              <div>
                <Label htmlFor="bom_no">Receta (BOM)</Label>
                <Input
                  id="bom_no"
                  value={formData.bom_no}
                  readOnly
                  className="bg-muted"
                />
              </div>
              <div>
                <Label htmlFor="fg_completed_qty">Cantidad Final Producida</Label>
                <NumberInput
                  id="fg_completed_qty"
                  value={formData.fg_completed_qty || 0}
                  onChange={(value) => setFormData({ ...formData, fg_completed_qty: value })}
                  decimals={0}
                  required
                />
              </div>
              <div>
                <Label htmlFor="to_warehouse">Almacén de Destino (PT)</Label>
                <Input
                  id="to_warehouse"
                  value={formData.to_warehouse}
                  onChange={(e) => setFormData({ ...formData, to_warehouse: e.target.value })}
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-4 border-b pb-2">
                <h3 className="font-semibold text-lg">Detalle de Stock y Lote PT</h3>
              </div>

              <div className="space-y-4">
                {formData.items.map((item: any, index: number) => (
                  <div key={index} className={`border rounded p-4 ${item.is_finished_item ? 'bg-green-50 border-green-200' : 'bg-muted/20'}`}>
                    <div className="flex justify-between mb-2">
                      <span className={`font-bold ${item.is_finished_item ? 'text-green-700' : 'text-muted-foreground'}`}>
                        {item.is_finished_item ? 'PRODUCTO TERMINADO' : 'Insumo Consumido (desde WIP)'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="md:col-span-2">
                        <Label>Ítem</Label>
                        <div className="font-medium p-2 border rounded bg-white">
                          {item.item_code} - {item.item_name}
                        </div>
                      </div>
                      <div>
                        <Label>Cantidad</Label>
                        <NumberInput
                          value={item.qty}
                          onChange={(value) => updateItem(index, 'qty', value)}
                          decimals={2}
                          readOnly={!item.is_finished_item}
                          className={!item.is_finished_item ? "bg-muted" : ""}
                          required
                        />
                      </div>
                      <div>
                        <Label>{item.is_finished_item ? 'NUEVO Lote PT' : 'Lote Insumo'}</Label>
                        <Input
                          value={item.batch_no}
                          onChange={(e) => updateItem(index, 'batch_no', e.target.value)}
                          placeholder={item.is_finished_item ? "Auto-generado" : "Opcional"}
                          className={item.is_finished_item ? "border-green-500 font-bold" : ""}
                          required={item.is_finished_item}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-4 pt-4">
              <Link href="/dashboard/produccion/fabricacion">
                <Button type="button" variant="outline">Cancelar</Button>
              </Link>
              <Button type="submit" disabled={loading || formData.items.length === 0} className="bg-green-600 hover:bg-green-700">
                {loading ? 'Guardando...' : 'Finalizar y Generar Stock PT'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

