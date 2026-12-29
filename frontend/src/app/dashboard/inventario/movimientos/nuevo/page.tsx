'use client';
import { useState, useEffect } from 'react';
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
import { useRouter } from 'next/navigation';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import ExecutiveFormSummaryCard from '@/components/layout/ExecutiveFormSummaryCard';
import { StockEntryFormData, StockEntryItem } from '@/features/inventario/types/inventory.types';

export default function MovimientosNuevoPage() {
  const router = useRouter();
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
      const response = await inventoryManagementService.createStockEntry(formData);
      if (response.success) router.push('/dashboard/inventario/movimientos/listado');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('inventory:movements.form.error_create'));
    } finally {
      setLoading(false);
    }
  };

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
            {t('inventory:movements.new_title')}
          </h1>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">`n      <Card className="rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card lg:col-span-8">
        <CardContent className="p-5 sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <Label className="mb-1.5 block text-xs font-semibold">{t('inventory:movements.form.company')}</Label>
                <Input className="h-9 bg-white" value={formData.company} onChange={(e) => setFormData({ ...formData, company: e.target.value })} required />
              </div>
              <div>
                <Label className="mb-1.5 block text-xs font-semibold">{t('inventory:movements.form.date')}</Label>
                <Input className="h-9 bg-white" type="date" value={formData.posting_date} onChange={(e) => setFormData({ ...formData, posting_date: e.target.value })} required />
              </div>
              <div>
                <Label className="mb-1.5 block text-xs font-semibold">{t('inventory:movements.form.module')}</Label>
                <Input className="h-9 bg-white" value={formData.module_name || ''} onChange={(e) => setFormData({ ...formData, module_name: e.target.value })} />
              </div>
            </div>
            <div>
              <div className="flex justify-between items-center mb-3 border-b border-emerald-950/10 pb-2.5">
                <h3 className="text-sm font-semibold">{t('inventory:movements.form.items')}</h3>
                <Button type="button" onClick={addItem} size="sm" className="h-8 gap-1.5 bg-emerald-700 px-3 text-xs text-white hover:bg-emerald-800">
                  <IconPlus className="h-3.5 w-3.5" /> {t('inventory:movements.form.add_item')}
                </Button>
              </div>
              <div className="space-y-3">
                {formData.items.map((item, index) => (
                  <div key={index} className="rounded-xl border border-emerald-950/10 bg-slate-50/40 p-4">
                    <div className="flex justify-between items-center mb-3">
                      <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">{t('inventory:movements.form.item_number', { number: index + 1 })}</span>
                      <Button type="button" onClick={() => removeItem(index)} variant="ghost" size="sm" className="h-7 px-2 text-destructive hover:bg-destructive/10"><IconTrash className="h-4 w-4" /></Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      <div className="md:col-span-4">
                        <Label className="mb-1.5 block text-xs font-semibold">{t('inventory:movements.form.item_code')}</Label>
                        {loadingData ? (
                          <Input className="h-9 bg-white" disabled value={t('inventory:movements.form.loading')} />
                        ) : (
                          <select
                            value={item.item_code}
                            onChange={(e) => updateItem(index, 'item_code', e.target.value)}
                            className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                            required
                          >
                            <option value="">{t('inventory:movements.form.select_item')}</option>
                            {items.map((itemData: any) => (
                              <option key={itemData.name} value={itemData.item_code}>
                                {itemData.item_name} ({itemData.item_code})
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                      <div className="md:col-span-2">
                        <Label className="mb-1.5 block text-xs font-semibold">{t('inventory:movements.form.quantity')}</Label>
                        <NumberInput className="h-9 bg-white" value={item.qty} onChange={(value) => updateItem(index, 'qty', value)} decimals={0} required />
                      </div>
                      <div className="md:col-span-3">
                        <Label className="mb-1.5 block text-xs font-semibold">{t('inventory:movements.form.source_warehouse')}</Label>
                        {loadingData ? (
                          <Input className="h-9 bg-white" disabled value={t('inventory:movements.form.loading')} />
                        ) : (
                          <select
                            value={item.s_warehouse}
                            onChange={(e) => updateItem(index, 's_warehouse', e.target.value)}
                            className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                            required
                          >
                            <option value="">{t('inventory:movements.form.select_source_warehouse')}</option>
                            {warehouses.map((warehouse: any) => (
                              <option key={warehouse.name} value={warehouse.name}>
                                {warehouse.warehouse_name || warehouse.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                      <div className="md:col-span-3">
                        <Label className="mb-1.5 block text-xs font-semibold">{t('inventory:movements.form.target_warehouse')}</Label>
                        {loadingData ? (
                          <Input className="h-9 bg-white" disabled value={t('inventory:movements.form.loading')} />
                        ) : (
                          <select
                            value={item.t_warehouse}
                            onChange={(e) => updateItem(index, 't_warehouse', e.target.value)}
                            className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                            required
                          >
                            <option value="">{t('inventory:movements.form.select_target_warehouse')}</option>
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
            <div className="flex justify-end gap-4">
              <Link href="/dashboard/inventario/movimientos/listado"><Button type="button" variant="outline">{t('common:cancel')}</Button></Link>
              <Button type="submit" disabled={loading}>{loading ? t('common:loading') : t('inventory:movements.form.create')}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <ExecutiveFormSummaryCard
        title="Resumen de Despacho"
        badgeText="Alistamiento"
        badgeTone="sky"
        rows={[
          { label: 'Empresa', value: formData.company },
          { label: 'Fecha', value: formData.posting_date },
          { label: 'Módulo / Destino', value: formData.module_name || 'General' },
          { label: 'Ítems en Despacho', value: `${formData.items.filter((i) => i.item_code).length} producto(s)` },
          { label: 'Unidades Totales', value: formData.items.reduce((s, i) => s + (Number(i.qty) || 0), 0), highlight: true },
        ]}
        checklistTitle="Flujo de Despacho (4 Estados)"
        checklistItems={[
          '1. Alistado → 2. Revisado → 3. Despachado → 4. Recibido',
          'En el detalle podrás asignar Ruta (1, 2 o 3), vehículo y conductor',
          'Incluye Tarjeta de Impresión para entrega física',
        ]}
      />
      </div>
    </div>
  );
}

