'use client';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form';
import { IconArrowLeft, IconPlus, IconTrash } from '@tabler/icons-react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import { StockEntryFormData, StockEntryItem, StockEntry } from '@/features/inventario/types/inventory.types';

export default function MovimientosActualizarPage() {
  const router = useRouter();
  const params = useParams();
  const { t } = useTranslation(['inventory', 'common']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [formData, setFormData] = useState<StockEntryFormData>({
    stock_entry_type: 'Material Transfer',
    purpose: 'Material Transfer',
    posting_date: new Date().toISOString().split('T')[0],
    company: 'Manis Castle',
    items: [{ item_code: '', qty: 1, s_warehouse: '', t_warehouse: '' }]
  });

  useEffect(() => {
    const loadData = async () => {
      try {
        const [warehousesRes, itemsRes] = await Promise.all([
          inventoryManagementService.getWarehouses(),
          inventoryManagementService.getItems()
        ]);
        if (warehousesRes.success && warehousesRes.data) setWarehouses(warehousesRes.data);
        if (itemsRes.success && itemsRes.data) setItems(itemsRes.data);
      } catch (err) {
        console.error('Error loading data:', err);
      } finally {
        setLoadingData(false);
      }
    };
    loadData();
  }, []);

  useEffect(() => {
    const loadStockEntry = async () => {
      try {
        setLoading(true);
        const response = await inventoryManagementService.getStockEntry(params.id as string);
        if (response.success && response.data) {
          const entry = response.data as StockEntry;
          setFormData({
            stock_entry_type: entry.stock_entry_type,
            purpose: entry.purpose,
            posting_date: entry.posting_date,
            company: entry.company,
            module_name: entry.module_name,
            items: entry.items || [{ item_code: '', qty: 1, s_warehouse: '', t_warehouse: '' }]
          });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : t('common:error'));
      } finally {
        setLoading(false);
      }
    };
    loadStockEntry();
  }, [params.id]);

  const addItem = () => setFormData({ ...formData, items: [...formData.items, { item_code: '', qty: 1, s_warehouse: '', t_warehouse: '' }] });
  const removeItem = (index: number) => setFormData({ ...formData, items: formData.items.filter((_, i) => i !== index) });
  const updateItem = (index: number, field: keyof StockEntryItem, value: any) => {
    const updatedItems = [...formData.items];
    updatedItems[index] = { ...updatedItems[index], [field]: value };
    setFormData({ ...formData, items: updatedItems });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      const response = await inventoryManagementService.updateStockEntry(params.id as string, formData);
      if (response.success) router.push('/dashboard/inventario/movimientos/listado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar movimiento');
    } finally {
      setLoading(false);
    }
  };

  if (loading && !formData.company) return <div className="p-3 sm:p-4 lg:p-6 text-center">{t('common:loading')}</div>;

  return (
    <div className="w-full space-y-4 p-3 sm:p-4 lg:p-6">
      {/* Cabecera ejecutiva blanca */}
      <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/inventario/movimientos/listado">
            <Button variant="outline" size="sm" className="h-9 gap-1.5 whitespace-nowrap bg-white">
              <IconArrowLeft className="h-4 w-4" /> {t('common:back')}
            </Button>
          </Link>
          <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
            Actualizar Movimiento: {String(params.id || '')}
          </h1>
        </div>
      </div>

      <Card className="rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card">
        <CardContent className="p-5 sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <Label className="mb-1.5 block text-xs font-semibold">Compañía</Label>
                <Input className="h-9 bg-white" value={formData.company} onChange={(e) => setFormData({ ...formData, company: e.target.value })} required />
              </div>
              <div>
                <Label className="mb-1.5 block text-xs font-semibold">Fecha</Label>
                <Input className="h-9 bg-white" type="date" value={formData.posting_date} onChange={(e) => setFormData({ ...formData, posting_date: e.target.value })} required />
              </div>
              <div>
                <Label className="mb-1.5 block text-xs font-semibold">Módulo</Label>
                <Input className="h-9 bg-white" value={formData.module_name || ''} onChange={(e) => setFormData({ ...formData, module_name: e.target.value })} />
              </div>
            </div>
            <div>
              <div className="flex justify-between items-center mb-3 border-b border-emerald-950/10 pb-2.5">
                <h3 className="text-sm font-semibold">Items</h3>
                <Button type="button" onClick={addItem} size="sm" className="h-8 gap-1.5 bg-emerald-700 px-3 text-xs text-white hover:bg-emerald-800">
                  <IconPlus className="h-3.5 w-3.5" /> Agregar Item
                </Button>
              </div>
              <div className="space-y-3">
                {formData.items.map((item, index) => (
                  <div key={index} className="rounded-xl border border-emerald-950/10 bg-slate-50/40 p-4">
                    <div className="flex justify-between items-center mb-3">
                      <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Item {index + 1}</span>
                      <Button type="button" onClick={() => removeItem(index)} variant="ghost" size="sm" className="h-7 px-2 text-destructive hover:bg-destructive/10"><IconTrash className="h-4 w-4" /></Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      <div className="md:col-span-4">
                        <Label className="mb-1.5 block text-xs font-semibold">Código Item</Label>
                        {loadingData ? (
                          <Input className="h-9 bg-white" disabled value="Cargando..." />
                        ) : (
                          <select
                            value={item.item_code}
                            onChange={(e) => updateItem(index, 'item_code', e.target.value)}
                            className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                            required
                          >
                            <option value="">Seleccionar item...</option>
                            {items.map((itemData: any) => (
                              <option key={itemData.name} value={itemData.item_code}>
                                {itemData.item_name} ({itemData.item_code})
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                      <div className="md:col-span-2">
                        <Label className="mb-1.5 block text-xs font-semibold">Cantidad</Label>
                        <NumberInput className="h-9 bg-white" value={item.qty} onChange={(value) => updateItem(index, 'qty', value)} decimals={0} required />
                      </div>
                      <div className="md:col-span-3">
                        <Label className="mb-1.5 block text-xs font-semibold">Almacén Origen</Label>
                        {loadingData ? (
                          <Input className="h-9 bg-white" disabled value="Cargando..." />
                        ) : (
                          <select
                            value={item.s_warehouse}
                            onChange={(e) => updateItem(index, 's_warehouse', e.target.value)}
                            className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                            required
                          >
                            <option value="">Seleccionar almacén origen...</option>
                            {warehouses.map((warehouse: any) => (
                              <option key={warehouse.name} value={warehouse.name}>
                                {warehouse.warehouse_name || warehouse.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                      <div className="md:col-span-3">
                        <Label className="mb-1.5 block text-xs font-semibold">Almacén Destino</Label>
                        {loadingData ? (
                          <Input className="h-9 bg-white" disabled value="Cargando..." />
                        ) : (
                          <select
                            value={item.t_warehouse}
                            onChange={(e) => updateItem(index, 't_warehouse', e.target.value)}
                            className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                            required
                          >
                            <option value="">Seleccionar almacén destino...</option>
                            {warehouses.map((warehouse: any) => (
                              <option key={warehouse.name} value={warehouse.name}>
                                {warehouse.warehouse_name || warehouse.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2.5 border-t border-emerald-950/10 pt-4">
              <Link href="/dashboard/inventario/movimientos/listado">
                <Button type="button" variant="outline" size="sm" className="h-9 bg-white px-4">{t('common:cancel')}</Button>
              </Link>
              <Button type="submit" size="sm" disabled={loading} className="h-9 bg-emerald-700 px-5 text-white hover:bg-emerald-800">
                {loading ? t('common:loading') : 'Actualizar'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
