'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft, IconPlus, IconTrash } from '@tabler/icons-react';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import productionManagementService from '@/features/produccion/services/production-management.service';

export default function SalidasNuevaPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation(['common']);
  const fromWO = searchParams.get('from_wo');
  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<any>({
    stock_entry_type: 'Material Transfer for Manufacture',
    purpose: 'Material Transfer for Manufacture',
    posting_date: new Date().toISOString().split('T')[0],
    company: '',
    from_warehouse: '',
    to_warehouse: '',
    work_order: '',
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
      const response = await productionManagementService.prepareMaterialTransfer(woId);
      if (response.success) {
        const data = response.data;
        setFormData({
          stock_entry_type: 'Material Transfer for Manufacture',
          purpose: 'Material Transfer for Manufacture',
          posting_date: new Date().toISOString().split('T')[0],
          company: data.company,
          from_warehouse: data.from_warehouse,
          to_warehouse: data.to_warehouse,
          work_order: data.work_order,
          items: data.items.map((item: any) => ({
            item_code: item.item_code,
            item_name: item.item_name,
            qty: item.qty,
            uom: item.uom,
            s_warehouse: item.s_warehouse,
            t_warehouse: item.t_warehouse,
            batch_no: item.batch_no || ''
          }))
        });
      }
    } catch (err: any) {
      setError(err.message || 'Error al preparar transferencia');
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
        router.push('/dashboard/produccion/salidas');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear salida');
    } finally {
      setLoading(false);
    }
  };

  if (preparing) {
    return <div className="p-6 text-center">{t('common:loading')}</div>;
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/dashboard/produccion/salidas">
          <Button variant="ghost" size="sm">
            <IconArrowLeft className="mr-2 h-4 w-4" /> Volver
          </Button>
        </Link>
        {fromWO && <div className="text-sm font-medium text-blue-600">Preparando desde WO: {fromWO}</div>}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Nueva Transferencia de Material (MP a WIP)</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="posting_date">Fecha</Label>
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
                <Label htmlFor="from_warehouse">Almacén Origen (MP)</Label>
                <Input
                  id="from_warehouse"
                  value={formData.from_warehouse}
                  onChange={(e) => setFormData({ ...formData, from_warehouse: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="to_warehouse">Almacén Destino (WIP)</Label>
                <Input
                  id="to_warehouse"
                  value={formData.to_warehouse}
                  onChange={(e) => setFormData({ ...formData, to_warehouse: e.target.value })}
                  required
                />
              </div>
              <div className="col-span-2">
                <Label htmlFor="work_order">Orden de Trabajo</Label>
                <Input
                  id="work_order"
                  value={formData.work_order}
                  readOnly
                  className="bg-muted"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold text-lg">Materias Primas Requeridas</h3>
                {!fromWO && (
                  <Button type="button" onClick={addItem} size="sm">
                    <IconPlus className="mr-2 h-4 w-4" /> Agregar Item
                  </Button>
                )}
              </div>
              
              <div className="space-y-4">
                {formData.items.map((item: any, index: number) => (
                  <div key={index} className="border rounded p-4 bg-muted/30">
                    <div className="flex justify-between mb-4">
                      <span className="font-medium text-blue-700">Insumo {index + 1}</span>
                      {!fromWO && (
                        <Button type="button" onClick={() => removeItem(index)} variant="ghost" size="sm" className="text-red-500">
                          <IconTrash className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="md:col-span-2">
                        <Label>Ítem / Insumo</Label>
                        <div className="font-medium p-2 border rounded bg-white">
                          {item.item_code} - {item.item_name}
                        </div>
                      </div>
                      <div>
                        <Label>Cantidad a Transferir</Label>
                        <NumberInput
                          value={item.qty}
                          onChange={(value) => updateItem(index, 'qty', value)}
                          decimals={2}
                          required
                        />
                      </div>
                      <div>
                        <Label>Lote Sugerido (FEFO)</Label>
                        <Input
                          value={item.batch_no}
                          onChange={(e) => updateItem(index, 'batch_no', e.target.value)}
                          placeholder="Sin lote sugerido"
                          className={item.batch_no ? "border-green-500" : "border-amber-500"}
                          required
                        />
                      </div>
                    </div>
                  </div>
                ))}
                {formData.items.length === 0 && (
                  <div className="text-center p-8 border border-dashed rounded text-muted-foreground">
                    No hay ítems requeridos pendientes para esta Orden de Trabajo.
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-4 pt-4">
              <Link href="/dashboard/produccion/salidas">
                <Button type="button" variant="outline">Cancelar</Button>
              </Link>
              <Button type="submit" disabled={loading || formData.items.length === 0}>
                {loading ? 'Guardando...' : 'Confirmar Transferencia a WIP'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

