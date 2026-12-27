'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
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
import { StockEntryManufacture } from '@/features/produccion/types/production.types';

export default function ActualizarFabricacionPage() {
  const { t } = useTranslation(['production', 'common']);
  const params = useParams();
  const router = useRouter();
  const [entry, setEntry] = useState<StockEntryManufacture | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  
  const [formData, setFormData] = useState({
    stock_entry_type: 'Manufacture',
    purpose: 'Manufacture',
    posting_date: '',
    company: '',
    from_warehouse: '',
    to_warehouse: '',
    work_order: '',
    bom_no: '',
    fg_completed_qty: 0,
    items: [{ item_code: '', item_name: '', qty: 1, warehouse: '' }]
  });

  const loadEntry = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getStockEntryManufacture(params.id as string);
      if (response.success && response.data) {
        setEntry(response.data);
        setFormData({
          stock_entry_type: response.data.stock_entry_type || 'Manufacture',
          purpose: response.data.purpose || 'Manufacture',
          posting_date: response.data.posting_date || '',
          company: response.data.company || '',
          from_warehouse: response.data.from_warehouse || '',
          to_warehouse: response.data.to_warehouse || '',
          work_order: response.data.work_order || '',
          bom_no: response.data.bom_no || '',
          fg_completed_qty: response.data.fg_completed_qty || 0,
          items: response.data.items?.map(item => ({
            item_code: item.item_code || '',
            item_name: item.item_name || '',
            qty: item.qty || 1,
            warehouse: item.warehouse || ''
          })) || [{ item_code: '', item_name: '', qty: 1, warehouse: '' }]
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar fabricación');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEntry();
  }, [params.id]);

  const addItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { item_code: '', item_name: '', qty: 1, warehouse: '' }]
    });
  };

  const removeItem = (index: number) => {
    setFormData({
      ...formData,
      items: formData.items.filter((_, i) => i !== index)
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
      setSubmitting(true);
      setError(null);
      
      const response = await productionManagementService.updateStockEntryManufacture(params.id as string, formData);
      if (response.success) {
        router.push('/dashboard/produccion/fabricacion');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar fabricación');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-3 sm:p-4 lg:p-6">{t('common:loading')}</div>;

  if (error && !entry) return <div className="p-3 sm:p-4 lg:p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  if (!entry) return <div className="p-3 sm:p-4 lg:p-6">Fabricación no encontrada</div>;

  return (
    <div className="w-full space-y-4 p-3 sm:p-4 lg:p-6">
      <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/produccion/fabricacion/listado">
            <Button variant="outline" size="sm" className="h-9 gap-1.5 whitespace-nowrap bg-white">
              <IconArrowLeft className="h-4 w-4" /> Volver
            </Button>
          </Link>
          <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
            Actualizar Fabricación: {entry.name}
          </h1>
        </div>
      </div>

      <Card className="rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card">
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <Label htmlFor="posting_date">Fecha</Label>
                <Input
                  id="posting_date"
                  type="date"
                  value={formData.posting_date}
                  onChange={(e) => setFormData({ ...formData, posting_date: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="from_warehouse">Almacén Origen</Label>
                <Input
                  id="from_warehouse"
                  value={formData.from_warehouse}
                  onChange={(e) => setFormData({ ...formData, from_warehouse: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="to_warehouse">Almacén Destino</Label>
                <Input
                  id="to_warehouse"
                  value={formData.to_warehouse}
                  onChange={(e) => setFormData({ ...formData, to_warehouse: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="work_order">Orden de Trabajo</Label>
                <Input
                  id="work_order"
                  value={formData.work_order}
                  onChange={(e) => setFormData({ ...formData, work_order: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="bom_no">BOM</Label>
                <Input
                  id="bom_no"
                  value={formData.bom_no}
                  onChange={(e) => setFormData({ ...formData, bom_no: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="fg_completed_qty">Cantidad Completada</Label>
                <NumberInput
                  id="fg_completed_qty"
                  value={formData.fg_completed_qty || 0}
                  onChange={(value) => setFormData({ ...formData, fg_completed_qty: value })}
                  decimals={0}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold">Items</h3>
                <Button type="button" onClick={addItem} size="sm">
                  <IconPlus className="mr-2 h-4 w-4" /> Agregar Item
                </Button>
              </div>

              <div className="space-y-4">
                {formData.items.map((item, index) => (
                  <div key={index} className="border rounded p-4">
                    <div className="flex justify-between items-center mb-4">
                      <span className="font-medium">Item {index + 1}</span>
                      <Button type="button" onClick={() => removeItem(index)} variant="ghost" size="sm">
                        <IconTrash className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      <div className="md:col-span-5">
                        <Label>Código Item</Label>
                        <Input
                          value={item.item_code}
                          onChange={(e) => updateItem(index, 'item_code', e.target.value)}
                        />
                      </div>
                      <div className="md:col-span-5">
                        <Label>Nombre Item</Label>
                        <Input
                          value={item.item_name}
                          onChange={(e) => updateItem(index, 'item_name', e.target.value)}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <Label>Cantidad</Label>
                        <NumberInput
                          value={item.qty || 0}
                          onChange={(value) => updateItem(index, 'qty', value)}
                          decimals={0}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-4">
              <Link href="/dashboard/produccion/fabricacion">
                <Button type="button" variant="outline">Cancelar</Button>
              </Link>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Guardando...' : 'Actualizar'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
